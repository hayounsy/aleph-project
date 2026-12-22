import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { KSTToday, validDate, normalizedMetrics } from '../src/worker.js';
class D1Shim {
 constructor(){this.conn=new DatabaseSync(':memory:');this.conn.exec(fs.readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));}
 prepare(sql){const c=this.conn;return {bind(...args){return {first:async()=>c.prepare(sql).get(...args)||null,all:async()=>({results:c.prepare(sql).all(...args)}),run:async()=>c.prepare(sql).run(...args),__run:()=>c.prepare(sql).run(...args)};}};}
 async batch(statements){this.conn.exec('BEGIN IMMEDIATE');try{const out=[];for(const p of statements)out.push(p.__run());this.conn.exec('COMMIT');return out;}catch(e){this.conn.exec('ROLLBACK');throw e;}}
}
function fixture(){const env={DB:new D1Shim(),ASSETS:{fetch:async()=>new Response('asset')}};const call=async(path,method='GET',body,headers={})=>{const url='https://pds.example.test'+path;const init={method,headers:{...headers}};if(body!==undefined){init.body=JSON.stringify(body);Object.assign(init.headers,{'content-type':'application/json','x-pds-client':'t06','origin':'https://pds.example.test'});}else if(method!=='GET'){init.body='{}';Object.assign(init.headers,{'content-type':'application/json','x-pds-client':'t06','origin':'https://pds.example.test'});}const res=await worker.fetch(new Request(url,init),env);const data=JSON.parse(await res.text());return {...data,status:res.status};};return {env,call};}
const plan = (title='학습 계획')=>({title,period_start:'2026-12-21',period_end:'2026-12-28',priority:'high',success_criteria:'실제 활동 다섯 개 기록 및 회고',estimated_minutes:240});
const task = (title,due_date='2026-12-22',minutes=40)=>({title,due_date,priority:'medium',tag:'학습',estimated_minutes:minutes});
test('PDS-T01 계획 원본 보존, 수정 이력, 서버 영속 접근', async()=>{
 const {env,call}=fixture();
 assert.equal((await call('/api/health')).persistentDatabase,'Cloudflare D1');
 const create=await call('/api/plans','POST',plan());assert.equal(create.status,201);
 await call(`/api/plans/${create.id}`,'PATCH',{success_criteria:'수정된 성공 기준',estimated_minutes:360});
 const versions=await call(`/api/plans/${create.id}/revisions`);
 assert.equal(versions.revisions.length,2);assert.equal(versions.revisions[0].success_criteria,'실제 활동 다섯 개 기록 및 회고');assert.equal(versions.revisions[1].estimated_minutes,360);
 assert.equal((await call('/api/plans')).plans[0].estimated_minutes,360);
 // Same D1 instance persists between independent HTTP requests.
 assert.equal((await call(`/api/plans/${create.id}`)).plan.success_criteria,'수정된 성공 기준');
 assert.equal(env.DB.conn.prepare('SELECT COUNT(*) as n FROM plan_revisions').get().n,2);
});
test('PDS-T02 실제 할 일 CRUD · 검색 · 필터 · 정렬 · 완료 멱등성', async()=>{
 const {env,call}=fixture(), id=(await call('/api/plans','POST',plan())).id;
 const tasks=[];for(let i=0;i<5;i++){const created=await call(`/api/plans/${id}/tasks`,'POST',task(`할 일 ${i+1}`,`2026-12-${String(22+i).padStart(2,'0')}`,30+i));assert.equal(created.status,201);tasks.push(created.id);}
 assert.equal((await call(`/api/plans/${id}/tasks?sort=due_desc`)).tasks[0].title,'할 일 5');
 assert.equal((await call(`/api/plans/${id}/tasks?search=%ED%95%A0%20%EC%9D%BC%203`)).tasks.length,1);
 await call(`/api/tasks/${tasks[0]}`,'PATCH',{title:'수정한 할 일',tag:'보안',priority:'high'});
 assert.equal((await call(`/api/plans/${id}/tasks?tag=%EB%B3%B4%EC%95%88`)).tasks.length,1);
 await call(`/api/tasks/${tasks[0]}/complete`,'POST',{});
 await call(`/api/tasks/${tasks[0]}/complete`,'POST',{});
 assert.equal(env.DB.conn.prepare('SELECT COUNT(*) as n FROM completions').get().n,1);
 let summary=await call(`/api/plans/${id}/summary`);assert.equal(summary.summary.completed,1);assert.equal(summary.summary.planned,5);
 await call(`/api/tasks/${tasks[0]}/undo`,'POST',{});assert.equal((await call(`/api/plans/${id}/summary`)).summary.completed,0);
 await call(`/api/tasks/${tasks[0]}/complete`,'POST',{});assert.equal(env.DB.conn.prepare('SELECT COUNT(*) as n FROM completions').get().n,1);
 await call(`/api/tasks/${tasks[1]}`,'DELETE');summary=await call(`/api/plans/${id}/summary`);assert.equal(summary.summary.planned,4);
 assert.equal((await call(`/api/plans/${id}/tasks?state=completed`)).tasks.length,1);
});
test('PDS-T03 실행 3건은 계획을 보존하고 회고 집계의 근거로 연결',async()=>{
 const {call}=fixture();const pid=(await call('/api/plans','POST',plan())).id;
 const a=(await call(`/api/plans/${pid}/tasks`,'POST',task('실행할 일 A', '2026-12-21',60))).id;
 const b=(await call(`/api/plans/${pid}/tasks`,'POST',task('실행할 일 B', '2026-12-22',30))).id;
 for(const e of [
  {id:a,start:'2026-12-21T09:00:00+09:00',end:'2026-12-21T09:30:00+09:00',blocker:'자료 검색 지연'},
  {id:a,start:'2026-12-21T10:00:00+09:00',end:'2026-12-21T10:20:00+09:00',blocker:'또 자료 검색'},
  {id:b,start:'2026-12-21T10:40:00+09:00',end:'2026-12-21T10:50:00+09:00',blocker:''}
 ]){
   const r=await call(`/api/tasks/${e.id}/executions`,'POST',{started_at:e.start,ended_at:e.end,blocker:e.blocker});assert.equal(r.status,201);
 }
 const summary=await call(`/api/plans/${pid}/summary`);
 assert.deepEqual([summary.summary.planned,summary.summary.blocked,summary.summary.estimated_minutes,summary.summary.actual_minutes,summary.summary.delta_minutes],[2,1,90,60,-30]);
 assert.equal(summary.basis.blocked.length,1);
 const revisions=await call(`/api/plans/${pid}/revisions`);assert.equal(revisions.revisions.length,1); // Executions did not rewrite plan.
 assert.equal((await call(`/api/tasks/${a}/executions`)).executions.length,2);
});
test('PDS-T04 회고 개선점 → 다음 계획 연결, 내보내기 전체 테이블',async()=>{
 const {call}=fixture(),pid=(await call('/api/plans','POST',plan())).id;
 const review=await call(`/api/plans/${pid}/review`,'POST',{improvement:'막힘 시간을 다음 주 계획에 포함한다'});
 const p=await call('/api/plans','POST',{...plan('개선한 다음 계획'),source_review_id:review.id});assert.equal(p.status,201);
 const summary=await call(`/api/plans/${pid}/summary`);assert.equal(summary.nextPlans[0].id,p.id);
 const exported=await call('/api/export');assert.equal(exported.schemaVersion,2);assert.equal(exported.data.plans.length,2);assert.equal(exported.data.reviews.length,1);
});
test('PDS-T05 KST 지연 판단, 완료/지연 중복 배제, 같은 수치의 근거 제공',()=>{
 assert.equal(validDate('2026-02-29'),false);assert.equal(validDate('2028-02-29'),true);
 const d=KSTToday(new Date('2026-12-21T15:30:00Z'));assert.equal(d,'2026-12-22');
 const m=normalizedMetrics([{id:'1',title:'a',due_date:'2026-12-20',completed:1,estimated_minutes:10,actual_minutes:20,blocked:0},{id:'2',title:'b',due_date:'2026-12-21',completed:0,estimated_minutes:10,actual_minutes:0,blocked:1}],d);
 assert.deepEqual([m.summary.planned,m.summary.completed,m.summary.overdue,m.summary.blocked,m.summary.delta_minutes],[2,1,1,1,0]);
 assert.deepEqual(m.basis.overdue.map(v=>v.id),['2']);
});
test('PDS-T06 사용자 입력·헤더·공격 문자열 안전성 및 XSS 미실행 렌더링 방식',async()=>{
 const {call}=fixture();
 assert.equal((await call('/api/plans','POST',{...plan(),period_start:'2026-02-31'})).status,400);
 assert.equal((await call('/api/plans','POST',{...plan(),priority:'urgent;DROP TABLE plans'})).status,400);
 const xss='<img src=x onerror=alert(1)>';const p=(await call('/api/plans','POST',{...plan(),title:xss})).id;
 assert.equal((await call(`/api/plans/${p}`)).plan.title,xss);
 const js=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');assert.equal(/innerHTML\s*=|insertAdjacentHTML\(/.test(js),false);
 const r=await call(`/api/plans/${p}/tasks`,'POST',{...task('test'),tag:xss});assert.equal(r.status,201);
});
