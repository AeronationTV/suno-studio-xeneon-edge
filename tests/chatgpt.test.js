'use strict';
const assert=require('node:assert/strict');
const {createWritingController,credentialEncryption}=require('../src/chatgpt');
(async()=>{
  const dpapi={isEncryptionAvailable:()=>true,encryptString:v=>Buffer.from('protected:'+v),decryptString:b=>b.toString().slice(10)};
  const enc=credentialEncryption(dpapi,'win32',()=>true);
  assert.ok(enc.isAvailable());assert.equal(enc.decrypt(enc.encrypt('test')),'test');
  assert.equal(credentialEncryption(dpapi,'linux',()=>true).isAvailable(),false);
  assert.throws(()=>credentialEncryption(dpapi,'win32',()=>false).encrypt('test'));
  const accounts=[{id:'a',label:'Account 1',status:'disconnected',sharing:false,identity:{email:'one@example.test'}}];
  let selected=accounts[0], calls=[], failed=false, canceled=false;
  const mock={
    getSession:async()=>({...selected,profileId:selected.id,profileLabel:selected.label,accessToken:'never expose this'}),
    listProfiles:async()=>accounts,
    signIn:async({newProfile,profileId})=>{
      if(newProfile){selected={id:'b',label:'Account 2',status:'connected',sharing:true,identity:{email:'two@example.test'},refreshToken:'hidden'};accounts.push(selected);}
      else {selected=accounts.find(a=>a.id===profileId);selected.status='connected';selected.sharing=true;}
    },
    selectProfile:async id=>{selected=accounts.find(a=>a.id===id);},
    listModels:async()=>[{slug:'eligible-model',displayName:'Eligible Model'}],
    disconnect:async()=>{selected.status='disconnected';selected.sharing=false;},
    cancelSignIn(){canceled=true;},
    streamResponse:async opts=>{calls.push(opts);if(failed)throw {code:'subscription_sharing_usage_limit_exceeded',message:'secret raw response'};return {text:'Original reply'};}
  };
  const c=createWritingController(mock);
  let result=await c.state();assert.equal(result.session.sharing,false);assert.deepEqual(result.models,[]);assert.ok(!JSON.stringify(result).includes('never expose'));
  assert.equal((await c.generate('eligible-model','hello')).ok,false);assert.equal(calls.length,0);
  result=await c.signIn('a',false);assert.ok(result.session.sharing);assert.equal(result.models[0].slug,'eligible-model');
  assert.equal((await c.generate('bad-model','hello')).ok,false);
  assert.equal((await c.generate('eligible-model','')).ok,false);
  result=await c.generate('eligible-model','Write original lyrics.');assert.equal(result.text,'Original reply');
  assert.equal(calls[0].input.length,1);assert.match(calls[0].instructions,/original lyrics/);
  await c.generate('eligible-model','Revise the chorus');assert.equal(calls[1].input.length,3);
  result=await c.signIn('',true);assert.equal(result.session.identity.email,'two@example.test');
  assert.equal(result.profiles.length,2);assert.ok(!JSON.stringify(result).includes('refreshToken'));
  await c.generate('eligible-model','new account');assert.equal(calls[2].input.length,1);
  await c.select('a');await c.generate('eligible-model','back');assert.equal(calls[3].input.length,1);
  failed=true;result=await c.generate('eligible-model','next');assert.equal(result.ok,false);assert.match(result.error.message,/Manage usage/);assert.ok(!JSON.stringify(result).includes('secret raw response'));
  failed=false;c.clear();await c.generate('eligible-model','fresh');assert.equal(calls.at(-1).input.length,1);
  await c.disconnect();assert.equal((await c.generate('eligible-model','no')).ok,false);
  console.log('PASS: separate accounts, plan permission/model checks, DPAPI-only protection, conversation isolation, errors and sign-out.');
})().catch(e=>{console.error(e);process.exitCode=1});
