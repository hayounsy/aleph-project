"use strict";
(function(){
  const ROOT="./fixtures/aleph-t04/t04-real-information-board-public-v1/";
  const FILES={
    "normal-d1-a":"normal-d1-a.json","normal-d1-b":"normal-d1-b.json",
    "normal-d2":"normal-d2.json","timeout":"timeout.json",
    "auth-401":"auth-401.json","rate-429":"rate-429.json",
    "offline":"offline.json","schema-break":"schema-break.json",
    "recover-d2":"recover-d2.json"
  };
  const NORMAL_KEYS=["signal_id","normalized_value","unit","source_name","source_url","source_time","fetched_at","record_timezone","record_date"].sort();
  const expectedErrors=["timeout","auth","rate_limit","offline","schema_error"];
  const $=id=>document.getElementById(id);
  let state=reset(),busy=false,hashResult=null;
  function reset(){return{daily_readings:[],current_reading:null,status:null,last_comparison:{state:"insufficient",direction:null,magnitude:null,unit:null},last_delta:null,sequence:0,last_run:null};}
  function clone(v){return JSON.parse(JSON.stringify(v));}
  function kstDate(value){
    const d=new Date(value);if(!Number.isFinite(d.getTime()))throw Error("bad fetched_at");
    const parts=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);
    const at=k=>parts.find(x=>x.type===k).value;
    return at("year")+"-"+at("month")+"-"+at("day");
  }
  function validateReading(r){
    if(!r||typeof r!=="object"||Array.isArray(r))throw Error("not object");
    const keys=Object.keys(r).sort();
    if(keys.length!==NORMAL_KEYS.length||keys.some((k,i)=>k!==NORMAL_KEYS[i]))throw Error("normalized keys mismatch");
    if(typeof r.signal_id!=="string"||!/^[a-z0-9][a-z0-9._-]*$/.test(r.signal_id)||r.signal_id.length>100)throw Error("signal_id");
    if(typeof r.normalized_value!=="number"||!Number.isFinite(r.normalized_value))throw Error("normalized_value");
    for(const key of ["unit","source_name"]){if(typeof r[key]!=="string"||!r[key].trim())throw Error(key);}
    if(typeof r.source_url!=="string"||!r.source_url.startsWith("https://"))throw Error("source_url");
    const url=new URL(r.source_url);if(url.protocol!=="https:")throw Error("source_url protocol");
    if(r.source_time!==null&&(typeof r.source_time!=="string"||Number.isNaN(Date.parse(r.source_time))))throw Error("source_time");
    if(typeof r.fetched_at!=="string"||Number.isNaN(Date.parse(r.fetched_at)))throw Error("fetched_at");
    if(r.record_timezone!=="Asia/Seoul"||r.record_date!==kstDate(r.fetched_at))throw Error("KST record_date");
  }
  function computeComparison(rows,current){
    const prev=rows.filter(r=>r.signal_id===current.signal_id&&r.record_date<current.record_date).sort((a,b)=>b.record_date.localeCompare(a.record_date))[0];
    if(!prev)return{state:"insufficient",direction:null,magnitude:null,unit:null};
    if(prev.unit!==current.unit)return{state:"unit_mismatch",direction:null,magnitude:null,unit:null};
    const signed=current.normalized_value-prev.normalized_value;
    return{state:"comparable",direction:signed>0?"increase":signed<0?"decrease":"unchanged",magnitude:Math.abs(signed),unit:current.unit};
  }
  function apply(f){
    const t=f.transport||{};let code=null;
    if(t.mode==="timeout")code="timeout";
    else if(t.mode==="offline")code="offline";
    else if(t.status===401||t.status===403)code="auth";
    else if(t.status===429)code="rate_limit";
    else if(t.status>=200&&t.status<300){
      try{
        validateReading(f.payload);
        const r=f.payload;const i=state.daily_readings.findIndex(row=>row.signal_id===r.signal_id&&row.record_date===r.record_date);
        const prev=i>=0?state.daily_readings[i]:null;
        const row={record_id:prev?prev.record_id:"demo-"+r.signal_id+"-"+r.record_date,signal_id:r.signal_id,record_date:r.record_date,normalized_value:r.normalized_value,unit:r.unit,first_fetched_at:prev?prev.first_fetched_at:r.fetched_at,last_fetched_at:r.fetched_at,reading:clone(r)};
        if(i>=0)state.daily_readings[i]=row;else state.daily_readings.push(row);
        state.daily_readings.sort((a,b)=>a.record_date.localeCompare(b.record_date));
        state.current_reading=clone(r);
        state.status={freshness:"fresh",error_code:"none"};
        state.last_comparison=computeComparison(state.daily_readings,row);
        state.last_delta=state.last_comparison.magnitude;
      }catch(e){code="schema_error";}
    }else code="schema_error";
    if(code)state.status={freshness:"stale",error_code:code};
    state.sequence+=1;
    state.last_run={fixture_id:f.fixture_id,virtual_now:f.virtual_now,outcome:code?"error":"success",error_code:code||"none",retry_after_seconds:Number(t.headers?.["retry-after"]||0)||null};
    return snapshot(f);
  }
  function snapshot(f){
    return {fixture_id:f.fixture_id,freshness:state.status?.freshness||null,error_code:state.status?.error_code||null,row_count:state.daily_readings.length,stored_value:state.current_reading?.normalized_value??null,delta:state.last_delta,record_date:state.current_reading?.record_date||null,record_id:state.daily_readings.find(r=>r.record_date===state.current_reading?.record_date)?.record_id||null};
  }
  async function fileJson(name){
    const response=await fetch(ROOT+name,{cache:"no-store"});
    if(!response.ok)throw Error("official asset HTTP "+response.status+": "+name);
    return response.json();
  }
  async function loadFixtures(){
    const all=await Promise.all(Object.entries(FILES).map(async ([key,name])=>[key,await fileJson("fixtures/"+name)]));
    const dict=Object.fromEntries(all);
    for(const [key,f] of Object.entries(dict)){
      if(!f||typeof f.fixture_id!=="string"||!f.fixture_id.startsWith("T04-")||!f.expected||!f.transport)throw Error("official fixture malformed: "+key);
    }
    return dict;
  }
  function summary(){
    $("fixtureRows").textContent=String(state.daily_readings.length);
    $("fixtureStatus").textContent=state.status?state.status.freshness+" / "+state.status.error_code:"초기화";
    $("fixtureLastGood").textContent=state.current_reading?state.current_reading.normalized_value+" "+state.current_reading.unit:"—";
    $("fixtureDelta").textContent=state.last_delta===null?"—":state.last_delta+" "+(state.current_reading?.unit||"");
  }
  function clearRows(){$("fixtureBody").replaceChildren();}
  function row(label,want,got,pass){
    const tr=document.createElement("tr");tr.className=pass?"success":"failure";
    for(const s of [label,want,got,pass?"PASS":"FAIL"]){const td=document.createElement("td");td.textContent=String(s);tr.appendChild(td);}
    $("fixtureBody").appendChild(tr);return pass;
  }
  function check(f,snapshot){
    const x=f.expected;
    const good=snapshot.freshness===x.freshness&&snapshot.error_code===x.error_code&&snapshot.row_count===x.row_count&&snapshot.stored_value===x.stored_value&&snapshot.delta===x.delta&&(!x.record_date||snapshot.record_date===x.record_date);
    const text=s=>s.freshness+"/"+s.error_code+" · "+s.row_count+"행 · "+s.stored_value+" · Δ"+s.delta;
    return {good,expected:text(x),actual:text(snapshot)};
  }
  async function checksumAssets(){
    if(!globalThis.crypto?.subtle)throw Error("SHA-256 requires HTTPS secure context");
    const manifest=await fileJson("asset-manifest.json");
    if(!Array.isArray(manifest.files)||manifest.files.length<15)throw Error("Official manifest missing");
    let count=0,problems=[];
    for(const item of manifest.files){
      const response=await fetch(ROOT+item.path,{cache:"no-store"});
      if(!response.ok){problems.push(item.path+": HTTP "+response.status);continue;}
      const bytes=await response.arrayBuffer(),sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(v=>v.toString(16).padStart(2,"0")).join("");
      if(sha===item.sha256&&bytes.byteLength===item.bytes)count++;
      else problems.push(item.path+": SHA256 or byte length mismatch");
    }
    hashResult={count,total:manifest.files.length,problems};
    $("fixtureHashInfo").textContent=problems.length?"원본 해시 불일치: "+problems.join("; "):"ALEPH asset-manifest.json 기준 SHA-256 "+count+"/"+manifest.files.length+"개 일치. 원본 파일 내용을 변경하지 않았습니다.";
    return problems.length===0;
  }
  function replaySequence(fixtures,keys,label){
    state=reset();const history=[],checks=[];
    for(const key of keys){const f=fixtures[key];if(!f)throw Error("Missing scenario "+key);const snap=apply(f),c=check(f,snap);history.push({key,f,snap,c});checks.push(c.good);}
    summary();
    return {label,history,checks};
  }
  async function run(){
    if(busy)return;busy=true;$("officialRun").disabled=true;$("fixtureSummary").textContent="공식 fixture 읽는 중…";clearRows();
    try{
      const [fixtures,hashOk]=await Promise.all([loadFixtures(),checksumAssets()]);
      if(!hashOk)throw Error("원본 SHA-256 검사 실패");
      const suites=[
        {label:"동일 날짜 3회 갱신",keys:["normal-d1-a","normal-d1-b","normal-d1-b"]},
        {label:"정상 D1-A/B/D2",keys:["normal-d1-a","normal-d1-b","normal-d2"]},
        {label:"TIMEOUT",keys:["normal-d1-a","normal-d1-b","timeout"]},
        {label:"AUTH 401",keys:["normal-d1-a","normal-d1-b","auth-401"]},
        {label:"RATE 429",keys:["normal-d1-a","normal-d1-b","rate-429"]},
        {label:"OFFLINE",keys:["normal-d1-a","normal-d1-b","offline"]},
        {label:"SCHEMA",keys:["normal-d1-a","normal-d1-b","schema-break"]},
        {label:"TIMEOUT→RECOVER",keys:["normal-d1-a","normal-d1-b","timeout","recover-d2"]}
      ];
      let passed=0,total=0;
      for(const suite of suites){
        const result=replaySequence(fixtures,suite.keys,suite.label),final=result.history[result.history.length-1];
        let extra=true;
        if(suite.label==="동일 날짜 3회 갱신")extra=result.history.every(h=>h.snap.row_count===1&&h.snap.record_id===result.history[0].snap.record_id)&&final.snap.stored_value===105;
        if(suite.label==="정상 D1-A/B/D2")extra=result.history[0].snap.record_id===result.history[1].snap.record_id&&result.history[2].snap.row_count===2&&result.history[2].snap.delta===15;
        if(suite.label==="TIMEOUT→RECOVER")extra=result.history[2].snap.freshness==="stale"&&result.history[2].snap.error_code==="timeout"&&result.history[2].snap.row_count===1&&result.history[2].snap.stored_value===105&&final.snap.freshness==="fresh"&&final.snap.error_code==="none"&&final.snap.row_count===2&&final.snap.stored_value===120&&final.snap.delta===15;
        const ok=result.checks.every(Boolean)&&extra;total++;if(ok)passed++;
        row(suite.label,final.c.expected,final.c.actual,ok);
      }
      $("fixtureSummary").textContent="공식 검사 "+passed+"/"+total+"개 시나리오 "+(passed===total?"PASS":"FAIL");
      $("officialPackage").textContent="SHA-256 "+hashResult.count+"/"+hashResult.total;
      $("fixtureSummary").style.color=passed===total?"#5bdabc":"#ff8d98";
    }catch(e){
      $("fixtureSummary").textContent="공식 검증 FAIL: "+e.message;
      row("원본 로딩 / 해시 검사","정상 fixture 및 일치하는 SHA-256",String(e.message),false);
    }finally{busy=false;$("officialRun").disabled=false;summary();}
  }
  async function selected(){
    if(busy)return;busy=true;clearRows();
    try{
      const f=await loadFixtures();const which=$("replayCase").value;
      const keys=which==="normal"?["normal-d1-a","normal-d1-b","normal-d2"]:which==="recovery"?["normal-d1-a","normal-d1-b","timeout","recover-d2"]:["normal-d1-a","normal-d1-b",which];
      const result=replaySequence(f,keys,which);let count=0;
      for(const step of result.history){row(step.f.fixture_id,step.c.expected,step.c.actual,step.c.good);if(step.c.good)count++;}
      $("fixtureSummary").textContent="선택 시나리오 "+count+"/"+keys.length+"단계 "+(count===keys.length?"PASS":"FAIL");
    }catch(e){$("fixtureSummary").textContent="재생 실패: "+e.message;row("원본 재생","유효한 fixture",e.message,false);}finally{busy=false;summary();}
  }
  async function hashOnly(){
    if(busy)return;busy=true;$("fixtureHashInfo").textContent="공식 파일 SHA-256 계산 중…";
    try{const good=await checksumAssets();$("officialPackage").textContent=hashResult.count+"/"+hashResult.total+" SHA-256";$("fixtureSummary").textContent=good?"공식 원본 무결성 PASS":"공식 원본 무결성 FAIL";}
    catch(e){$("fixtureHashInfo").textContent="해시 검사 실패: "+e.message;$("fixtureSummary").textContent="원본 검증 FAIL";}
    finally{busy=false;}
  }
  $("officialRun").addEventListener("click",run);
  $("officialHash").addEventListener("click",hashOnly);
  $("officialReset").addEventListener("click",()=>{state=reset();clearRows();$("fixtureSummary").textContent="합성 상태 초기화 완료 (실제 기록은 유지)";row("RESET","0행 · last_good 없음","0행 · last_good 없음",true);summary();});
  $("replaySelected").addEventListener("click",selected);
  summary();
})();
