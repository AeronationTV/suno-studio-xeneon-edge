'use strict';
(() => {
  const bridge = window.studioBridge;
  const el = id => document.getElementById(id);
  const usageURL = 'https://chatgpt.com/settings/usage';
  let state = {session:{sharing:false},profiles:[],models:[]}, busy = false, login = false, generating = false, lastResult = '', selectedModel = '';
  const model = el('chatModel'), prompt = el('chatPrompt'), response = el('chatResponse'), dialog = el('chatAccountDialog');
  const accountStatus = el('chatAccountStatus');
  function message(text, ok = false) {
    writingMessage(text, ok);
    accountStatus.textContent = text;
  }
  function dialogOpen() { if (!dialog.open) dialog.showModal(); }
  async function usage() {
    try { if (!await bridge.openExternal(usageURL)) throw Error(); }
    catch (_) { message('Could not open ChatGPT usage settings. Visit chatgpt.com/settings/usage.'); }
  }
  function clearText() {
    lastResult = ''; response.textContent = 'Your answer will appear here.'; prompt.value = ''; refreshControls();
  }
  function option(value,text) { const item=document.createElement('option');item.value=value;item.textContent=text;return item; }
  function refreshControls() {
    const sharing = state.session?.sharing === true;
    const enabled = sharing && state.models.length > 0 && !busy;
    el('chatConnect').classList.toggle('hidden', sharing);
    el('chatWorkbench').classList.toggle('hidden', !sharing);
    for (const id of ['lyricsBrief','instrumentalBrief','polishBrief','chatSend','chatNew']) el(id).disabled = !enabled;
    prompt.disabled = !enabled; model.disabled = busy || !state.models.length;
    for (const id of ['importLyrics','importInstrumental','importStyle','chatCopy']) el(id).disabled = !lastResult || busy || !sharing;
    el('chatStop').classList.toggle('hidden', !generating);
    for (const id of ['chatSignIn','chatReconnect','chatSelectAccount','chatDisconnect','chatRefreshModels','chatProfiles','chatConnectButton']) el(id).disabled = busy;
    el('chatCancelSignIn').classList.toggle('hidden',!login);
    el('chatDisconnect').disabled = busy || state.session?.status !== 'connected';
    el('chatSelectAccount').disabled = busy || !state.profiles.some(p=>!p.pending);
    el('chatReconnect').disabled = busy || !state.profiles.length;
    el('chatRefreshModels').disabled = busy || !sharing;
  }
  function render(data) {
    if (!data?.session) return;
    const previous = state.session.profileId;
    state = {session:data.session, profiles:data.profiles || [], models:data.models || []};
    if (previous !== state.session.profileId || !state.session.sharing) clearText();
    const s = state.session;
    const identity = s.identity?.email || s.identity?.name || s.profileLabel || 'Not connected';
    el('chatAccountIdentity').textContent = identity + (s.sharing ? ' • Plan usage enabled' : s.status === 'connected' ? ' • Permission needed' : '');
    el('chatAccount').textContent = s.sharing ? 'Account ✓' : 'Account';
    el('chatPlanLabel').textContent = 'Using ChatGPT plan';
    model.innerHTML='';
    if (!state.models.length) model.appendChild(option('', 'No models — refresh in Account'));
    for (const item of state.models) model.appendChild(option(item.slug,item.displayName));
    const choice=state.models.find(m=>m.slug===selectedModel)||state.models[0];
    model.value=choice?.slug || ''; selectedModel=model.value;
    const profileSelect=el('chatProfiles');
    profileSelect.innerHTML='';
    if (!state.profiles.length) profileSelect.appendChild(option('', 'No saved accounts'));
    for (const p of state.profiles) profileSelect.appendChild(option(p.id, p.label+' — '+(p.identity?.email || p.identity?.name || p.status)));
    profileSelect.value=s.profileId || state.profiles[0]?.id || '';
    el('chatSignIn').textContent=state.profiles.length ? 'Add ChatGPT account' : 'Continue with ChatGPT';
    refreshControls();
  }
  async function accountAction(action, waiting, isLogin=false) {
    if (busy) return;
    busy=true;login=isLogin;refreshControls();message(waiting);
    try {
      const data=await action();
      render(data);
      if(data?.error) message(data.error.message);
      else if(data?.session?.sharing) {
        message(data.models?.length ? 'Connected. Choose a prompt or ask ChatGPT.' : 'Connected, but no models are available. Refresh models.', true);
        if (isLogin) {
          let first = true;
          try { first=localStorage.getItem('studioChatWelcome') !== 'yes'; } catch (_) {}
          if(first) el('chatWelcome').classList.remove('hidden');
        }
      } else if (data?.session?.status === 'connected') message('Signed in, but ChatGPT plan permission is not enabled. Reconnect the account and approve access.');
      else message('Continue with ChatGPT to connect your own account.');
    } catch (_) { message('ChatGPT connection unavailable. Restart Studio or try again.'); }
    finally { busy=false;login=false;refreshControls(); }
  }
  el('chatAccount').onclick=dialogOpen;
  el('chatAccountDone').onclick=()=>dialog.close();
  el('chatWelcomeDone').onclick=()=>{try{localStorage.setItem('studioChatWelcome','yes')}catch(_){}el('chatWelcome').classList.add('hidden');};
  function signIn(id,add) {dialogOpen();return accountAction(()=>bridge.chatSignIn(id,add),'Approve AeroNation Studio in your browser, then return here.',true);}
  el('chatConnectButton').onclick=()=>{
    // Reuse an existing inactive registration rather than registering a duplicate.
    if(state.session.profileId) return signIn(state.session.profileId,false);
    if(state.profiles.length) { dialogOpen(); return; }
    return signIn('',true);
  };
  el('chatSignIn').onclick=()=>signIn('',true);
  el('chatReconnect').onclick=()=>signIn(el('chatProfiles').value,false);
  el('chatCancelSignIn').onclick=()=>{bridge.chatCancelSignIn();message('Canceling sign-in…');};
  el('chatSelectAccount').onclick=()=>accountAction(()=>bridge.chatSelect(el('chatProfiles').value),'Switching account…');
  el('chatDisconnect').onclick=()=>{if(window.confirm('Sign out of the selected ChatGPT account? Your Studio drafts remain saved.'))return accountAction(()=>bridge.chatDisconnect(),'Signing out…');};
  el('chatRefreshModels').onclick=()=>accountAction(()=>bridge.chatState(),'Refreshing available models…');
  el('chatUsage').onclick=el('chatAccountUsage').onclick=usage;
  model.onchange=()=>{selectedModel=model.value;};
  el('lyricsBrief').onclick=()=>{prompt.value=makeBrief('lyrics').slice(0,24000);prompt.focus();message('Review or edit your lyrics brief, then tap Send.');};
  el('instrumentalBrief').onclick=()=>{prompt.value=makeBrief('instrumental').slice(0,24000);prompt.focus();message('Review or edit your instrumental brief, then tap Send.');};
  el('polishBrief').onclick=()=>{prompt.value=makeBrief('style').slice(0,24000);prompt.focus();message('Review or edit your style brief, then tap Send.');};
  el('chatNew').onclick=async()=>{if(!busy && await bridge.chatClear()){clearText();message('New conversation started.',true);}};
  el('chatSend').onclick=async()=>{
    const text=prompt.value.trim();
    if(busy || !state.session.sharing || !text || !model.value)return;
    busy=true;generating=true;refreshControls();message('ChatGPT is writing…');
    try{
      const data=await bridge.chatGenerate(model.value,text);
      if(data?.ok && data.text) {
        lastResult=data.text;response.textContent=lastResult;response.scrollTop=0;prompt.value='';
        message('Response ready. Import it, copy it, or ask for a revision.',true);
      } else {if(data?.session) render(data);message(data?.error?.message || 'No complete response was returned. Try again.');}
    }catch(_){message('ChatGPT request failed. Try again.');}
    finally{busy=false;generating=false;refreshControls();}
  };
  el('chatStop').onclick=()=>{bridge.chatCancel();message('Stopping response…');};
  el('chatCopy').onclick=async()=>{try{if(lastResult && await bridge.copyText(lastResult))message('Response copied.',true);else message('Nothing to copy.');}catch(_){message('Clipboard unavailable.');}};
  for (const [id,kind] of [['importLyrics','lyrics'],['importInstrumental','instrumental'],['importStyle','style']]) el(id).onclick=()=>importWritingResult(kind,lastResult,writingMessage,true);
  refreshControls();
  if(bridge?.chatState) accountAction(()=>bridge.chatState(),'Checking your ChatGPT connection…');
  else message('ChatGPT account access requires the installed desktop app.');
})();
