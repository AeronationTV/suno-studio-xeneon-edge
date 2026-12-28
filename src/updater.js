'use strict';

// Main-process-only updater. No release URLs, filesystem access, auth tokens,
// executable paths or arbitrary commands are accepted from a renderer.
function createUpdateController({version, updater, emit=()=>{}, unavailableReason="Updates unavailable", schedule=setInterval, after=setTimeout}) {
  let state = {version:String(version),phase:updater?'idle':'disabled',message:updater?'Waiting to check for updates.':unavailableReason,percent:0,availableVersion:null};
  let inFlight=false, started=false;
  const getState=()=>({...state});
  function update(patch) {state={...state,...patch};emit(getState());}
  if (updater) {
    updater.autoDownload=true;
    updater.autoInstallOnAppQuit=true;
    updater.autoRunAppAfterInstall=false;
    updater.allowPrerelease=false;
    updater.allowDowngrade=false;
    updater.on('checking-for-update',()=>update({phase:'checking',message:'Checking for updates…',percent:0,availableVersion:null}));
    updater.on('update-available',info=>update({phase:'downloading',message:'Downloading v'+String(info.version)+'…',availableVersion:String(info.version),percent:0}));
    updater.on('update-not-available',()=>update({phase:'current',message:'You have the latest release.',percent:0,availableVersion:null}));
    updater.on('download-progress',progress=>{
      const percent=Math.max(0,Math.min(100,Math.round(Number(progress.percent)||0)));
      update({phase:'downloading',percent,message:'Downloading update — '+percent+'%'});
    });
    updater.on('update-downloaded',info=>update({phase:'ready',availableVersion:String(info.version),message:'v'+String(info.version)+' is ready. Restart now or close Studio to install.',percent:100}));
    updater.on('error',()=>update({phase:'error',message:'Unable to update. Check the internet connection and try again.',percent:0}));
  }
  async function check() {
    if(!updater||inFlight||['checking','downloading','ready','installing'].includes(state.phase))return false;
    inFlight=true;
    update({phase:'checking',message:'Checking for updates…',percent:0});
    try{
      const result=await updater.checkForUpdates();
      // If a package has no usable feed, avoid an endless checking message.
      if(!result&&state.phase==='checking')update({phase:'error',message:'No update feed available. Install a release from GitHub.'});
      return true;
    }catch(_){
      if(state.phase!=='error')update({phase:'error',message:'Unable to check for updates. Try again later.'});
      return false;
    }finally{inFlight=false;}
  }
  function install(){
    if(!updater||state.phase!=='ready')return false;
    update({phase:'installing',message:'Restarting Studio to install the update…'});
    try{updater.quitAndInstall(true,true);return true;}
    catch(_){update({phase:'ready',message:'Could not restart automatically. Close Studio to install.'});return false;}
  }
  function start(){
    if(started)return;
    started=true;
    emit(getState());
    if(!updater)return;
    after(()=>{void check();},5000)?.unref?.();
    schedule(()=>{void check();},30*60*1000)?.unref?.();
  }
  return {getState,check,install,start};
}
module.exports={createUpdateController};
