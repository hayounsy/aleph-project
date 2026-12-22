/* ALEPH T06 — public Plan-Do-See API. Cloudflare Workers + persistent D1.
 * No authentication by design until T07. Only non-sensitive public records permitted.
 */
const jsonHeaders = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const priorities = new Set(['high', 'medium', 'low']);
const sortable = {
  due_asc: 't.due_date ASC, t.created_at ASC, t.id ASC',
  due_desc: 't.due_date DESC, t.created_at ASC, t.id ASC',
  newest: 't.created_at DESC, t.id ASC',
  oldest: 't.created_at ASC, t.id ASC',
  title: 't.title COLLATE NOCASE ASC, t.created_at ASC, t.id ASC',
  priority: "CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC, t.due_date ASC, t.id ASC"
};
class RequestError extends Error { constructor(status, message) { super(message); this.status = status; } }
function assert(ok, msg, status=400) { if (!ok) throw new RequestError(status, msg); }
function KSTToday(now = new Date()) { return new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now); }
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === value;
}
function string(value, field, max, min=1) {
  assert(typeof value === 'string', `${field}: 문자열을 입력하세요.`);
  const v = value.trim();
  assert(v.length >= min && v.length <= max, `${field}: ${min}~${max}자를 입력하세요.`);
  return v;
}
function integer(value, field, max=100000) {
  assert(Number.isInteger(value) && value >= 0 && value <= max, `${field}: 0~${max} 정수 분으로 입력하세요.`);
  return value;
}
function date(value,field) { assert(validDate(value),`${field}: 유효한 YYYY-MM-DD 날짜를 입력하세요.`); return value; }
function priority(value) { assert(priorities.has(value),'우선순위는 high/medium/low 중 하나여야 합니다.'); return value; }
function payloadPlan(data) {
  assert(data && typeof data==='object' && !Array.isArray(data),'계획 객체가 필요합니다.');
  const p = {
    title: string(data.title,'계획명',120),
    period_start:date(data.period_start,'시작일'),
    period_end:date(data.period_end,'종료일'),
    priority:priority(data.priority),
    success_criteria:string(data.success_criteria,'성공 기준',500),
    estimated_minutes:integer(data.estimated_minutes,'예상 시간')
  };
  assert(p.period_start <= p.period_end,'시작일이 종료일보다 늦을 수 없습니다.');
  return p;
}
function payloadTask(data) {
  assert(data && typeof data==='object' && !Array.isArray(data),'할 일 객체가 필요합니다.');
  return {
    title:string(data.title,'할 일',160),
    due_date:date(data.due_date,'마감일'),
    priority:priority(data.priority),
    tag:string(data.tag ?? '', '태그', 35, 0),
    estimated_minutes:integer(data.estimated_minutes,'예상 시간')
  };
}
function parsedExecution(data) {
  assert(data && typeof data==='object' && !Array.isArray(data),'실행 기록 객체가 필요합니다.');
  const match = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
  assert(typeof data.started_at==='string' && match.test(data.started_at) && typeof data.ended_at==='string' && match.test(data.ended_at),'실행 시작·종료 시각에는 UTC 또는 오프셋이 필요합니다.');
  const start=Date.parse(data.started_at), end=Date.parse(data.ended_at);
  assert(Number.isFinite(start)&&Number.isFinite(end)&&end>=start,'실행 종료 시각은 시작보다 빠를 수 없습니다.');
  const minutes=Math.ceil((end-start)/60000);
  assert(minutes<=1440,'한 실행 기록은 최대 24시간입니다.');
  return {started_at:new Date(start).toISOString(),ended_at:new Date(end).toISOString(),actual_minutes:minutes,blocker:string(data.blocker ?? '','막힘 사유',500,0)};
}
function j(data,status=200,extra={}) {return new Response(JSON.stringify(data),{status,headers:{...jsonHeaders,...extra}});}
function sql(db,statement,...params){return db.prepare(statement).bind(...params);}
async function one(db,statement,...params){return sql(db,statement,...params).first();}
async function all(db,statement,...params){return (await sql(db,statement,...params).all()).results;}
async function mustPlan(db,id) {const p=await one(db,'SELECT * FROM plans WHERE id=?',id);assert(p,'계획을 찾을 수 없습니다.',404);return p;}
async function mustTask(db,id) {const t=await one(db,'SELECT * FROM tasks WHERE id=? AND deleted_at IS NULL',id);assert(t,'할 일을 찾을 수 없습니다.',404);return t;}
async function getJson(request) {
  assert((request.headers.get('content-type') || '').toLowerCase().startsWith('application/json'),'Content-Type은 application/json이어야 합니다.',415);
  assert(request.headers.get('x-pds-client')==='t06','X-PDS-Client: t06 헤더가 필요합니다.',403);
  const origin=request.headers.get('origin');
  if(origin) assert(origin===new URL(request.url).origin,'동일 출처 요청만 허용합니다.',403);
  const text=await request.text();assert(text.length<=16384,'요청 본문이 너무 큽니다.',413);
  try{return JSON.parse(text);}catch{throw new RequestError(400,'올바른 JSON이 아닙니다.');}
}
function taskFields(p){return [p.title,p.due_date,p.priority,p.tag,p.estimated_minutes];}
function planFields(p){return [p.title,p.period_start,p.period_end,p.priority,p.success_criteria,p.estimated_minutes];}
function normalizedMetrics(tasks,today=KSTToday()) {
  const basis={all:[],completed:[],overdue:[],blocked:[],estimated:[],actual:[]};
  const summary={planned:0,completed:0,overdue:0,blocked:0,estimated_minutes:0,actual_minutes:0,delta_minutes:0};
  for(const t of tasks){
    summary.planned++;
    const item={id:t.id,title:t.title,due_date:t.due_date,completed:Boolean(t.completed),estimated_minutes:t.estimated_minutes,actual_minutes:Number(t.actual_minutes||0),blocked:Boolean(t.blocked)};
    basis.all.push(item); basis.estimated.push(item); basis.actual.push(item);
    if(t.completed){summary.completed++;basis.completed.push(item);}
    else if(t.due_date<today){summary.overdue++;basis.overdue.push(item);}
    if(t.blocked){summary.blocked++;basis.blocked.push(item);}
    summary.estimated_minutes+=t.estimated_minutes;
    summary.actual_minutes+=Number(t.actual_minutes||0);
  }
  summary.delta_minutes=summary.actual_minutes-summary.estimated_minutes;
  return {summary,basis};
}
const taskSelect=`SELECT t.*, COALESCE((SELECT SUM(e.actual_minutes) FROM executions e WHERE e.task_id=t.id),0) AS actual_minutes,
  EXISTS(SELECT 1 FROM executions e WHERE e.task_id=t.id AND length(trim(e.blocker))>0) AS blocked
  FROM tasks t WHERE t.plan_id=? AND t.deleted_at IS NULL`;
