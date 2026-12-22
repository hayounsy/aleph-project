/* Local-only preview with genuine file-backed SQLite. Node >=22.13 required.
 * Production remains Cloudflare D1; no secrets or real records are seeded.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/worker.js';
const root=path.dirname(fileURLToPath(import.meta.url));
const dir=path.resolve(root,'..');
const save=path.join(dir,'.local');fs.mkdirSync(save,{recursive:true});
const db=new DatabaseSync(path.join(save,'pds.sqlite'));
db.exec('PRAGMA foreign_keys=ON');
db.exec(fs.readFileSync(path.join(dir,'migrations/0001_initial.sql'),'utf8'));
const env={
 DB_KIND:"Local file-backed SQLite",
 DB:{
  prepare(statement){return{bind(...args){return{
   first:async()=>db.prepare(statement).get(...args)||null,
   all:async()=>({results:db.prepare(statement).all(...args)}),
   run:async()=>db.prepare(statement).run(...args),
   __run:()=>db.prepare(statement).run(...args)
  };}};},
  async batch(stmts){db.exec('BEGIN IMMEDIATE');try{let r=stmts.map(s=>s.__run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}
 },
 ASSETS:{async fetch(req){
  const pathname=new URL(req.url).pathname;
  const files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js'};
  const file=files[pathname];if(!file)return new Response('not found',{status:404});
  const b=fs.readFileSync(path.join(dir,'public',file));
  const ct=file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8';
  return new Response(b,{status:200,headers:{'content-type':ct,'cache-control':'no-store'}});
 }}
};
const port=Number(process.env.PORT || 8787);
const server=http.createServer(async(req,res)=>{
 try{
  const host=req.headers.host || `127.0.0.1:${port}`;
  const url=`http://${host}${req.url}`;
  const parts=[];for await(const part of req)parts.push(part);
  const body=Buffer.concat(parts);
  const request=new Request(url,{method:req.method,headers:req.headers,...(req.method!=='GET'&&req.method!=='HEAD'?{body}: {})});
  const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500,{'content-type':'text/plain'});res.end('local preview error');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Local persistent DB preview: http://127.0.0.1:${port} (Ctrl+C to stop)`));
