const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname,'../src/renderer.js'),'utf8');
const html = fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8');
class Element {
  constructor() {
    this.value = ''; this.checked = false; this.textContent = '';
    this.children = []; this.events = {}; this.attributes = {};
    const set = new Set();
    this.classList = {add: x=>set.add(x), remove:x=>set.delete(x), contains:x=>set.has(x),
      toggle:(x,force)=>{let on=force===undefined?!set.has(x):force;on?set.add(x):set.delete(x);return on;}};
  }
  set innerHTML(_) { this.children = []; }
  addEventListener(name,fn) { (this.events[name] ??= []).push(fn); }
  dispatchEvent(evt) { evt.target=this; for (const fn of this.events[evt.type]||[]) fn(evt); }
  async click() { if(this.onclick) await this.onclick(); for(const fn of this.events.click||[]) await fn({target:this}); }
  setAttribute(k,v){this.attributes[k]=v;}
  appendChild(e){this.children.push(e);}
  focus(){}
  reload(){}
  setZoomFactor(value){this.zoomFactor=value;}
  copy(){this.didCopy=true;}
  paste(){this.didPaste=true;}
}
(async()=>{
  const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const element = id => { assert.ok(elements[id], 'HTML element '+id+' exists'); return elements[id]; };
  const workspace=new Element(), store=new Map();
  let clipboard='', confirm=true, opened='', openCount=0, browserOK=true, copyOK=true;
  const css = new Map();
  for (const id of ['webFallback','excludeWrap']) element(id).classList.add('hidden');
  element('mode').value='Custom';
  const context=vm.createContext({
    document:{getElementById:element, querySelector:()=>workspace, createElement:()=>new Element(), documentElement:{style:{setProperty:(k,v)=>css.set(k,v)}}},
    window:{innerWidth:2560,studioBridge:{copyText: async v=>{if(!copyOK)return false;clipboard=v;return true},readClipboard:async()=>clipboard,
      openExternal:async v=>{opened=v;openCount++;return browserOK},openTouchKeyboard(){},toggleFullscreen(){}},confirm:()=>confirm},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    Event:class{constructor(type){this.type=type}}
  });
  vm.runInContext(source,context);
  element('title').value='Midnight Signal';
  element('style').value='Cinematic synthwave, punchy drums';
  element('mood').value='Atmospheric';
  await element('lyricsBrief').click();
  assert.match(clipboard,/fully original song lyrics/);
  assert.match(clipboard,/Midnight Signal/);
  assert.match(clipboard,/Cinematic synthwave/);
  assert.equal(opened,'https://chatgpt.com/');
  assert.match(element('writingStatus').textContent,/browser opened/);
  const brief=clipboard;
  await element('importLyrics').click();
  assert.equal(element('lyrics').value,'');
  assert.match(element('writingStatus').textContent,/still contains your writing brief/);
  assert.equal(clipboard,brief);
  await element('instrumentalBrief').click();
  assert.match(clipboard,/instrumental-only/);
  assert.match(clipboard,/1000 characters/);
  clipboard='Pulsing analog synths and spacious drums.';
  await element('importInstrumental').click();
  assert.equal(element('style').value,clipboard);
  assert.equal(element('instrumental').checked,true);
  assert.equal(element('mode').value,'Custom');
  clipboard='[Verse 1]\nI follow the midnight signal.';
  await element('importLyrics').click();
  assert.equal(element('lyrics').value,clipboard);
  assert.equal(element('instrumental').checked,false);
  clipboard='An accidental overwrite';
  confirm=false; await element('pasteLyrics').click(); confirm=true;
  assert.match(element('lyrics').value,/midnight signal/);
  await element('polishBrief').click();
  assert.match(clipboard,/Refine my music production idea/);
  await element('saveDraft').click();
  assert.equal(JSON.parse(store.get('sunoStudioDrafts')).length,1);
  assert.equal(workspace.attributes["data-layout"],"all");
  await element("layoutChat").click();assert.equal(workspace.attributes["data-layout"],"chat");
  await element("layoutCompose").click();assert.equal(workspace.attributes["data-layout"],"compose");
  await element("tabStyle").click();assert.ok(!element("sectionStyle").classList.contains("hidden"));
  assert.ok(element("sectionTrack").classList.contains("hidden"));
  await element("tabLyrics").click();assert.ok(!element("sectionLyrics").classList.contains("hidden"));
  await element("layoutSuno").click();assert.equal(workspace.attributes["data-layout"],"suno");
  await element("layoutAll").click();assert.equal(workspace.attributes["data-layout"],"all");
  assert.equal(css.get("--compose-text"),"20px");
  await element("textLarger").click();assert.equal(css.get("--compose-text"),"22px");
  assert.equal(store.get("sunoComposerText"),"22");
  for(let i=0;i<10;i++) await element("textLarger").click();
  assert.equal(css.get("--compose-text"),"28px");assert.ok(element("textLarger").disabled);
  await element("textReset").click();assert.equal(css.get("--compose-text"),"20px");
  assert.equal(element("sunoView").zoomFactor,1.2);
  await element("sunoZoomOut").click();assert.equal(element("sunoView").zoomFactor,1.1);
  element("sunoView").dispatchEvent({type:"dom-ready"});assert.equal(element("sunoView").zoomFactor,1.1);
  assert.ok(!html.includes('persist:chatgpt-studio'));
  assert.ok(!html.includes('id="chatView"'));
  const main = fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  assert.ok(!main.includes('persist:chatgpt-studio'));
  assert.match(main,/externalSites\.has\(url\)/);
  assert.match(main,/shell\.openExternal\(url\)/);
  await element('openChat').click();assert.equal(opened,'https://chatgpt.com/');
  assert.match(element('writingStatus').textContent,/default browser/);
  element('openWithBrief').checked=false;
  element('openWithBrief').dispatchEvent({type:'change'});
  assert.equal(store.get('studioOpenChatWithBrief'),'false');
  let count=openCount;
  await element('lyricsBrief').click();
  assert.equal(openCount,count);
  assert.match(element('writingStatus').textContent,/existing ChatGPT browser tab/);
  element('openWithBrief').checked=true;
  browserOK=false;
  await element('instrumentalBrief').click();
  assert.match(element('writingStatus').textContent,/Brief copied, but the browser could not open/);
  assert.match(clipboard,/instrumental-only/);
  browserOK=true; copyOK=false; count=openCount;
  await element('lyricsBrief').click();
  assert.equal(openCount,count);
  assert.match(element('writingStatus').textContent,/Clipboard unavailable/);
  copyOK=true;
  await element('layoutChat').click();
  clipboard='A new style from ChatGPT';
  await element('importStyle').click();
  assert.equal(element('style').value,clipboard);
  assert.equal(workspace.attributes['data-layout'],'compose');
  assert.match(element('notice').textContent,/Style pasted/);
  clipboard='';
  await element('importLyrics').click();
  assert.match(element('writingStatus').textContent,/Clipboard is empty/);
  await element('pasteSuno').click();assert.ok(element('sunoView').didPaste);
  console.log('PASS: lyrics, instrumental and refinement briefs; clipboard import and overwrite protection; mode switch; saved drafts; workspace focus, section tabs, text size, Suno zoom; default browser handoff, clipboard-only preference, failure handling and response import.');
})().catch(e=>{console.error(e);process.exitCode=1});
