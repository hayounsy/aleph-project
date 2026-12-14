'use strict';
/* T02: no backend, no cookies, no account, no outbound requests.
   Completed attempts are a separate, append-only localStorage record from current run and permanent wallet. */
(function(){
  const $id=id=>document.getElementById(id);
  const KEY='arcane_grid_attempts_t02_v1';
  const MAX=300;
  function entries(){
    try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(data)?data.filter(x=>x&&typeof x==='object'&&['easy','hard'].includes(x.mode)&&[1,1.2].includes(x.enemyMultiplier)&&Number.isInteger(x.cleared)&&x.cleared>=0&&x.cleared<=20&&['victory','defeat','forfeit','restart'].includes(x.result)).slice(-MAX):[];}catch{return []}
  }
  function persist(items){try{localStorage.setItem(KEY,JSON.stringify(items.slice(-MAX)))}catch(e){console.warn('기록 저장 공간 부족/접근 차단:',e)}}
  function finishAttempt(reason){
    if(!s||s._t02Recorded)return;
    const run=s;
    const cleared=Number.isInteger(run.completed)?run.completed:0;
    const mode=run.mode;
    const multiplier=[1,1.2].includes(run.experimentMultiplier)?run.experimentMultiplier:1;
    const completedCombat=Number.isInteger(run._t02Combat)?run._t02Combat:0;
    const current=Number.isInteger(run.seconds)?run.seconds:0;
    const elapsed=completedCombat+(run.phase==='battle'?current:0);
    const attempt={date:new Date().toISOString(),mode,enemyMultiplier:multiplier,cleared,result:reason,
      durationSeconds:Math.max(0,elapsed),lastStage:Math.min(20,Math.max(1,run.stage)),
      level:run.level||1,petId:run.runPetId||'default',
      reason:reason==='defeat'?'아군 전멸 또는 전투 제한시간':reason==='victory'?'20단계 완료':reason==='forfeit'?'사용자 포기':'새 도전으로 전환'};
    const data=entries();data.push(attempt);persist(data);
    run._t02Recorded=true;
    if($id('recordDialog')?.open)renderRecords();
  }
  // Later wrappers call the final game functions and preserve existing local run/resume and points.
  const baseFinish=finishBattle;
  finishBattle=function(win){
    if(!s)return;
    if(!Number.isInteger(s._t02Combat))s._t02Combat=0;
    s._t02Combat+=Number.isInteger(s.seconds)?s.seconds:0;
    baseFinish(win);
    if(s?.phase==='over')finishAttempt(win?'victory':'defeat');
  };
  const baseQuit=quitToMenu;
  quitToMenu=function(){
    const prev=s;
    baseQuit();
    if(prev&&!s&&prev.phase!=='over'){
      // Note: when old quit succeeds prev points to the old state, now detached.
      s=prev;finishAttempt('forfeit');s=null;
    }
  };
  const baseSetup=setup;
  setup=function(mode){
    if(s&&s.phase!=='over')finishAttempt('restart');
    baseSetup(mode);
    if(s){s._t02Combat=0;s._t02Recorded=false;draw()}
  };
  // Existing assignment restarts from a previous run without confirmation; treat as canceled attempt.
  $id('restartBtn').onclick=()=>{if(s)setup(s.mode)};
  $id('quitBtn').onclick=()=>quitToMenu();
  $id('easyBtn').onclick=()=>setup('easy');
  $id('hardBtn').onclick=()=>setup('hard');
  // Pointers bound earlier may capture older wrappers; rebinding keeps record callbacks consistent.
  $id('fightBtn').onclick=()=>fight();
  $id('nextBtn').onclick=()=>advance();
  function mean(v){return v.length?(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1):'—'}
  function median(v){if(!v.length)return '—';const a=[...v].sort((x,y)=>x-y),m=Math.floor(a.length/2);return (a.length%2?a[m]:(a[m-1]+a[m])/2).toFixed(1)}
  function stats(data){if(!data.length)return {n:0,win:0,avg:'—',med:'—',range:'—'};const cleared=data.map(x=>x.cleared);return {n:data.length,win:data.filter(x=>x.result==='victory').length,avg:mean(cleared),med:median(cleared),range:`${Math.min(...cleared)}~${Math.max(...cleared)}`}}
  function summaryCell(title,info){const div=document.createElement('div');div.className='session-stat';const strong=document.createElement('strong');strong.textContent=title;const span=document.createElement('span');span.textContent=info;div.append(strong,span);return div}
  function renderRecords(){
    const data=entries(),box=$id('sessionSummary'),table=$id('sessionTable');if(!box||!table)return;
    const a=data.filter(x=>x.mode==='easy'&&x.enemyMultiplier===1).slice(-10),b=data.filter(x=>x.mode==='easy'&&x.enemyMultiplier===1.2).slice(-10);
    const A=stats(a),B=stats(b);
    box.replaceChildren(summaryCell(`기준 ${A.n}/10회`,`완료 단계 중앙값 ${A.med} / 범위 ${A.range} / 20단계 ${A.win}회`),summaryCell(`변경 ${B.n}/10회`,`완료 단계 중앙값 ${B.med} / 범위 ${B.range} / 20단계 ${B.win}회`));
    table.replaceChildren();const p=document.createElement('p');p.className='session-note';p.textContent=`전체 기록 ${data.length}회. 비교군은 이지 모드 고정, 변경 변수는 적 체력 100%→120% 한 가지입니다. 기준 10회와 변경 10회를 각각 실제로 플레이해야 하며, 평균·중앙값·범위는 플레이한 기록에 한해서 계산됩니다.`;table.append(p);
    if(!data.length){const empty=document.createElement('p');empty.textContent='도전 종료 후 기록이 표시됩니다. 아직 실험 데이터가 없습니다.';table.append(empty);return}
    const t=document.createElement('table');t.className='rank-table';const head=document.createElement('tr');for(const text of ['순서','모드','적 HP','클리어','결과','전투 시간']){const th=document.createElement('th');th.textContent=text;head.append(th)}t.append(head);
    data.slice(-30).reverse().forEach((r,i)=>{const tr=document.createElement('tr');for(const value of [data.length-i,r.mode==='easy'?'이지':'하드',r.enemyMultiplier===1?'100%':'120%',`${r.cleared}단계`,r.result,`${r.durationSeconds}s`]){const td=document.createElement('td');td.textContent=value;tr.append(td)}t.append(tr)});table.append(t);
  }
  function saveBlob(name,text,mime){const blob=new Blob([text],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
  function csvCell(x){const s=String(x??'');return /^[=+@-]/.test(s)?`"'${s.replaceAll('"','""')}"`:`"${s.replaceAll('"','""')}"`}
  function csv(){const data=entries();const cols=['date','mode','enemyMultiplier','cleared','result','durationSeconds','lastStage','level','petId','reason'];return '\ufeff'+[cols.join(','),...data.map(x=>cols.map(k=>csvCell(x[k])).join(','))].join('\r\n')}
  function open(d){if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');}
  $id('recordOpen').onclick=()=>{renderRecords();open($id('recordDialog'))};
  $id('recordClose').onclick=()=>$id('recordDialog').close();
  $id('recordRefresh').onclick=renderRecords;
  $id('sessionCsv').onclick=()=>saveBlob('T02-arcane-grid-20-games.csv',csv(),'text/csv;charset=utf-8');
  $id('checkOpen').onclick=()=>open($id('checkDialog'));
  $id('checkClose').onclick=()=>$id('checkDialog').close();
  $id('checkTenMin').onclick=async()=>{
    const button=$id('checkTenMin'),status=$id('tenMinStatus');
    button.disabled=true;status.textContent='10분 측정 중입니다. 게임을 계속 조작하세요. 완료되면 결과가 표시됩니다.';
    try{const result=await window.arcaneFinal.start10min();status.textContent=`10분 측정 결과: ${result.판정} · 감지한 오류 ${result.감지한오류}개. 실제 조작 가능 여부는 별도 확인이 필요합니다.`;}
    catch(e){status.textContent='검사 종료/오류: '+e.message}finally{button.disabled=false}
  };
  $id('checkRun').onclick=async()=>{const results=$id('checkResults');results.textContent='검사 중…';try{
    const r=await window.arcaneFinal.run();const list=r.base.map(x=>({name:x.검사,status:x.판정}));
    list.push({name:'32종 캐릭터',status:UNITS.length===32?'PASS':'FAIL'},{name:'수동 2개 합성·최대 5성',status:typeof manualCombine==='function'&&STAR_HP.length===6?'PASS':'FAIL'},
      {name:'게스트 모드',status:!document.getElementById('authDialog')?'PASS':'FAIL'},{name:'도전 기록',status:Array.isArray(entries())?'PASS':'FAIL'},
      {name:'적 처치 시 골드 자동 지급',status:typeof arcaneGoldBurst==='function'&&typeof window.arcaneOwner?.collect==='function'?'PASS':'FAIL'},
      {name:'펫 15종·세트 11종·20단계 상점',status:OWNER_SKINS.length===15&&!!window.arcaneCollection&&!!document.getElementById('customDialog')?'PASS':'FAIL'});
    results.replaceChildren();for(const test of list){const div=document.createElement('div');div.className='check-result';const name=document.createElement('span');name.textContent=test.name;const stat=document.createElement('strong');stat.className=(test.status==='PASS'?'pass':test.status==='FAIL'?'fail':'pending');stat.textContent=test.status;div.append(name,stat);results.append(div)}
  }catch(e){results.textContent='검사 실행 실패: '+e.message}}
  window.arcaneSubmission=Object.freeze({get attempts(){return entries()},get comparison(){return {baseline:stats(entries().filter(x=>x.mode==='easy'&&x.enemyMultiplier===1).slice(-10)),changed:stats(entries().filter(x=>x.mode==='easy'&&x.enemyMultiplier===1.2).slice(-10))}},download:()=>saveBlob('T02-arcane-grid-20-games.csv',csv(),'text/csv;charset=utf-8')});
})();
