'use strict';
const path = require('node:path');

const USAGE_URL = 'https://chatgpt.com/settings/usage';
const WRITING_INSTRUCTIONS = 'You are AeroNation Studio’s music-writing assistant. Help with original lyrics, original instrumental descriptions and music production prompts for Suno, and related songwriting questions. Respect the user’s creative direction. Do not reconstruct distinctive melodies, hooks, or music from existing protected songs. Return useful, concise, copy-ready text; for lyrics use section labels; for style and instrumental prompts aim for no more than 1000 characters when asked. Do not generate audio or perform external actions.';

function credentialEncryption(storage, platform, isReady) {
  const available = () => platform === 'win32' && isReady() && storage.isEncryptionAvailable();
  return {
    id: 'aeronation-windows-dpapi-v1',
    isAvailable: available,
    encrypt(text) { if (!available()) throw new Error('Windows encryption unavailable'); return storage.encryptString(text); },
    decrypt(data) { if (!available()) throw new Error('Windows encryption unavailable'); return storage.decryptString(Buffer.from(data)); }
  };
}
async function createStudioChatGPT({app, safeStorage, shell, platform = process.platform}) {
  const encryption = credentialEncryption(safeStorage, platform, () => app.isReady());
  if (!encryption.isAvailable()) throw new Error('Windows credential encryption unavailable');
  const {createChatGPT} = await import('./vendor/siwc-local/runtime/index.js');
  const client = createChatGPT({
    appName: 'AeroNation Studio',
    appId: 'aeronation-studio',
    redirectPort: 0,
    sendHostId: true,
    storageDir: path.join(app.getPath('userData'), 'chatgpt-account'),
    credentialEncryption: encryption,
    openBrowser: async url => {
      const target = new URL(url);
      if (target.origin !== 'https://auth.openai.com' || target.pathname !== '/api/accounts/authorize' || target.username || target.password) throw new Error('Unexpected sign-in destination');
      await shell.openExternal(target.href);
    }
  });
  return createWritingController(client);
}

const messages = {
  subscription_sharing_user_not_eligible: 'This ChatGPT account or workspace is not eligible for plan usage.',
  subscription_sharing_usage_limit_exceeded: 'ChatGPT plan or app usage limit reached. Select Manage usage.',
  subscription_sharing_usage_unavailable: 'ChatGPT could not check your usage. Try again later.',
  subscription_sharing_unsupported_capability: 'The selected model or request is not supported. Try another available model.',
  subscription_sharing_route_not_supported: 'This app’s ChatGPT route is not available.',
  sharing_not_enabled: 'Sign in again and approve ChatGPT plan usage.',
  sign_in_required: 'Continue with ChatGPT to connect your account.',
  invalid_grant: 'Your sign-in expired. Continue with ChatGPT again.',
  invalid_refresh_token: 'Your connection expired. Continue with ChatGPT again.',
  token_expired: 'Your connection expired. Continue with ChatGPT again.',
  access_denied: 'Authorization was not approved. No request was sent.',
  cancelled: 'Canceled. You can try again when ready.',
  revocation_failed: 'Signed out locally. Remote revocation was not confirmed; disconnect Studio in ChatGPT settings.',
  network_error: 'Unable to reach ChatGPT. Check your internet connection and try again.',
  model_not_found: 'That model is unavailable. Refresh models and select another.',
  response_incomplete: 'The response did not complete. Try again.',
  stream_interrupted: 'The response was interrupted. Try again.'
};
function publicError(error) {
  const code = typeof error?.code === 'string' && /^[a-z0-9_]{1,100}$/i.test(error.code) ? error.code : 'connection_error';
  return {
    code,
    message: messages[code] || (error?.status === 401 ? 'ChatGPT did not accept the selected account. Reconnect it.' :
      error?.status === 403 ? 'ChatGPT denied this request. Check account eligibility and permissions.' :
      error?.status === 429 ? 'ChatGPT rate limit reached. Review usage and try again later.' :
      error?.status >= 500 ? 'ChatGPT is temporarily unavailable. Try again later.' :
      'Could not complete the ChatGPT request. Check your connection and account, then try again.')
  };
}
function safeIdentity(identity) {
  return { name: typeof identity?.name === 'string' ? identity.name.slice(0,200) : '', email: typeof identity?.email === 'string' ? identity.email.slice(0,254) : '' };
}
function safeSession(s) {
  return {status: ['connected','connecting','disconnected','reauth_required'].includes(s?.status) ? s.status : 'disconnected',
    sharing: s?.status === 'connected' && s.sharing === true,
    profileId: typeof s?.profileId === 'string' ? s.profileId : '',
    profileLabel: typeof s?.profileLabel === 'string' ? s.profileLabel.slice(0,100) : '',
    identity: safeIdentity(s?.identity)};
}