async function api(request,env){
  const db=env.DB; assert(db,'서버 DB 연결이 구성되지 않았습니다.',503);
  const u=new URL(request.url), path=u.pathname, method=request.method, now=new Date().toISOString();
  if(path==='/api/health' && method==='GET'){
    const check=await one(db,'SELECT COUNT(*) as total FROM plans');
    return j({ok:true,persistentDatabase:env.DB_KIND||'Cloudflare D1',plans:Number(check.total)});
  }
  if(path==='/api/plans' && method==='GET'){
    const plans=await all(db,`SELECT p.*, (SELECT COUNT(*) FROM tasks t WHERE t.plan_id=p.id AND t.deleted_at IS NULL) AS task_count FROM plans p ORDER BY p.created_at DESC,p.id ASC`);
    return j({plans,today:KSTToday()});
  }
  if(path==='/api/plans' && method==='POST'){
    const data=await getJson(request),p=payloadPlan(data),id=crypto.randomUUID();
    const source=data.source_review_id===undefined || data.source_review_id===null ? null:string(data.source_review_id,'출처 회고 ID',60);
    if(source)assert(await one(db,'SELECT id FROM reviews WHERE id=?',source),'연결할 회고를 찾을 수 없습니다.',404);
    await db.batch([
      sql(db,'INSERT INTO plans(id,title,period_start,period_end,priority,success_criteria,estimated_minutes,source_review_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)',id,...planFields(p),source,now,now),
      sql(db,'INSERT INTO plan_revisions(plan_id,version,title,period_start,period_end,priority,success_criteria,estimated_minutes,recorded_at) VALUES (?,1,?,?,?,?,?,?,?)',id,...planFields(p),now)
    ]);
    return j({id,created:true},201);
  }
  if(path==='/api/export' && method==='GET'){
    const exported={schemaVersion:2,exportedAt:now,timezone:'Asia/Seoul',units:{duration:'minutes'},publicDataWarning:'로그인 미적용: 공개 가능한 내용만',data:{}};
    for(const table of ['plans','plan_revisions','tasks','completions','executions','reviews']){
      exported.data[table]=await all(db,`SELECT * FROM ${table} ORDER BY ${table==='plan_revisions'?'plan_id ASC, version ASC':'rowid ASC'}`);
    }
    return j(exported,200,{'content-disposition':'attachment; filename="aleph-pds-export.json"'});
  }
  const pMatch=path.match(/^\/api\/plans\/([a-f0-9-]{36})(?:\/(revisions|tasks|summary|review))?$/);
  if(pMatch){
    const [_,id,action]=pMatch;const plan=await mustPlan(db,id);
    if(!action && method==='GET')return j({plan});
    if(!action && method==='PATCH'){
      const data=await getJson(request),p=payloadPlan({...plan,...data});
      await db.batch([
        sql(db,'UPDATE plans SET title=?,period_start=?,period_end=?,priority=?,success_criteria=?,estimated_minutes=?,updated_at=? WHERE id=?',...planFields(p),now,id),
        sql(db,`INSERT INTO plan_revisions(plan_id,version,title,period_start,period_end,priority,success_criteria,estimated_minutes,recorded_at)
          SELECT ?,COALESCE(MAX(version),0)+1,?,?,?,?,?,?,? FROM plan_revisions WHERE plan_id=?`,id,...planFields(p),now,id)
      ]);
      return j({updated:true});
    }
    if(action==='revisions' && method==='GET'){
      return j({revisions:await all(db,'SELECT * FROM plan_revisions WHERE plan_id=? ORDER BY version ASC',id)});
    }
    if(action==='tasks' && method==='GET'){
      const search=(u.searchParams.get('search')||'').slice(0,160),state=u.searchParams.get('state')||'all',tag=(u.searchParams.get('tag')||'').slice(0,35),pr=u.searchParams.get('priority')||'',sort=u.searchParams.get('sort')||'due_asc';
      assert(['all','open','completed','overdue','blocked'].includes(state),'지원하지 않는 필터입니다.');
      assert(sortable[sort],'지원하지 않는 정렬입니다.');
      let conditions=[],args=[id];
      if(search){conditions.push('t.title LIKE ? ESCAPE \'\\\'');args.push('%'+search.replace(/[\\%_]/g,'\\$&')+'%');}
      if(tag){conditions.push('t.tag=?');args.push(tag);}
      if(pr){priority(pr);conditions.push('t.priority=?');args.push(pr);}
      if(state==='open')conditions.push('t.completed=0');
      if(state==='completed')conditions.push('t.completed=1');
      if(state==='overdue'){conditions.push('t.completed=0 AND t.due_date<?');args.push(KSTToday());}
      if(state==='blocked')conditions.push('EXISTS(SELECT 1 FROM executions e WHERE e.task_id=t.id AND length(trim(e.blocker))>0)');
      const tasks=await all(db,`${taskSelect}${conditions.length?' AND '+conditions.join(' AND '):''} ORDER BY ${sortable[sort]}`,...args);
      return j({tasks,sort,state,today:KSTToday()});
    }
    if(action==='tasks' && method==='POST'){
      const data=await getJson(request),p=payloadTask(data),taskId=crypto.randomUUID();
      await sql(db,'INSERT INTO tasks(id,plan_id,title,due_date,priority,tag,estimated_minutes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',taskId,id,...taskFields(p),now,now).run();
      return j({id:taskId,created:true},201);
    }
    if(action==='summary' && method==='GET'){
      const list=await all(db,taskSelect+' ORDER BY t.due_date ASC, t.id ASC',id),metrics=normalizedMetrics(list);
      const review=await one(db,'SELECT * FROM reviews WHERE plan_id=?',id);
      const children=review?await all(db,'SELECT id,title FROM plans WHERE source_review_id=? ORDER BY created_at ASC',review.id):[];
      return j({...metrics,review:review||null,nextPlans:children,today:KSTToday()});
    }
    if(action==='review' && method==='POST'){
      const data=await getJson(request),improvement=string(data.improvement,'다음 계획에 반영할 개선점',500),review=await one(db,'SELECT id FROM reviews WHERE plan_id=?',id);
      if(review){await sql(db,'UPDATE reviews SET improvement=?,updated_at=? WHERE id=?',improvement,now,review.id).run();return j({id:review.id,updated:true});}
      const reviewId=crypto.randomUUID();
      await sql(db,'INSERT INTO reviews(id,plan_id,improvement,created_at,updated_at) VALUES (?,?,?,?,?)',reviewId,id,improvement,now,now).run();
      return j({id:reviewId,created:true},201);
    }
  }
  const tMatch=path.match(/^\/api\/tasks\/([a-f0-9-]{36})(?:\/(complete|undo|executions))?$/);
  if(tMatch){
    const [_,id,action]=tMatch,task=await mustTask(db,id);
    if(!action && method==='PATCH'){
      const data=await getJson(request),p=payloadTask({...task,...data});
      await sql(db,'UPDATE tasks SET title=?,due_date=?,priority=?,tag=?,estimated_minutes=?,updated_at=? WHERE id=?',...taskFields(p),now,id).run();
      return j({updated:true});
    }
    if(!action && method==='DELETE'){
      await db.batch([
        sql(db,'UPDATE tasks SET deleted_at=?,updated_at=? WHERE id=? AND deleted_at IS NULL',now,now,id),
        sql(db,'DELETE FROM completions WHERE task_id=?',id)
      ]);
      return j({deleted:true});
    }
    if(action==='complete' && method==='POST'){
      await getJson(request);
      await db.batch([
        sql(db,'UPDATE tasks SET completed=1,completed_at=COALESCE(completed_at,?),updated_at=? WHERE id=? AND deleted_at IS NULL AND completed=0',now,now,id),
        sql(db,'INSERT OR IGNORE INTO completions(task_id,completed_at) SELECT id,completed_at FROM tasks WHERE id=? AND completed=1 AND deleted_at IS NULL',id)
      ]);
      return j({completed:true});
    }
    if(action==='undo' && method==='POST'){
      await getJson(request);
      await db.batch([
        sql(db,'UPDATE tasks SET completed=0,completed_at=NULL,updated_at=? WHERE id=? AND deleted_at IS NULL',now,id),
        sql(db,'DELETE FROM completions WHERE task_id=?',id)
      ]);
      return j({completed:false});
    }
    if(action==='executions' && method==='GET'){
      return j({executions:await all(db,'SELECT * FROM executions WHERE task_id=? ORDER BY started_at DESC,id ASC',id)});
    }
    if(action==='executions' && method==='POST'){
      const data=parsedExecution(await getJson(request)),eventId=crypto.randomUUID();
      await sql(db,'INSERT INTO executions(id,task_id,started_at,ended_at,actual_minutes,blocker,created_at) VALUES (?,?,?,?,?,?,?)',eventId,id,data.started_at,data.ended_at,data.actual_minutes,data.blocker,now).run();
      return j({id:eventId,actual_minutes:data.actual_minutes,created:true},201);
    }
  }
  const eMatch=path.match(/^\/api\/executions\/([a-f0-9-]{36})$/);
  if(eMatch && method==='DELETE'){
    await sql(db,'DELETE FROM executions WHERE id=?',eMatch[1]).run();
    return j({deleted:true});
  }
  throw new RequestError(404,'요청한 기능을 찾을 수 없습니다.');
}
export default {
  async fetch(request,env){
    const pathname=new URL(request.url).pathname;
    if(!pathname.startsWith('/api/')){
      if(!env.ASSETS)return new Response('Static assets unavailable',{status:503});
      const res=await env.ASSETS.fetch(request),headers=new Headers(res.headers);
      headers.set('x-content-type-options','nosniff');
      headers.set('referrer-policy','no-referrer');
      if((headers.get('content-type')||'').includes('text/html')){
        headers.set('content-security-policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
      }
      return new Response(res.body,{status:res.status,headers});
    }
    try{return await api(request,env);}catch(err){
      if(err instanceof RequestError)return j({error:err.message},err.status);
      // Do not return raw database, query, exception details to anonymous clients.
      return j({error:'서버 요청 처리에 실패했습니다. 관리자에게 확인하세요.'},500);
    }
  }
};
export { KSTToday, validDate, payloadPlan, payloadTask, parsedExecution, normalizedMetrics };
