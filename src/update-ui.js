(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const bridge=window.studioBridge;
  function render(state){
    if(!state)return;
    $('appVersion').textContent='v'+state.version;
    $('updateStatus').textContent=state.message;
    $('checkUpdates').disabled=!['idle','current','error'].includes(state.phase);
    $('restartUpdate').disabled=state.phase!=='ready';
    $('updateProgress').classList.toggle('hidden',state.phase!=='downloading');
    $('updateProgress').value=state.percent||0;
    const ready=state.phase==='ready';
    $('openTheme').setAttribute('data-update-ready',String(ready));
    $('openTheme').textContent=ready?'↻ Update ready':'◉ Theme & updates';
  }
  if(!bridge?.getUpdateStatus){
    render({version:'1.9.0',phase:'disabled',message:'Update status is available in the installed Windows app.'});return;
  }
  // Subscribe first so progress events are not missed when the modal is closed.
  let received=false;
  bridge.onUpdateStatus(state=>{received=true;render(state);});
  bridge.getUpdateStatus().then(state=>{if(!received)render(state);}).catch(()=>render({version:'1.9.0',phase:'disabled',message:'Update service unavailable.'}));
  $('checkUpdates').onclick=()=>bridge.checkForUpdate().catch(()=>{});
  $('restartUpdate').onclick=()=>{
    if(window.confirm('Save your draft before restarting. Install the downloaded update and restart Studio now?'))bridge.installUpdate().catch(()=>{});
  };
})();