function createWritingController(client) {
  let active = null, models = [], account = '', history = [], request = null, error = null;
  const reset = () => { history = []; };
  let session = safeSession(null), profiles = [];
  async function snapshot(refreshModels = false) {
    try {
      const s = await client.getSession();
      session = safeSession(s);
      profiles = (await client.listProfiles()).map(p => ({
        id: p.id, label: String(p.label).slice(0,100), status: p.status,
        sharing: p.sharing === true, identity: safeIdentity(p.identity), pending: p.pending === true
      }));
      if (account !== session.profileId) { account = session.profileId; reset(); models = []; }
      if (!session.sharing) models = [];
      if (s.error && !error && (!refreshModels || !session.sharing)) error = publicError(s.error);
      if (refreshModels && session.sharing) {
        models = [];
        try {
          models = (await client.listModels()).filter(m => typeof m.slug === 'string' && typeof m.displayName === 'string').map(m => ({slug:m.slug,displayName:m.displayName}));
          if (!models.length) error = {code:'no_models',message:'No eligible models are available. Check your ChatGPT plan and refresh models.'};
        } catch (e) { error = publicError(e); }
      }
    } catch (e) { session = safeSession(null); models = []; profiles = []; error = publicError(e); }
    return {session, profiles, models, error};
  }
  function run(kind, fn) {
    if (active) return Promise.resolve({ok:false,error:{code:'busy',message:'Finish or cancel the current ChatGPT operation first.'}});
    active = kind; error = null;
    return (async () => {
      let result;
      try { result = await fn(); } catch (e) { error = publicError(e); result = {ok:false,error}; }
      finally { active = null; }
      return result;
    })();
  }
  return {
    state: () => run('state', async () => ({ok:true, ...(await snapshot(true))})),
    signIn: (profileId, newProfile) => run('signin', async () => {
      const existing = (await client.listProfiles()).find(p => p.id === profileId);
      if (!newProfile && profileId && !existing) return {ok:false,error:{message:'Choose a saved account.'}};
      try {
        await client.signIn(newProfile || !profileId ? {newProfile: true} : {profileId, reconsent: !existing?.sharing});
        reset();
      } catch (e) { error = publicError(e); }
      return {ok:!error, ...(await snapshot(true))};
    }),
    cancelSignIn: () => { if (active === 'signin') client.cancelSignIn(); },
    select: id => run('select', async () => {
      const existing = (await client.listProfiles()).find(p => p.id === id && !p.pending);
      if (!existing) return {ok:false,error:{message:'Select a saved account or sign in again.'}};
      await client.selectProfile(id); reset(); models = [];
      return {ok:true, ...(await snapshot(true))};
    }),
    disconnect: () => run('disconnect', async () => {
      try { await client.disconnect(); } catch(e) { error = publicError(e); }
      reset(); models = [];
      return {ok:!error, ...(await snapshot(false))};
    }),
    clear: () => { if (active) return false; reset(); return true; },
    cancel: () => { if (active === 'generate') request?.abort(); },
    generate: (model, prompt) => run('generate', async () => {
      if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 24000) return {ok:false,error:{message:'Enter a message of 1–24,000 characters.'}};
      if (typeof model !== 'string' || !models.some(m => m.slug === model) || !session.sharing) return {ok:false,error:{message:'Connect your ChatGPT plan and choose an available model.'}};
      const input = [...history, {role:'user',content:prompt.trim()}];
      request = new AbortController();
      try {
        const result = await client.streamResponse({model, input, instructions: WRITING_INSTRUCTIONS, signal:request.signal});
        if (!result?.text?.trim()) return {ok:false,error:{message:'ChatGPT returned no complete text. Try a different request.'}};
        const text = String(result.text).slice(0,100000);
        history = [...input, {role:'assistant',content:text}].slice(-12);
        while (history.length > 2 && history.reduce((n,m)=>n+m.content.length,0) > 60000) history.splice(0,2);
        // Keep the visible response, but don't resend exceptionally long answers as history.
        if (history.reduce((n,m)=>n+m.content.length,0)>60000) reset();
        return {ok:true,text};
      } catch (e) {
        error = publicError(e);
        return {ok:false, ...(await snapshot(false)), error};
      } finally { request = null; }
    })
  };
}
module.exports = {createStudioChatGPT, createWritingController, credentialEncryption, USAGE_URL};
