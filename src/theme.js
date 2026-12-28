/* Theme controls are local to the studio. Video is never uploaded to a webview. */
(function () {
  'use strict';
  const DEFAULT = '#C46AFF';
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const normalize = hex => /^#[0-9a-f]{6}$/i.test(String(hex)) ? String(hex).toUpperCase() : null;
  function hexToHsv(hex) {
    const [r,g,b] = hex.slice(1).match(/../g).map(x => parseInt(x,16)/255);
    const max = Math.max(r,g,b), min = Math.min(r,g,b), d=max-min;
    let h = d === 0 ? 0 : max === r ? ((g-b)/d)%6 : max === g ? (b-r)/d+2 : (r-g)/d+4;
    return {h:(h*60+360)%360,s:max===0?0:d/max,v:max};
  }
  function hsvToHex({h,s,v}) {
    h=((h%360)+360)%360; s=clamp(s,0,1); v=clamp(v,0,1);
    const c=v*s, x=c*(1-Math.abs((h/60)%2-1)), m=v-c;
    const rgb=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(h/60)];
    return '#'+rgb.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  // Preserve hue, but lift excessively dark colors so the active controls and
  // neon borders remain legible. The chosen exact color remains in the swatch.
  function visibleAccent(hex) {
    const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16));
    const luminance=cs=>cs.map(c=>c/255).map(c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
    let result=rgb;
    for(let t=0;luminance(result)<.29 && t<1;t+=.025) result=rgb.map(c=>Math.round(c+(255-c)*Math.min(1,t+.025)));
    return '#'+result.map(c=>c.toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function wheelPoint(x,y,w,h) {
    const dx=(x-w/2)/(w/2),dy=(y-h/2)/(h/2);
    return {h:(Math.atan2(dx,-dy)*180/Math.PI+360)%360,s:clamp(Math.hypot(dx,dy),0,1)};
  }
  if (typeof module === 'object' && module.exports) {
    module.exports={normalize,hexToHsv,hsvToHex,visibleAccent,wheelPoint}; return;
  }
  const $=id=>document.getElementById(id);
  const root=document.documentElement, video=$('studioBackground');
  const dialog=$('themeDialog'), wheel=$('colorWheel'), marker=$('wheelMarker');
  const bridge=window.studioBridge;
  const get=(key,fallback)=>{try{return localStorage.getItem(key)??fallback;}catch(_){return fallback;}};
  const set=(key,val)=>{try{localStorage.setItem(key,String(val));}catch(_){}};
  let hsv=hexToHsv(normalize(get('studioNeonColor',DEFAULT))||DEFAULT);
  function applyColor(save=true) {
    const hex=hsvToHex(hsv);
    root.style.setProperty('--accent',visibleAccent(hex));
    root.style.setProperty('--selected-color',hex);
    const radians=hsv.h*Math.PI/180;
    marker.style.left=(50+Math.sin(radians)*hsv.s*50)+'%';
    marker.style.top=(50-Math.cos(radians)*hsv.s*50)+'%';
    $('colorHex').value=hex;
    $('colorBrightness').value=Math.round(hsv.v*100);
    $('brightnessValue').textContent=Math.round(hsv.v*100)+'%';
    wheel.setAttribute('aria-valuenow',String(Math.floor(hsv.h)));
    wheel.setAttribute('aria-valuetext',hex+', saturation '+Math.round(hsv.s*100)+'%');
    if(save)set('studioNeonColor',hex);
  }
  function updateFromPointer(event) {
    const r=wheel.getBoundingClientRect();
    const point=wheelPoint(event.clientX-r.left,event.clientY-r.top,r.width,r.height);
    hsv={...hsv,...point}; applyColor();
  }
  wheel.addEventListener('pointerdown',event=>{
    if(event.button!==0 && event.pointerType==='mouse')return;
    wheel.setPointerCapture(event.pointerId); updateFromPointer(event);
  });
  wheel.addEventListener('pointermove',event=>{if(wheel.hasPointerCapture(event.pointerId))updateFromPointer(event);});
  wheel.addEventListener('keydown',event=>{
    const delta={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[event.key];
    if(!delta)return;
    event.preventDefault();
    if(event.shiftKey)hsv.s=clamp(hsv.s+delta*.05,0,1);
    else hsv.h=(hsv.h+delta*5+360)%360;
    applyColor();
  });
  $('colorBrightness').addEventListener('input',()=>{hsv.v=Number($('colorBrightness').value)/100;applyColor();});
  function updateHex(){
    const hex=normalize($('colorHex').value.trim());
    if(hex){hsv=hexToHsv(hex);applyColor();}
    else $('colorHex').value=hsvToHex(hsv);
  }
  $('colorHex').addEventListener('change',updateHex);
  $('colorHex').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();updateHex();}});
  $('resetNeon').onclick=()=>{hsv=hexToHsv(DEFAULT);applyColor();};
  applyColor(false);
  let selected=null, ready=false, generation=0;
  const show=$('showVideo'), dim=$('videoDimming'), fit=$('videoFit'), status=$('videoStatus');
  show.checked=get('studioVideoEnabled','true')==='true';
  const storedDim=Number(get('studioVideoDim','35'));
  dim.value=Number.isFinite(storedDim)?clamp(storedDim,0,90):35;
  fit.value=get('studioVideoFit','cover')==='contain'?'contain':'cover';
  function syncDimming(){
    root.style.setProperty('--video-opacity',String(1-Number(dim.value)/100));
    $('dimmingValue').textContent=dim.value+'%';
    video.style.objectFit=fit.value;
  }
  function syncPlayback(){
    const active=!!(selected?.url && ready && show.checked);
    root.classList.toggle('video-active',active);
    if(active){
      const request=generation;
      video.play().catch(()=>{if(request===generation && show.checked){root.classList.remove('video-active');status.textContent='Playback could not start. Try toggling the background or selecting another video.';}});
    }else video.pause();
  }
  function selectVideo(info){
    ++generation; ready=false;
    video.pause(); video.removeAttribute('src'); video.load();
    selected=info; root.classList.remove('video-active');
    $('videoName').textContent=info?.name||'No video selected';
    $('videoName').title=info?.name||'';
    $('removeVideo').disabled=!info?.name;
    show.disabled=!info?.url;
    if(info?.url){
      status.textContent='Loading video…';
      video.muted=true; video.loop=true; video.src=info.url; video.load();
    }else{
      status.textContent=info?.error||'Select a local MP4 or WebM video. Playback is muted and loops automatically.';
    }
  }
  video.addEventListener('loadeddata',()=>{
    if(!selected?.url || video.currentSrc!==selected.url)return;
    ready=true;status.textContent='Video ready. Muted, looped, stored locally.';syncPlayback();
  });
  video.addEventListener('error',()=>{
    if(!selected?.url || (video.currentSrc && video.currentSrc!==selected.url))return;
    ready=false;root.classList.remove('video-active');
    status.textContent='This video could not play. Try an H.264 MP4 or VP8/VP9 WebM.';
  });
  show.onchange=()=>{set('studioVideoEnabled',show.checked);syncPlayback();};
  dim.oninput=()=>{syncDimming();set('studioVideoDim',dim.value);};
  fit.onchange=()=>{syncDimming();set('studioVideoFit',fit.value);};
  syncDimming();
  $('chooseVideo').onclick=async()=>{
    $('chooseVideo').disabled=true;
    try{
      const info=await bridge.chooseBackgroundVideo();
      if(info?.url){show.checked=true;set('studioVideoEnabled',true);selectVideo(info);}
      else if(info?.error)status.textContent=info.error;
    }catch(_){status.textContent='Could not open the file picker.';}
    finally{$('chooseVideo').disabled=false;}
  };
  $('removeVideo').onclick=async()=>{
    try{if(await bridge.clearBackgroundVideo())selectVideo(null);else status.textContent='Could not remove the saved video.';}
    catch(_){status.textContent='Could not remove the saved video.';}
  };
  $('openTheme').onclick=()=>dialog.showModal();
  $('closeTheme').onclick=()=>dialog.close();
  selectVideo(null);
  if(bridge?.getBackgroundVideo){
    const request=generation;
    bridge.getBackgroundVideo().then(info=>{if(request===generation)selectVideo(info);}).catch(()=>{});
  }
})();
