const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { APP_NAME, APP_ID, applyIdentity } = require('../src/identity');
const pkg = require('../package.json');
const calls = [];
const paths = { userData: 'C:/old-studio-profile', sessionData: 'C:/old-studio-session' };
const electron = {
  getPath(key) { calls.push(['get', key]); return paths[key]; },
  setName(name) { calls.push(['name', name]); },
  setPath(key, value) { calls.push(['path', key, value]); },
  setAppUserModelId(id) { calls.push(['id', id]); }
};
applyIdentity(electron, { mkdirSync(directory, options) { calls.push(['mkdir', directory, options.recursive]); } }, 'win32');
assert.deepEqual(calls, [
  ['get','userData'],['get','sessionData'],
  ['mkdir',paths.userData,true],['mkdir',paths.sessionData,true],
  ['name',APP_NAME],['path','userData',paths.userData],['path','sessionData',paths.sessionData],['id',APP_ID]
]);
assert.equal(APP_NAME,'AeroNation Studio');
assert.equal(pkg.build.productName,APP_NAME);
assert.equal(pkg.build.nsis.shortcutName,APP_NAME);
assert.equal(pkg.build.appId,APP_ID);
assert.equal(pkg.name,'suno-studio-xeneon-edge');
assert.equal(pkg.build.win.executableName,'Suno Studio - XENEON EDGE');
assert.equal(pkg.build.artifactName,'AeroNationStudio-Setup-${version}.${ext}');
assert.equal(pkg.version,require('../package-lock.json').version);
const png=fs.readFileSync(path.join(__dirname,'../src/assets/aeronation.png'));
const ico=fs.readFileSync(path.join(__dirname,'..',pkg.build.win.icon));
assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
assert.equal(png.readUInt32BE(16),256);
assert.equal(png.readUInt32BE(20),256);
assert.equal(ico.readUInt16LE(0),0);
assert.equal(ico.readUInt16LE(2),1);
assert.ok(ico.readUInt16LE(4)>=6);
const html=fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8');
assert.ok(html.includes('<title>AeroNation Studio</title>'));
assert.ok(html.includes('src="assets/aeronation.png"'));
console.log('PASS: branded name and icons, stable app ID/executable, and legacy local profile paths.');
