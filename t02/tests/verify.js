// T02 verification utility. Readable results: PASS / FAIL / REVIEW / PENDING.
// No real game rewards, purchases, or progress are committed by this harness.
(() => {
  'use strict';
  const results=[];
  const log=(name,status,detail)=>results.push({검사:name,판정:status,세부내용:detail});
  const show=()=>{console.table(results);return results;};
  const elapsed=(t)=>Math.round((performance.now()-t)*10)/10;
  const snapLocal=()=>{
    const o={};
    for(const k of Object.values(STORAGE))o[k]=readStore(k);
    return o;
  };
  const restoreLocal=o=>{
    for(const [k,v] of Object.entries(o))v===null?removeStore(k):writeStore(k,v);
  };
  async function viewport(width,height){
    // Inspect only the *actual* viewport. Cloning hundreds of live game images
    // into an off-screen iframe can hang on restricted file:// environments.
    // Do not mark a viewport PASS when the browser is a different size.
    if(window.innerWidth!==width || window.innerHeight!==height){
      return {status:'REVIEW',detail:`현재 브라우저 ${innerWidth}×${innerHeight}; ${width}×${height}는 실제 창 크기로 확인 필요`};
    }
    const vw=innerWidth,vh=innerHeight,doc=document.documentElement;
    const overflowX=doc.scrollWidth>vw,overflowY=doc.scrollHeight>vh;
    const clipped=[];
    for(const id of ['setup','game','board','shop','fightBtn','quitBtn']){
      const e=document.getElementById(id);if(!e)continue;
      const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')continue;
      const r=e.getBoundingClientRect();if(r.width>0 && (r.left<-1||r.right>vw+1||r.top<-1||r.bottom>vh+1))clipped.push(id);
    }
    return {status:overflowX||overflowY||clipped.length?'FAIL':'PASS',detail:`실제 ${vw}×${vh}: 가로 넘침 ${overflowX}; 세로 넘침 ${overflowY}; 핵심 UI 범위 밖 ${clipped.join(', ')||'없음'}`};
  }
  function simulate10Clicks(){
    // This uses the actual shop button click handlers and buy() logic.
    // Temporarily set an isolated test state, then restore gameplay and saves.
    const saved={state:s,offers:offer,selected:chosen,drag:dragged,store:snapLocal(),setupHidden:$('setup').classList.contains('hidden'),gameHidden:$('game').classList.contains('hidden'),message:$('log').textContent,menu:$('menuNote').textContent};
    try{
      s={mode:'easy',stage:1,completed:0,gold:1000,hp:10,level:1,xp:0,phase:'prep',seconds:0,battleTick:0,paused:false,seed:123456,bench:[],allies:[],enemies:[]};
      offer=Array(5).fill(UNITS[0]);chosen=null;dragged=null;
      $('setup').classList.add('hidden');$('game').classList.remove('hidden');
      const t=performance.now();let ok=true;
      for(let i=0;i<10;i++){
        offer=Array(5).fill(UNITS[0]);draw();
        const before=s.gold,copies=[...s.bench,...s.allies].reduce((n,u)=>n+(u.id===UNITS[0].id?2**(starOf(u)-1):0),0);
        const el=$('shop').querySelector('button');
        if(!el||el.disabled){ok=false;break;}
        el.click();
        const afterCopies=[...s.bench,...s.allies].reduce((n,u)=>n+(u.id===UNITS[0].id?2**(starOf(u)-1):0),0);if(s.gold!==before-UNITS[0].cost||afterCopies!==copies+1){ok=false;break;}
      }
      const ms=elapsed(t);
      return {status:ok&&ms<1000?'PASS':ms>=1000?'REVIEW':'FAIL',detail:`10번 실제 상점 버튼 클릭: ${ms}ms / 벤치 ${s.bench.length}명 / 골드 ${s.gold}G. 단일 구매 입력의 정확한 1회 반영 검사 (다른 조작 유형은 별도 검증)`};
    }catch(e){return {status:'FAIL',detail:e.message};}
    finally{
      s=saved.state;offer=saved.offers;chosen=saved.selected;dragged=saved.drag;
      restoreLocal(saved.store);
      $('setup').classList.toggle('hidden',saved.setupHidden);$('game').classList.toggle('hidden',saved.gameHidden);
      if(s){draw();$('log').textContent=saved.message;} else {$('log').textContent=saved.message;}
      $('menuNote').textContent=saved.menu;
      restoreLocal(saved.store);
    }
  }
  function verifyPause(){
    if(!s||s.phase!=='battle')return {status:'PENDING',detail:'자동 전투 중 실행해야 실제 상태를 검사할 수 있음'};
    const original=s.paused;
    const before=JSON.stringify({time:s.seconds,hp:s.allies.map(x=>x.hp),enemy:s.enemies.map(x=>x.hp),mana:s.allies.map(x=>x.mana)});
    try{
      s.paused=true;
      attackTick();
      const after=JSON.stringify({time:s.seconds,hp:s.allies.map(x=>x.hp),enemy:s.enemies.map(x=>x.hp),mana:s.allies.map(x=>x.mana)});
      return {status:before===after?'PASS':'FAIL',detail:'일시정지 중 전투 엔진 1회 호출 시 HP·MP·시간 변화 여부 검사'};
    }finally{s.paused=original;draw()}
  }
  function verifyFocus(){
    if(!s||s.phase!=='battle')return {status:'PENDING',detail:'자동 전투 중 실행해야 검증 가능'};
    const original=s.paused;
    try{
      s.paused=false;
      window.dispatchEvent(new Event('blur'));
      const stopped=s.paused;
      // Restore actual game setting; testing a synthetic blur is not a real tab switch.
      return {status:stopped?'PASS':'FAIL',detail:'blur 이벤트 자동 일시정지 처리 검사 (실제 탭 복귀 후 수동 재개는 추가 확인)'};
    }finally{s.paused=original;draw()}
  }
  function verifyMerges(){
    try{
      const base=UNITS[0];
      const make=(n,star=1,pos)=>{const u={...base,uid:`test-${n}`,hp:base.hp,max:base.hp,atk:base.atk,mana:0,shield:0,star};if(pos!==undefined)u.pos=pos;return u};
      const board=make('board',1,19),bench=make('bench1');
      const demo={phase:'prep',allies:[board],bench:[bench]};
      const noAuto=demo.allies.length===1&&demo.bench.length===1&&availableMerges(demo).length===1;
      const single=combineDuplicates(demo,base.id,1);
      const manualOnly=single.length===1&&demo.allies.length===1&&demo.bench.length===0&&demo.allies[0]===board&&board.star===2&&board.pos===19;
      const chain={phase:'prep',allies:[],bench:Array.from({length:16},(_,i)=>make(`chain-${i}`))};
      const once=combineDuplicates(chain,base.id,1);
      const noChain=once.length===1&&chain.bench.length===15;
      // Each click may merge only one pair; 16 identical 1-stars can eventually yield one 5-star.
      let clicks=1;
      while(clicks<15){const option=availableMerges(chain)[0];if(!option)break;const done=combineDuplicates(chain,option.id,option.star);if(done.length!==1)break;clicks++}
      const ok5=clicks===15&&chain.bench.length===1&&chain.bench[0].star===5;
      const during={phase:'battle',allies:[],bench:[make('x'),make('y')]};
      const blocked=combineDuplicates(during,base.id,1);
      return {status:noAuto&&manualOnly&&noChain&&ok5&&blocked.length===0&&during.bench.length===2?'PASS':'FAIL',detail:`수동 합성: ${manualOnly}; 한 번에 한 쌍: ${noChain}; 5성까지 직접 합성 ${clicks}회: ${ok5}; 전투 중 합성 금지: ${blocked.length===0}`};
    }catch(e){return {status:'FAIL',detail:`수동 합성 검증 오류: ${e.message}`}}
  }
  function verifyStorage(){
    const original=readStore(STORAGE.run);
    try{
      return {status:validSavedRun('{invalid-json')===null&&validSavedRun(null)===null?'PASS':'FAIL',detail:'빈 값·손상 JSON 판별 로직 검사. 실제 새로고침 복구는 기존 실측 기록 사용'};
    }finally{if(original===null)removeStore(STORAGE.run);else writeStore(STORAGE.run,original)}
  }
  async function run(){
    results.length=0;
    const stateAtStart=s?.phase;
    log('기본 UI', ['setup','game','board','shop','fightBtn','pauseBtn','quitBtn','reduceBtn'].every(id=>!!$(id))?'PASS':'FAIL','필수 UI 요소 존재 확인');
    for(const [w,h] of [[1366,768],[1920,1080]]){
      try{const v=await viewport(w,h);log(`${w}×${h} 현재 창 실제 레이아웃`,v.status,v.detail)}catch(e){log(`${w}×${h} 현재 창 실제 레이아웃`,'REVIEW',e.message)}
    }
    const ten=simulate10Clicks();log('1초 이내 동일 상점 구매 입력 10회',ten.status,ten.detail);
    const pause=verifyPause();log('일시정지 전투 상태',pause.status,pause.detail);
    const focus=verifyFocus();log('포커스 이탈 자동 일시정지',focus.status,focus.detail);
    const storage=verifyStorage();log('저장값 기본 검증',storage.status,storage.detail);
    const oddsOK=Object.values(SHOP_ODDS).every(row=>row.length===5&&row.every(x=>Number.isInteger(x)&&x>=0)&&row.reduce((a,b)=>a+b,0)===100);
    const poolsOK=Object.values(SHOP_ODDS).every(row=>row.every((p,c)=>!p||UNITS.some(u=>u.cost===c+1)));
    log('챔피언 32종·레벨별 상점 확률',UNITS.length===32&&oddsOK&&poolsOK?'PASS':'FAIL',`챔피언 ${UNITS.length}종; 코스트별 등장 확률 합계 100%; 각 코스트 후보 존재 여부 확인. 실제 난수 분포는 별도 통계 검증 필요`);
    const mergeTest=verifyMerges();log('동일 챔피언 2개 수동 합성 2~5성',mergeTest.status,mergeTest.detail);
    log('클리어 +2XP 처리',typeof awardStageXP==='function'&&previousFinish.toString().includes('awardStageXP(2)')?'PASS':'FAIL','클리어 처리에 경험치 +2 호출 여부 정적 검사 (실제 단계 클리어 검증은 별도)');
    log('창 크기 변경 뒤 실제 조작','REVIEW','실제 리사이즈 이후 조작 연속성은 별도 확인 필요');
    log('효과 줄이기','PENDING','실제 움직임/전투 효과를 확인한 뒤 검사');
    log('10분 연속 조작·콘솔 오류','PENDING','arcaneVerify.start10min()으로 별도 10분 검사 시작 가능');
    console.info('ARCANE GRID: 기존 게임 상태와 저장값은 보존했습니다. PASS는 해당 자동 검사 범위만 의미합니다.');
    return show();
  }
  let monitor=null;
  function start10min(){
    if(monitor){console.info('이미 검사 중입니다.');return monitor.promise;}
    let errors=[],ended=false;
    const prior=window.onerror,priorRejection=window.onunhandledrejection;
    const onError=e=>errors.push(String(e.message||e.error||'unknown'));
    const onReject=e=>errors.push('unhandledrejection: '+String(e.reason));
    window.addEventListener('error',onError);
    window.addEventListener('unhandledrejection',onReject);
    const started=performance.now(),checks=[];
    console.info('ARCANE GRID 10분 안정성 검사 시작. 게임을 계속 조작하세요. 탭을 닫거나 새로고침하면 이 검사는 종료됩니다.');
    let timer;
    const promise=new Promise(resolve=>{
      timer=setInterval(()=>{
        const time=performance.now()-started;
        checks.push({elapsed:time,ready:!!$('board')&&!!$('shop'),phase:s?.phase||'main'});
        if(time>=600000){
          clearInterval(timer);window.removeEventListener('error',onError);window.removeEventListener('unhandledrejection',onReject);
          monitor=null;
          const result={경과시간:`${Math.round(time/1000)}초`,감지한오류:errors.length,화면요소유지:checks.every(x=>x.ready),판정:errors.length===0&&checks.every(x=>x.ready)?'1차 PASS':'FAIL 또는 확인 필요',안내:'브라우저의 기존 Console에 이미 있던 오류와 실제 조작 가능 여부는 직접 확인해야 합니다.'};
          console.table([result]);resolve(result);
        }
      },1000)
    });
    monitor={promise};return promise;
  }
  Object.defineProperty(window,'arcaneVerify',{value:Object.freeze({run,start10min}),configurable:false});
  console.info('ARCANE GRID 검증 준비 완료: arcaneVerify.run()');
})();
