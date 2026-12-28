const {normalize,hexToHsv,hsvToHex,visibleAccent,wheelPoint}=require('../src/theme.js');
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
assert.equal(normalize('#01ff0a'),'#01FF0A');
assert.equal(normalize('red'),null);
for (const hex of ['#C46AFF','#FF0000','#00FF00','#0000FF','#FFFFFF','#000000','#00ADE7','#D59500']) {
  assert.equal(hsvToHex(hexToHsv(hex)),hex);
}
assert.equal(visibleAccent('#C46AFF'),'#C46AFF');
assert.notEqual(visibleAccent('#000000'),'#000000');
assert.equal(wheelPoint(100,0,200,200).h,0);
assert.equal(wheelPoint(200,100,200,200).h,90);
assert.equal(wheelPoint(100,200,200,200).h,180);
assert.equal(wheelPoint(0,100,200,200).h,270);
assert.equal(wheelPoint(100,100,200,200).s,0);
assert.equal(wheelPoint(400,100,200,200).s,1);
const rootDir=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(rootDir,'src/index.html'),'utf8'), source=fs.readFileSync(path.join(rootDir,'src/theme.js'),'utf8');
class Element {
  constructor(){
    this.value='';this.textContent='';this.checked=false;this.events={};this.attrs={};
    this.style={setProperty:(k,v)=>this.style[k]=v};
    const classes=new Set();this.classList={add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:(k,b)=>b?classes.add(k):classes.delete(k)};
  }
  addEventListener(n,f){(this.events[n]??=[]).push(f);}
  async trigger(n,e={}){if(this['on'+n])await this['on'+n](e);for(const f of this.events[n]||[])await f(e);}
  setAttribute(n,v){this.attrs[n]=v;}
  removeAttribute(n){if(n==='src')this.src='';}
  get currentSrc(){return this.src||'';}
  load(){}
  pause(){this.playing=false;}
  play(){this.playing=true;return Promise.resolve();}
  showModal(){this.open=true;}
  close(){this.open=false;}
  getBoundingClientRect(){return {left:0,top:0,width:200,height:200};}
  setPointerCapture(){this.captured=true;}
  hasPointerCapture(){return this.captured;}
}
(async()=>{
  const elements=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const $=id=>{assert.ok(elements[id],id+' exists');return elements[id];};
  const root=new Element(), saved=new Map([['studioNeonColor','#00FF99'],['studioVideoDim','45'],['studioVideoFit','contain']]);
  let persisted={name:'Test video.mp4',url:'file:///C:/Videos/Test%20video.mp4'};
  let chooseResult=null;
  const bridge={getBackgroundVideo:async()=>persisted,chooseBackgroundVideo:async()=>{if(chooseResult?.url)persisted=chooseResult;return chooseResult;},clearBackgroundVideo:async()=>{persisted=null;return true;}};
  const context=vm.createContext({document:{documentElement:root,getElementById:$},window:{studioBridge:bridge},localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)}});
  vm.runInContext(source,context);
  await new Promise(resolve=>setImmediate(resolve));
  const video=$('studioBackground');
  assert.equal($('colorHex').value,'#00FF99');
  assert.equal(root.style['--accent'],'#00FF99');
  assert.equal($('dimmingValue').textContent,'45%');
  assert.equal(video.style.objectFit,'contain');
  assert.equal($('videoName').textContent,'Test video.mp4');
  await video.trigger('loadeddata');
  assert.equal(video.playing,true);
  assert.equal(video.muted,true);
  assert.ok(root.classList.contains('video-active'));
  await $('openTheme').trigger('click');assert.equal($('themeDialog').open,true);
  await $('closeTheme').trigger('click');assert.equal($('themeDialog').open,false);
  await $('colorWheel').trigger('pointerdown',{button:0,pointerType:'touch',pointerId:1,clientX:100,clientY:0});
  assert.equal($('colorHex').value,'#FF0000');
  assert.equal(saved.get('studioNeonColor'),'#FF0000');
  await $('colorWheel').trigger('pointermove',{pointerId:1,clientX:100,clientY:200});
  assert.equal($('colorHex').value,'#00FFFF');
  $('colorHex').value='#0099FF';await $('colorHex').trigger('change');
  assert.equal(saved.get('studioNeonColor'),'#0099FF');
  $('colorHex').value='invalid';await $('colorHex').trigger('change');assert.equal($('colorHex').value,'#0099FF');
  $('colorBrightness').value=50;await $('colorBrightness').trigger('input');assert.equal($('brightnessValue').textContent,'50%');
  await $('resetNeon').trigger('click');assert.equal(saved.get('studioNeonColor'),'#C46AFF');
  $('showVideo').checked=false;await $('showVideo').trigger('change');assert.equal(video.playing,false);assert.ok(!root.classList.contains('video-active'));assert.equal(saved.get('studioVideoEnabled'),'false');
  $('showVideo').checked=true;await $('showVideo').trigger('change');assert.equal(video.playing,true);
  $('videoDimming').value='75';await $('videoDimming').trigger('input');assert.equal(root.style['--video-opacity'],'0.25');assert.equal(saved.get('studioVideoDim'),'75');
  $('videoFit').value='cover';await $('videoFit').trigger('change');assert.equal(video.style.objectFit,'cover');assert.equal(saved.get('studioVideoFit'),'cover');
  await $('chooseVideo').trigger('click');assert.equal($('videoName').textContent,'Test video.mp4');
  chooseResult={name:'New.webm',url:'file:///C:/Videos/New.webm'};await $('chooseVideo').trigger('click');
  assert.equal(video.src,chooseResult.url);await video.trigger('loadeddata');assert.ok(root.classList.contains('video-active'));
  await video.trigger('error');assert.ok(!root.classList.contains('video-active'));assert.match($('videoStatus').textContent,/could not play/);
  await $('removeVideo').trigger('click');assert.equal(persisted,null);assert.equal(video.src,'');assert.equal($('videoName').textContent,'No video selected');
  assert.ok($('removeVideo').disabled);
  console.log('PASS: color wheel, hex conversion, brightness, contrast, reset, remembered theme, video selection and restore, mute/loop, dimming, fit, pause, codec-error and removal.');
})().catch(e=>{console.error(e);process.exitCode=1;});
