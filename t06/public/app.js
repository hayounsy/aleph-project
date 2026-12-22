'use strict';
/* Only browser DOM APIs, never HTML interpolation of stored data. */
const $ = id => document.getElementById(id);
const state = { plans:[], selected:null, tasks:[], allTasks:[], summary:null, today:'', editingTask:null, sourceReview:null, tab:'plan', searchTimer:null };
const priorityNames={high:'높음',medium:'보통',low:'낮음'};
const sortNames={due_asc:'마감일 오름차순 → 생성일 → ID',due_desc:'마감일 내림차순 → 생성일 → ID',priority:'우선순위 → 마감일 → ID',newest:'생성일 내림차순 → ID',oldest:'생성일 오름차순 → ID',title:'이름 → 생성일 → ID'};
function node(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text);if(cls)el.className=cls;return el;}
function clear(el){el.replaceChildren();}
function message(text,error=false){const el=$('message');el.textContent=text;el.className=error?'message error':'message';el.hidden=false;}
function clearMessage(){$('message').hidden=true;}
function setField(form,name,val){form.elements.namedItem(name).value=val??'';}
function values(form){const data=new FormData(form),out={};for(const [k,v] of data.entries())out[k]=v;return out;}
function asMinutes(n){return `${Number(n)||0}분`;}
function checkedPlan(){if(!state.selected)throw new Error('계획을 먼저 등록하거나 선택하세요.');return state.selected;}
async function request(path,{method='GET',body}={}){
  const options={method,headers:{'accept':'application/json'}};
  if(body!==undefined){options.headers['content-type']='application/json';options.headers['x-pds-client']='t06';options.body=JSON.stringify(body);}
  else if(method!=='GET'){options.headers['content-type']='application/json';options.headers['x-pds-client']='t06';options.body='{}';}
  const res=await fetch(path,options);
  const payload=await res.json().catch(()=>({error:'JSON 응답을 읽지 못했습니다.'}));
  if(!res.ok)throw new Error(payload.error||`HTTP ${res.status}`);
  return payload;
}
async function act(f){try{clearMessage();await f();}catch(e){message(e.message||String(e),true);}}
function showTab(tab){state.tab=tab;for(const el of document.querySelectorAll('.tabs button')){const active=el.dataset.tab===tab;el.classList.toggle('active',active);el.setAttribute('aria-selected',String(active));}for(const s of ['plan','tasks','do','see'])$('tab-'+s).hidden=tab!==s;}
function formPlan(newPlan){const form=$('planForm');form.reset();state.sourceReview=null;if(newPlan){state.selected=null;const now=state.today||new Date().toISOString().slice(0,10);setField(form,'period_start',now);setField(form,'period_end',now);$('savePlan').textContent='새 계획 등록';$('heroTitle').textContent='새 계획 작성';$('heroSubtitle').textContent='기간과 성공 기준을 입력한 뒤 서버에 저장합니다.';$('progress').textContent='—';$('revisions').replaceChildren(node('p','새 계획을 저장하면 최초 버전이 보존됩니다.','muted'));}else{const p=state.selected;if(!p)return;for(const field of ['title','period_start','period_end','priority','success_criteria','estimated_minutes'])setField(form,field,p[field]);$('savePlan').textContent='계획 수정·이력 저장';$('heroTitle').textContent=p.title;$('heroSubtitle').textContent=`${p.period_start} ~ ${p.period_end} · 성공 기준: ${p.success_criteria}`;}}
function renderPlans(){const root=$('planList');clear(root);if(!state.plans.length){root.appendChild(node('p','등록한 계획이 없습니다. 실제 계획부터 입력하세요.','muted'));return;}for(const p of state.plans){const b=node('button');b.className='plan-item';b.type='button';b.setAttribute('aria-current',String(state.selected?.id===p.id));b.append(node('strong',p.title),node('small',`${p.period_start} ~ ${p.period_end}`),node('small',`${p.task_count}개 할 일 · 우선순위 ${priorityNames[p.priority]}`));b.addEventListener('click',()=>act(()=>choosePlan(p.id)));root.append(b);}}
async function loadPlans(selectId=state.selected?.id){const r=await request('/api/plans');state.plans=r.plans;state.today=r.today;if(selectId){const existing=state.plans.find(p=>p.id===selectId);if(existing)await choosePlan(selectId);else formPlan(true);}else formPlan(true);renderPlans();}
async function choosePlan(id){const p=state.plans.find(row=>row.id===id);if(!p)throw new Error('계획을 찾을 수 없습니다.');state.selected=p;formPlan(false);renderPlans();await Promise.all([loadRevisions(),loadTasks(),loadAllTasks(),loadSummary()]);}
async function loadRevisions(){const r=await request(`/api/plans/${checkedPlan().id}/revisions`),root=$('revisions');clear(root);for(const v of r.revisions){const d=node('div',undefined,'record');d.append(node('strong',`버전 ${v.version} · ${v.title}`),node('p',`기간 ${v.period_start} ~ ${v.period_end} · ${priorityNames[v.priority]} · 예상 ${asMinutes(v.estimated_minutes)}`),node('p',`성공 기준: ${v.success_criteria}`),node('small',`저장 시각 ${formatTime(v.recorded_at)}`));root.append(d);}}
function searchQuery(){const q=new URLSearchParams({search:$('search').value.trim(),state:$('state').value,tag:$('tagFilter').value.trim(),priority:$('priorityFilter').value,sort:$('sort').value});return q.toString();}
async function loadTasks(){if(!state.selected)return;const r=await request(`/api/plans/${state.selected.id}/tasks?${searchQuery()}`);state.tasks=r.tasks;renderTasks();$('sortExplanation').textContent=sortNames[r.sort];}
async function loadAllTasks(){if(!state.selected)return;const r=await request(`/api/plans/${state.selected.id}/tasks?sort=due_asc`);state.allTasks=r.tasks;const select=$('doTask'),before=select.value;clear(select);select.appendChild(new Option('할 일을 선택하세요',''));for(const task of state.allTasks)select.appendChild(new Option(task.title,task.id));if(state.allTasks.some(t=>t.id===before))select.value=before;else if(state.allTasks.length)select.value=state.allTasks[0].id;await loadExecutions();}
function renderTasks(){const root=$('taskList');clear(root);if(!state.tasks.length){root.append(node('p','조건에 맞는 할 일이 없습니다.','muted'));return;}for(const t of state.tasks){const card=node('article',undefined,`task-card${t.completed?' completed':''}`);card.id=`task-${t.id}`;const left=node('div');left.append(node('h4',t.title),node('p',`마감 ${t.due_date} · ${priorityNames[t.priority]} · ${t.tag||'태그 없음'}`),node('p',`예상 ${asMinutes(t.estimated_minutes)} / 실제 ${asMinutes(t.actual_minutes)}${t.blocked?' · 막힘 기록 있음':''}`));const right=node('div',undefined,'task-actions');const actions=[{label:t.completed?'완료 취소':'완료',fn:()=>act(async()=>{await request(`/api/tasks/${t.id}/${t.completed?'undo':'complete'}`,{method:'POST'});await refreshSelected();message(t.completed?'진행 중으로 되돌렸습니다.':'완료 처리했습니다. 동일 요청을 다시 보내도 중복 완료되지 않습니다.');})},{label:'수정',fn:()=>{state.editingTask=t.id;const f=$('taskForm');for(const k of ['id','title','due_date','priority','tag','estimated_minutes'])setField(f,k,t[k]);$('saveTask').textContent='수정 저장';f.scrollIntoView({behavior:'smooth'});}},{label:'실행',fn:()=>{showTab('do');$('doTask').value=t.id;act(loadExecutions);}},{label:'삭제',isDanger:true,fn:()=>{if(confirm('할 일을 삭제 처리할까요? 회고 집계에서 제외됩니다.'))act(async()=>{await request(`/api/tasks/${t.id}`,{method:'DELETE'});await refreshSelected();message('삭제 처리했습니다.');});}}];for(const a of actions){const b=node('button',a.label,a.isDanger?'red':'');b.type='button';b.addEventListener('click',a.fn);right.append(b);}card.append(left,right);root.append(card);}}
async function refreshSelected(){if(!state.selected)return;const id=state.selected.id;const p=await request('/api/plans');state.plans=p.plans;state.selected=state.plans.find(p=>p.id===id);renderPlans();await Promise.all([loadTasks(),loadAllTasks(),loadSummary()]);}
function resetTaskForm(){$('taskForm').reset();state.editingTask=null;setField($('taskForm'),'id','');setField($('taskForm'),'due_date',state.today);$('saveTask').textContent='할 일 저장';}
function formatTime(s){if(!s)return '없음';const d=new Date(s);return Number.isNaN(d.getTime())?'잘못된 시각':new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(d);}
function kstDatetimeNow(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).replace(' ','T');}
function isoFromKstLocal(s){const d=new Date(`${s}:00+09:00`);if(Number.isNaN(d.getTime()))throw new Error('올바른 KST 시작·종료 시각을 입력하세요.');return d.toISOString();}
async function loadExecutions(){const root=$('executionList');clear(root);const id=$('doTask').value;if(!id){root.append(node('p','기록할 할 일을 선택하세요.','muted'));return;}const res=await request(`/api/tasks/${id}/executions`);if(!res.executions.length){root.append(node('p','실제 실행 기록이 없습니다. 확인되지 않은 실행은 기록하지 마세요.','muted'));return;}for(const e of res.executions){const c=node('div',undefined,'record');c.append(node('strong',`${formatTime(e.started_at)} → ${formatTime(e.ended_at)}`),node('p',`실제 소요 시간: ${asMinutes(e.actual_minutes)}`),node('p',`막힘 사유: ${e.blocker||'없음'}`));const b=node('button','잘못된 실행 기록 삭제','button button-ghost button-small');b.type='button';b.addEventListener('click',()=>act(async()=>{if(!confirm('실제 실행 기록을 삭제하시겠습니까?'))return;await request(`/api/executions/${e.id}`,{method:'DELETE'});await loadExecutions();await loadSummary();message('실행 기록을 삭제했습니다.');}));c.append(b);root.append(c);}}
async function loadSummary(){if(!state.selected)return;const r=await request(`/api/plans/${state.selected.id}/summary`);state.summary=r;const m=r.summary;for(const [id,value] of [['mAll',m.planned],['mCompleted',m.completed],['mOverdue',m.overdue],['mBlocked',m.blocked],['mEstimated',m.estimated_minutes],['mActual',m.actual_minutes]])$(id).textContent=value;$('progress').textContent=m.planned?`${Math.round(m.completed/m.planned*100)}%`:'0%';$('todayBasis').textContent=`집계 기준: ${r.today} KST · 삭제되지 않은 현재 할 일 · 완료와 지연은 중복 계산하지 않음`;$('delta').textContent=`예상 대비 실제 차이: ${m.delta_minutes>0?'+':''}${asMinutes(m.delta_minutes)}`;setField($('reviewForm'),'improvement',r.review?.improvement||'');renderNextPlans(r.nextPlans);renderBasis('all');}
function renderNextPlans(plans){const root=$('nextPlanLinks');clear(root);if(!plans.length){root.append(node('p','이 회고에서 파생된 다음 계획이 아직 없습니다.','muted'));return;}root.append(node('strong','회고에서 이어진 계획'));for(const p of plans){const b=node('button',p.title,'button button-ghost button-small');b.type='button';b.addEventListener('click',()=>act(async()=>{await choosePlan(p.id);showTab('plan');}));root.append(b);}}
function renderBasis(which){if(!state.summary)return;const names={all:'계획한 할 일',completed:'현재 완료',overdue:'현재 지연',blocked:'막힘이 기록된 할 일',estimated:'예상 시간 합계',actual:'실제 시간 합계'};const rows=state.summary.basis[which]||[];const root=$('basis');clear(root);$('basisTitle').textContent=`${names[which]} · 근거 ${rows.length}건`;if(!rows.length){root.append(node('p','해당하는 근거 기록이 없습니다.','muted'));return;}for(const t of rows){const d=node('div',undefined,'record');d.append(node('strong',t.title),node('p',`마감 ${t.due_date} · ${t.completed?'완료':'진행 중'} · 예상 ${asMinutes(t.estimated_minutes)} · 실제 ${asMinutes(t.actual_minutes)}`));const b=node('button','원본 할 일로 이동','button button-ghost button-small');b.type='button';b.addEventListener('click',()=>act(async()=>{$('search').value='';$('state').value='all';$('tagFilter').value='';$('priorityFilter').value='';await loadTasks();showTab('tasks');const target=$(`task-${t.id}`);if(target){target.classList.add('highlight');target.scrollIntoView({behavior:'smooth',block:'center'});}}));d.append(b);root.append(d);}}
async function main(){
  const ok=await request('/api/health');$('dbStatus').textContent=`서버 DB 연결 · 계획 ${ok.plans}개`;$('dbStatus').className='status good';
  for(const btn of document.querySelectorAll('.tabs button'))btn.addEventListener('click',()=>showTab(btn.dataset.tab));
  $('newPlan').addEventListener('click',()=>{formPlan(true);renderPlans();showTab('plan');});
  $('resetPlan').addEventListener('click',()=>{formPlan(true);renderPlans();});
  $('planForm').addEventListener('submit',e=>{e.preventDefault();act(async()=>{
    const form=$('planForm'),p=values(form);p.estimated_minutes=Number(p.estimated_minutes);if(state.sourceReview)p.source_review_id=state.sourceReview;
    const wasEditing=!!state.selected;
    const r=await request(wasEditing?`/api/plans/${state.selected.id}`:'/api/plans',{method:wasEditing?'PATCH':'POST',body:p});
    const selectedId=wasEditing?state.selected.id:r.id;state.sourceReview=null;await loadPlans(selectedId);message(wasEditing?'계획을 수정하고 이전 버전을 보존했습니다.':'서버 DB에 새 계획을 등록했습니다.');
  });});
  $('taskForm').addEventListener('submit',e=>{e.preventDefault();act(async()=>{
    checkedPlan();const p=values($('taskForm'));p.estimated_minutes=Number(p.estimated_minutes);delete p.id;
    await request(state.editingTask?`/api/tasks/${state.editingTask}`:`/api/plans/${state.selected.id}/tasks`,{method:state.editingTask?'PATCH':'POST',body:p});
    resetTaskForm();await refreshSelected();message('할 일을 서버 DB에 저장했습니다.');
  });});
  $('resetTask').addEventListener('click',resetTaskForm);
  for(const id of ['search','state','tagFilter','priorityFilter','sort'])$(id).addEventListener(id==='search'||id==='tagFilter'?'input':'change',()=>{clearTimeout(state.searchTimer);state.searchTimer=setTimeout(()=>act(loadTasks),200);});
  $('doTask').addEventListener('change',()=>act(loadExecutions));
  $('doForm').addEventListener('submit',e=>{e.preventDefault();act(async()=>{
    const p=values($('doForm'));if(!p.task_id)throw new Error('할 일을 선택하세요.');
    const data={started_at:isoFromKstLocal(p.started_at),ended_at:isoFromKstLocal(p.ended_at),blocker:p.blocker};
    const r=await request(`/api/tasks/${p.task_id}/executions`,{method:'POST',body:data});await loadExecutions();await loadSummary();message(`실제 실행 시간 ${asMinutes(r.actual_minutes)}을 별도 기록으로 저장했습니다.`);
  });});
  for(const btn of $('metrics').querySelectorAll('button'))btn.addEventListener('click',()=>renderBasis(btn.dataset.metric));
  $('reviewForm').addEventListener('submit',e=>{e.preventDefault();act(async()=>{checkedPlan();await request(`/api/plans/${state.selected.id}/review`,{method:'POST',body:{improvement:values($('reviewForm')).improvement}});await loadSummary();message('회고 개선점을 서버에 저장했습니다.');});});
  $('nextFromReview').addEventListener('click',()=>act(async()=>{
    checkedPlan();const review=state.summary?.review;if(!review)throw new Error('먼저 이번 회고의 개선점을 저장하세요.');
    const old=state.selected;formPlan(true);state.sourceReview=review.id;
    setField($('planForm'),'title',`다음 계획 · ${old.title}`.slice(0,120));
    const start=old.period_end>=state.today?old.period_end:state.today;
    const t=new Date(`${start}T00:00:00Z`);t.setUTCDate(t.getUTCDate()+7);
    setField($('planForm'),'period_start',start);setField($('planForm'),'period_end',t.toISOString().slice(0,10));
    setField($('planForm'),'priority',old.priority);setField($('planForm'),'estimated_minutes',old.estimated_minutes);
    setField($('planForm'),'success_criteria',`이전 회고 개선점 반영: ${review.improvement}`.slice(0,500));
    showTab('plan');message('이전 회고와 연결된 새 계획 초안을 작성했습니다. 내용을 확인한 뒤 저장하세요.');
  }));
  const kst=kstDatetimeNow();setField($('doForm'),'started_at',kst);setField($('doForm'),'ended_at',kst);resetTaskForm();
  await loadPlans();
}
main().catch(e=>{$('dbStatus').textContent='DB 연결 오류';$('dbStatus').className='status bad';message(`서버 DB 또는 API 설정 확인 필요: ${e.message}`,true);});
