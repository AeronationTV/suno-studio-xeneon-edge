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
  showModal(){this.open=true;}
  close(){this.open=false;}
  reload(){}
  setZoomFactor(value){this.zoomFactor=value;}
  copy(){this.didCopy=true;}
  paste(){this.didPaste=true;}
}
(async()=>{
  const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const element = id => { assert.ok(elements[id], 'HTML element '+id+' exists'); return elements[id]; };
  const workspace=new Element(), store=new Map();
  let clipboard='', confirm=true, opened='', openCount=0, generated='', nextReply='Pulsing analog synths and spacious drums.';
  const session={status:'connected', sharing:true, profileId:'test', identity:{email:'tester@example.test'}};
  const connected=()=>({ok:true,session,profiles:[{id:'test',label:'Test',identity:session.identity}],models:[{slug:'model',displayName:'Model'}]});
  const css = new Map();
  for (const id of ['webFallback','excludeWrap']) element(id).classList.add('hidden');
  element('mode').value='Custom';
  const context=vm.createContext({
    document:{getElementById:element, querySelector:()=>workspace, createElement:()=>new Element(), documentElement:{style:{setProperty:(k,v)=>css.set(k,v)}}},
    window:{innerWidth:2560,studioBridge:{copyText: async v=>{clipboard=v;return true},readClipboard:async()=>clipboard,
      openExternal:async v=>{opened=v;openCount++;return true},openTouchKeyboard(){},toggleFullscreen(){},
      chatState: async()=>connected(),chatSignIn:async()=>connected(),chatSelect:async()=>connected(),
      chatDisconnect:async()=>({ok:true,session:{status:'disconnected',sharing:false},profiles:[],models:[]}),
      chatGenerate:async(m,p)=>{generated=p;return {ok:true,text:nextReply}},chatClear:async()=>true,chatCancel(){},chatCancelSignIn(){}},confirm:()=>confirm},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    Event:class{constructor(type){this.type=type}}
  });
  vm.runInContext(source,context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/chat-ui.js'),'utf8'),context);
  await new Promise(setImmediate);
  element('title').value='Midnight Signal';
  element('style').value='Cinematic synthwave, punchy drums';
  element('mood').value='Atmospheric';
  await element('lyricsBrief').click();
  assert.match(element('chatPrompt').value,/fully original song lyrics/);
  assert.match(element('chatPrompt').value,/Midnight Signal/);
  assert.match(element('chatPrompt').value,/Cinematic synthwave/);
  assert.equal(generated,'');
  await element('instrumentalBrief').click();
  assert.match(element('chatPrompt').value,/instrumental-only/);
  assert.match(element('chatPrompt').value,/1000 characters/);
  await element('chatSend').click();
  assert.match(generated,/instrumental-only/);
  assert.equal(openCount,0);
  assert.equal(element('chatResponse').textContent,nextReply);
  await element('importInstrumental').click();
  assert.equal(element('style').value,nextReply);
  assert.equal(element('instrumental').checked,true);
  assert.equal(element('mode').value,'Custom');
  nextReply='[Verse 1]\nI follow the midnight signal.';
  await element('lyricsBrief').click();await element('chatSend').click();
  await element('importLyrics').click();
  assert.equal(element('lyrics').value,nextReply);
  assert.equal(element('instrumental').checked,false);
  clipboard='An accidental overwrite';
  confirm=false; await element('pasteLyrics').click(); confirm=true;
  assert.match(element('lyrics').value,/midnight signal/);
  await element('polishBrief').click();
  assert.match(element('chatPrompt').value,/Refine my music production idea/);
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
  await element('chatUsage').click();assert.equal(opened,'https://chatgpt.com/settings/usage');
  await element('chatAccount').click();assert.equal(element('chatAccountDialog').open,true);
  await element('chatAccountDone').click();assert.equal(element('chatAccountDialog').open,false);
  await element('layoutChat').click();
  nextReply='A new style from ChatGPT';
  await element('polishBrief').click();await element('chatSend').click();
  await element('importStyle').click();
  assert.equal(element('style').value,nextReply);
  assert.equal(workspace.attributes['data-layout'],'compose');
  assert.match(element('notice').textContent,/Style imported/);
  await element('chatCopy').click(); assert.equal(clipboard,nextReply);
  await element('chatNew').click(); assert.ok(element('importStyle').disabled);
  await element('chatDisconnect').click(); assert.ok(!element('chatConnect').classList.contains('hidden'));
  assert.ok(element('chatSend').disabled);
  await element('pasteSuno').click();assert.ok(element('sunoView').didPaste);
  console.log('PASS: lyrics, instrumental and refinement briefs; clipboard import and overwrite protection; mode switch; saved drafts; workspace focus, section tabs, text size, Suno zoom; native writing, send, response import, account UI, sign-out and no browser launch during generation.');
})().catch(e=>{console.error(e);process.exitCode=1});
