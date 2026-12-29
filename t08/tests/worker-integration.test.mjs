// WORKFLOW INTEGRATION ONLY: WebAuthn cryptography is explicitly stubbed.
// Actual signatures are verified by @simplewebauthn/server after npm install
// and physical device enrollment. Never cite this as a real FIDO2 pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
import {randomToken,tokenHash,bytesToB64url} from '../src/auth.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const now=Math.floor(Date.now()/1000);
class D1 {
  constructor(){this.db=new DatabaseSync(':memory:');this.db.exec(readFileSync(resolve(root,'migrations/0001_init.sql'),'utf8'));}
  prepare(sql){const stmt=this.db.prepare(sql);return {bind(...args){return {
    async first(){return stmt.get(...args) || null;},
    async all(){return {results:stmt.all(...args)};},
    async run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}};}
  };}};}
  async batch(statements){ this.db.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());this.db.exec('COMMIT');return out;}catch(e){this.db.exec('ROLLBACK');throw e;}}
  seed(){for(const id of ['owner-demo','reviewer-demo']){
    this.db.prepare('INSERT INTO accounts VALUES(?,?,?)').run(id,id,now);
    for(let i=0;i<3;i++)this.db.prepare('INSERT INTO private_notes VALUES(?,?,?,?,?)').run(`${id}-${i}`,id,`mock ${i}`,`fictional note ${id} ${i}`,now);
  }}
  async invite(id){const v=randomToken();this.db.prepare('INSERT INTO invites VALUES(?,?,NULL,?)').run(await tokenHash(v),id,now+1800);return v;}
}
const mock={
 async generateRegistrationOptions({excludeCredentials,userID}){return {rp:{name:'mock'},user:{id:bytesToB64url(userID)},challenge:randomToken(),excludeCredentials};},
 async verifyRegistrationResponse({response}){if(!response.mockValid)throw new Error('fake signature rejected');return {verified:true,registrationInfo:{credential:{id:response.id,publicKey:new Uint8Array([1,2,3,4]),counter:0},credentialDeviceType:'singleDevice',credentialBackedUp:false}};},
 async generateAuthenticationOptions(){return {challenge:randomToken()};},
 async verifyAuthenticationResponse({response}){if(!response.mockValid)throw new Error('fake signature rejected');return {verified:true,authenticationInfo:{newCounter:1}};}
};
async function loadWorker(){
  const path=resolve(root,'src',`__test_worker_${process.pid}.mjs`);
  let src=readFileSync(resolve(root,'src/worker.js'),'utf8');
  src=src.replace(/import \{\s*generateRegistrationOptions,[\s\S]+?\} from '@simplewebauthn\/server';/, 'const {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} = globalThis.__t08_mock;');
  writeFileSync(path,src);globalThis.__t08_mock=mock;
  try{return (await import(pathToFileURL(path).href+'?'+Date.now())).default;}finally{unlinkSync(path);delete globalThis.__t08_mock;}
}
const base='http://localhost:8787';
async function send(worker,env,path,method='GET',payload=undefined,cookie=''){
  const headers=new Headers();
  if(method!=='GET'){headers.set('Origin',base);headers.set('Content-Type','application/json');}
  if(cookie)headers.set('Cookie',cookie);
  const request=new Request(base+path,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload)});
  const response=await worker.fetch(request,env);
  return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]??''};
}
test('Mocked WebAuthn end-to-end exercises 401/403/409, separate accounts, session revocation, 2 keys and deletion',async()=>{
  const db=new D1();db.seed();const worker=await loadWorker();
  const env={DB:db,PUBLIC_ORIGIN:base,ASSETS:{fetch:()=>new Response('not used')}};
  const inviteA=await db.invite('owner-demo'),inviteB=await db.invite('reviewer-demo');
  assert.equal((await send(worker,env,'/api/private')).status,401);
  const oa=await send(worker,env,'/api/register/options','POST',{invite:inviteA});
  assert.equal(oa.status,200);
  const a1=await send(worker,env,'/api/register/verify','POST',{flowId:oa.body.flowId,invite:inviteA,name:'First',storageLabel:'Windows Hello',response:{id:'cred-A1',mockValid:true,response:{transports:[]}}});
  assert.equal(a1.status,200);assert.ok(a1.cookie.includes('__Host-t08_session='));
  const cA=a1.cookie;
  const privA=await send(worker,env,'/api/private','GET',undefined,cA);
  assert.equal(privA.status,200);assert.equal(privA.body.count,3);
  const reg2x=await send(worker,env,'/api/register/options','POST',{},cA);
  const reg2y=await send(worker,env,'/api/register/options','POST',{},cA);
  assert.notEqual(reg2x.body.options.challenge,reg2y.body.options.challenge);
  const a2=await send(worker,env,'/api/register/verify','POST',{flowId:reg2x.body.flowId,name:'Second',storageLabel:'Security Key',response:{id:'cred-A2',mockValid:true,response:{transports:[]}}},cA);
  assert.equal(a2.status,200);
  const keys2=await send(worker,env,'/api/credentials','GET',undefined,cA);
  assert.equal(keys2.body.credentials.length,2);
  const beforeA=await send(worker,env,'/api/private/count','GET',undefined,cA);
  assert.equal((await send(worker,env,'/api/private/reviewer-demo','GET',undefined,cA)).status,403);
  const ignoreA=await send(worker,env,'/api/private?owner=reviewer-demo','GET',undefined,cA);
  assert.equal(ignoreA.body.account,'owner-demo');
  const afterA=await send(worker,env,'/api/private/count','GET',undefined,cA);
  assert.equal(beforeA.body.count,afterA.body.count);
  const deleteA=await send(worker,env,'/api/credentials/cred-A1','DELETE',undefined,cA);
  assert.equal(deleteA.status,200);
  assert.equal((await send(worker,env,'/api/credentials/cred-A2','DELETE',undefined,cA)).status,409);
  assert.equal((await send(worker,env,'/api/logout','POST',{},cA)).status,200);
  assert.equal((await send(worker,env,'/api/private','GET',undefined,cA)).status,401);
  const login1=await send(worker,env,'/api/login/options','POST',{});
  const login2=await send(worker,env,'/api/login/options','POST',{});
  assert.notEqual(login1.body.options.challenge,login2.body.options.challenge);
  const oldKey=await send(worker,env,'/api/login/verify','POST',{flowId:login1.body.flowId,response:{id:'cred-A1',mockValid:true}});
  assert.equal(oldKey.status,401);
  const l2=await send(worker,env,'/api/login/verify','POST',{flowId:login2.body.flowId,response:{id:'cred-A2',mockValid:true}});
  assert.equal(l2.status,200);
  assert.equal((await send(worker,env,'/api/login/verify','POST',{flowId:login2.body.flowId,response:{id:'cred-A2',mockValid:true}})).status,409);
  const badOptions=await send(worker,env,'/api/login/options','POST',{});
  assert.equal((await send(worker,env,'/api/login/verify','POST',{flowId:badOptions.body.flowId,response:{id:'cred-A2',mockValid:false}})).status,401);
  const cANew=l2.cookie;
  assert.equal((await send(worker,env,'/api/logout','POST',{},cANew)).status,200);
  const ob=await send(worker,env,'/api/register/options','POST',{invite:inviteB});
  assert.equal(ob.status,200);
  const b1=await send(worker,env,'/api/register/verify','POST',{flowId:ob.body.flowId,invite:inviteB,name:'B only',storageLabel:'Other device',response:{id:'cred-B1',mockValid:true,response:{transports:[]}}});
  assert.equal(b1.status,200);const cB=b1.cookie;
  const beforeB=await send(worker,env,'/api/private/count','GET',undefined,cB);
  assert.equal((await send(worker,env,'/api/private/owner-demo','GET',undefined,cB)).status,403);
  const ignoreB=await send(worker,env,'/api/private?owner=owner-demo','GET',undefined,cB);
  assert.equal(ignoreB.body.account,'reviewer-demo');
  assert.notDeepEqual(ignoreB.body.items,privA.body.items);
  const afterB=await send(worker,env,'/api/private/count','GET',undefined,cB);
  assert.equal(beforeB.body.count,afterB.body.count);
  assert.equal((await send(worker,env,'/api/credentials/cred-B1','DELETE',undefined,cB)).status,409);
  assert.equal((await send(worker,env,'/api/private','GET')).status,401);
});
