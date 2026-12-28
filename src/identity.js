'use strict';

const APP_NAME = 'AeroNation Studio';
// Keep the Windows installer and updater identity from v1.6.
const APP_ID = 'com.local.sunostudio.xeneonedge';

function applyIdentity(app, fs, platform) {
  // Electron derives userData from its application name. Capture the old
  // profile paths before setting the new display name, then pin both paths.
  // This deliberately retains the existing package name and webview partitions.
  const userData = app.getPath('userData');
  const sessionData = app.getPath('sessionData');
  for (const directory of new Set([userData, sessionData])) {
    fs.mkdirSync(directory, { recursive: true });
  }
  app.setName(APP_NAME);
  app.setPath('userData', userData);
  app.setPath('sessionData', sessionData);
  if (platform === 'win32') app.setAppUserModelId(APP_ID);
}

module.exports = { APP_NAME, APP_ID, applyIdentity };
