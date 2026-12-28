'use strict';
const {build,Platform,Arch}=require('electron-builder');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
function inferRepository(){
  const env=process.env.GITHUB_REPOSITORY||process.env.STUDIO_GITHUB_REPOSITORY;
  if(env&&/^[A-Za-z0-9-]+\/[-A-Za-z0-9_.]+$/.test(env))return env;
  try{
    const remote=execFileSync('git',['config','--get','remote.origin.url'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
    const match=remote.match(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([A-Za-z0-9-]+\/[-A-Za-z0-9_.]+?)(?:\.git)?\/?$/i);
    if(match)return match[1];
  }catch(_){}
  return null;
}
const repo=inferRepository();
if(process.env.CI && !repo){throw new Error('A GitHub repository is required to generate the update feed.');}
const [owner,name]=repo?repo.split('/'):['',''];
console.log(repo?'Building with public GitHub update feed: '+repo:'Building offline installer without update feed. Clone your GitHub repository to enable updates.');
build({
  projectDir:path.resolve(__dirname,'..'),
  targets:Platform.WINDOWS.createTarget('nsis',Arch.x64),
  publish:'never',
  config:{publish:repo?[{provider:'github',owner,repo:name,private:false,releaseType:'release'}]:null}
}).then(files=>console.log('Built:',files)).catch(error=>{console.error(error);process.exitCode=1;});
