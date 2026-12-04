import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.umask(0o077);
const base='https://komodo.moyuu.ink';
const results=[];
const credentials={'X-Api-Key':process.env.KOMODO_API_KEY,'X-Api-Secret':process.env.KOMODO_API_SECRET};
if(Object.values(credentials).some(value=>!value||/[\r\n]/.test(value)))throw Error('Both configured API credentials are required');
function summarize(label,status,headers,body,protocol){
  let parsed;
  try{parsed=JSON.parse(body);}catch{}
  const record={label,status,protocol,contentType:headers.get('content-type'),challenge:headers.get('cf-mitigated'),ray:headers.get('cf-ray'),json:parsed!==undefined,authenticated:label.includes('authenticated')&&status===200&&parsed?.name==='tooldeck'};
  if(status===401&&parsed?.error==='Invalid client credentials')record.error='Invalid client credentials';
  if(parsed?.name==='tooldeck')record.stack='tooldeck';
  results.push(record);
  // Do not log Stack configuration, response HTML, request headers, or credentials.
  console.log(JSON.stringify(record));
}
function curl(label,request,payload,{authenticated=false,http1=false}={}){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'komodo-network-'));
 try{
  const bodyFile=path.join(directory,'body');
  const headerFile=path.join(directory,'headers');
  const headers={'Content-Type':'application/json',...(authenticated?credentials:{})};
  const config=[`url = ${JSON.stringify(base+'/'+request)}`,...Object.entries(headers).map(([key,value])=>`header = ${JSON.stringify(key+': '+value)}`),`data = ${JSON.stringify(JSON.stringify(payload))}`].join('\n');
  const args=['--silent','--show-error','--max-time','30','--request','POST','--config','-','--output',bodyFile,'--dump-header',headerFile,'--write-out','%{json}',...(http1?['--http1.1']:[])];
  let metadata;
  try{metadata=JSON.parse(execFileSync('curl',args,{input:config,encoding:'utf8',timeout:35000,stdio:['pipe','pipe','pipe']}));}catch(error){const result={label,transportError:true,exitStatus:error.status??null};results.push(result);console.log(JSON.stringify(result));return;}
  const pairs=fs.readFileSync(headerFile,'utf8').trim().split(/\r?\n/).filter(line=>line.includes(':')).map(line=>{const at=line.indexOf(':');return[line.slice(0,at),line.slice(at+1).trim()];});
  summarize(label,metadata.response_code,new Headers(pairs),fs.readFileSync(bodyFile,'utf8'),metadata.http_version);
 }finally{fs.rmSync(directory,{recursive:true,force:true});}
}
async function node(label,request,payload,{authenticated=false,userAgent}={}){
 try{
  const response=await fetch(base+'/'+request,{method:'POST',headers:{'Content-Type':'application/json',...(authenticated?credentials:{}),...(userAgent?{'User-Agent':userAgent}:{})},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(30000)});
  summarize(label,response.status,response.headers,await response.text(),'Node fetch');
 }catch{const result={label,transportError:true};results.push(result);console.log(JSON.stringify(result));}
}
console.log(execFileSync('curl',['--version'],{encoding:'utf8'}).split(/\r?\n/)[0]);
curl('curl-exact-user-command','read/GetVersion',{});
curl('curl-authenticated-default','read/GetStack',{stack:'tooldeck'},{authenticated:true});
curl('curl-authenticated-http1','read/GetStack',{stack:'tooldeck'},{authenticated:true,http1:true});
await node('node-version-default','read/GetVersion',{});
await node('node-authenticated-release-client','read/GetStack',{stack:'tooldeck'},{authenticated:true,userAgent:'Komodo-Release-Client/1.0'});
await node('node-authenticated-curl-agent','read/GetStack',{stack:'tooldeck'},{authenticated:true,userAgent:execFileSync('curl',['--version'],{encoding:'utf8'}).split(/\r?\n/)[0].split(' ')[0]+'/'+execFileSync('curl',['--version'],{encoding:'utf8'}).split(' ')[1]});
if(process.env.GITHUB_STEP_SUMMARY){fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Read-only Komodo client comparison\n\n| Test | HTTP | Protocol | CF challenge | JSON |\n| --- | --- | --- | --- | --- |\n'+results.map(result=>`| ${result.label} | ${result.status??'transport error'} | ${result.protocol??''} | ${result.challenge??''} | ${result.json??false} |`).join('\n')+'\n');}
