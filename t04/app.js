"use strict";
(function(){
  const API="https://api.open-meteo.com/v1/forecast?latitude=35.8714&longitude=128.6014&current=temperature_2m&timezone=Asia%2FSeoul&forecast_days=1";
  const STORAGE_KEY="aleph-t04-daymark-real-v1";
  const TEST_KEY="aleph-t04-daymark-simulation-v1";
  const TZ="Asia/Seoul";
  const $=id=>document.getElementById(id);
  const initial={lastGood:null,records:[]};
  const state={lastGood:null,records:[],error:null,status:"waiting",busy:false,storageError:null};
  const errorDetails={
    timeout:{code:"timeout",title:"응답 지연 · TIMEOUT",text:"응답 제한 시간을 넘겼습니다. 네트워크 상태를 확인하고 잠시 후 다시 조회하세요."},
    auth:{code:"auth_401_403",title:"접근 거부 · HTTP 401/403",text:"외부 API의 인증 또는 접근 정책을 확인하세요. 공개 클라이언트 코드에 API 키를 넣지 마세요."},
    rate:{code:"rate_limit_429",title:"호출 제한 · HTTP 429",text:"API 호출 제한에 도달했습니다. 요청 간격을 늘리고 제한이 해제된 뒤 재시도하세요."},
    offline:{code:"offline",title:"연결 끊김 · OFFLINE",text:"인터넷 연결과 브라우저 네트워크 상태를 확인하고 연결 복구 후 재시도하세요."},
    schema:{code:"schema_changed",title:"응답 구조 변경 · SCHEMA",text:"현재 API의 온도/시간/단위 필드 형식이 달라졌습니다. 공식 API 명세와 데이터 파서를 확인하세요."},
    server:{code:"http_error",title:"HTTP 응답 오류",text:"서버 상태를 확인하고 다시 시도하세요."}
  };
  function dateKey(when){
    const parts=new Intl.DateTimeFormat("en-US",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(when);
    const get=t=>parts.find(x=>x.type===t).value;
    return get("year")+"-"+get("month")+"-"+get("day");
  }
  function formatDateTime(s){
    if(!s)return "—";
    const d=new Date(s);
    if(!Number.isFinite(d.getTime()))return "—";
    return new Intl.DateTimeFormat("ko-KR",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(d)+" KST";
  }
  function checkStoredData(data){
    if(!data||typeof data!=="object"||!Array.isArray(data.records)||data.records.length>2000)return false;
    function validRecord(r){return r && typeof r==="object" && Number.isFinite(r.value) && r.unit==="°C" && typeof r.observedAt==="string" && !Number.isNaN(Date.parse(r.observedAt)) && typeof r.fetchedAt==="string" && !Number.isNaN(Date.parse(r.fetchedAt)) && r.sourceUrl===API && (!r.kstDate||/^\d{4}-\d{2}-\d{2}$/.test(r.kstDate));}
    if(data.lastGood!==null && !validRecord(data.lastGood))return false;
    if(!data.records.every(r=>validRecord(r)&&/^\d{4}-\d{2}-\d{2}$/.test(r.kstDate)))return false;
    const keys=data.records.map(r=>r.kstDate);
    return new Set(keys).size===keys.length;
  }
  function load(){
    try{
      const saved=localStorage.getItem(STORAGE_KEY);
      if(saved){const data=JSON.parse(saved);if(!checkStoredData(data))throw Error("저장 데이터 형식 오류");state.lastGood=data.lastGood;state.records=data.records.slice().sort((a,b)=>a.kstDate.localeCompare(b.kstDate)).slice(0,2);if(state.lastGood)state.status="cached";}
    }catch(e){state.storageError="브라우저 저장값을 읽을 수 없습니다. 기존 데이터를 덮어쓰지 않고 내보내기·복구 상태를 확인하세요.";state.status="storage-error";}
    try{const t=JSON.parse(sessionStorage.getItem(TEST_KEY)||"null");if(t&&errorDetails[t.type])state.error={...errorDetails[t.type],mode:"simulation"};}catch(_){}
  }
  function persist(){
    if(state.storageError)return false;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({schema:1,lastGood:state.lastGood,records:state.records}));return true;}
    catch(e){state.storageError="기기 저장 공간 또는 브라우저 권한 문제로 데이터를 저장하지 못했습니다. 검증 JSON을 내려받으세요.";showAlert(state.storageError,false);return false;}
  }
  function saveSimulation(type){
    try{if(type)sessionStorage.setItem(TEST_KEY,JSON.stringify({type}));else sessionStorage.removeItem(TEST_KEY);}catch(_){}
  }
  function showAlert(message,success){
    const a=$("alert");a.hidden=false;a.classList.toggle("ok",!!success);a.textContent=message;
  }
  function clearAlert(){$("alert").hidden=true;}
  function jsonText(value,limit){return JSON.stringify(value,null,2).slice(0,limit||6000);}
  function validApi(json){
    if(!json || typeof json!=="object" || !json.current || !json.current_units)throw {type:"schema"};
    if(typeof json.current.temperature_2m!=="number" || !Number.isFinite(json.current.temperature_2m) || json.current_units.temperature_2m!=="°C" || !Number.isInteger(json.utc_offset_seconds) || json.utc_offset_seconds!==32400 || json.timezone!==TZ)throw {type:"schema"};
    const t=json.current.time;
    if(typeof t!=="string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(t))throw {type:"schema"};
    const observation=t.length===16?t+":00+09:00":t+"+09:00";
    if(Number.isNaN(Date.parse(observation)))throw {type:"schema"};
    return {value:json.current.temperature_2m,unit:"°C",observedAt:observation,fetchedAt:new Date().toISOString(),sourceUrl:API,timezone:TZ,raw:json};
  }
  async function refreshLive(){
    if(state.busy)return;
    clearAlert();state.busy=true;state.error=null;state.status="loading";render();
    let ctrl=new AbortController(),timeoutId=setTimeout(()=>ctrl.abort(),10000);
    try{
      const resp=await fetch(API,{method:"GET",cache:"no-store",signal:ctrl.signal,credentials:"omit"});
      if(!resp.ok){if(resp.status===401||resp.status===403)throw {type:"auth"};if(resp.status===429)throw {type:"rate"};throw {type:"server",status:resp.status};}
      let raw;
      try{raw=await resp.json();}catch(_){throw {type:"schema"};}
      const good=validApi(raw);
      if(state.storageError)throw {type:"storage",message:state.storageError};
      state.lastGood=good;
      const today=dateKey(new Date());
      if(state.records.length<2 && !state.records.some(r=>r.kstDate===today)){
        state.records.push({...good,kstDate:today});
        state.records.sort((a,b)=>a.kstDate.localeCompare(b.kstDate));
      }
      state.error=null;state.status="fresh";saveSimulation(null);
      if(persist()){showAlert(today+" KST 실제 공개 데이터 조회 성공. 일별 기록은 같은 날짜에 한 건만 유지됩니다.",true);}
    }catch(e){
      let type="offline";
      if(e&&e.name==="AbortError")type="timeout";
      else if(e&&e.type)type=e.type;
      else if(typeof navigator!=="undefined"&&navigator.onLine===false)type="offline";
      const info=errorDetails[type]||errorDetails.server;
      state.error={...info,mode:"real",detail:e&&e.status?"HTTP "+e.status:null};
      state.status="error";
      if(type==="storage")state.error={code:"storage_error",title:"저장 실패",text:state.storageError,mode:"real"};
      showAlert(state.error.title+" — 마지막 정상값을 유지합니다. "+state.error.text,false);
    }finally{
      clearTimeout(timeoutId);state.busy=false;render();
    }
  }
  function simulate(type){
    if(!errorDetails[type])return;
    state.error={...errorDetails[type],mode:"simulation"};
    state.status="error";saveSimulation(type);
    showAlert("자체 합성 테스트: "+state.error.title+" / 실제 데이터 및 일별 기록은 변경하지 않았습니다.",false);
    render();
    $("resilience").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function fmtNum(v){return Number.isFinite(v)?v.toFixed(1):"—";}
  function difference(){
    if(state.records.length<2)return null;
    const r=state.records.slice().sort((a,b)=>a.kstDate.localeCompare(b.kstDate));const a=r[r.length-2],b=r[r.length-1];
    const days=Math.round((Date.parse(b.kstDate+"T00:00:00Z")-Date.parse(a.kstDate+"T00:00:00Z"))/86400000);
    return {delta:Math.round((b.value-a.value)*10)/10,days,a,b};
  }
  function render(){
    const good=state.lastGood,err=state.error;
    $("tempValue").textContent=good?fmtNum(good.value):"—";
    $("observedAt").textContent=good?formatDateTime(good.observedAt):"—";
    $("fetchedAt").textContent=good?formatDateTime(good.fetchedAt):"—";
    $("lastGoodValue").textContent=good?fmtNum(good.value)+" °C":"—";
    $("dayCount").textContent=state.records.length+"일";
    $("dayCounter").textContent=state.records.length+" / 2 실제 날짜";
    $("refresh").disabled=state.busy;
    $("refresh").textContent=state.busy?"실제 데이터 조회 중…":"↻  실제 데이터 조회 · 기록";
    const pill=$("statusPill");pill.className="status "+(state.busy?"loading":err||state.status==="cached"?"stale":state.status==="fresh"?"fresh":"waiting");
    pill.textContent=state.busy?"LOADING":err?"STALE / ERROR":state.status==="fresh"?"FRESH / NONE":good?"CACHED / STALE":"NOT LOADED";
    $("freshValue").textContent=state.busy?"조회 중":err||state.status==="cached"?"stale":good?"fresh":"미확인";
    $("errorValue").textContent=err?err.code:"none";
    $("modeValue").textContent=state.busy?"실제 API 조회 중":err?err.mode==="simulation"?"합성 실패 시험":"실제 소스 실패":state.status==="fresh"?"실제 공개 API":good?"저장된 마지막 정상값":"대기";
    $("stateDetail").textContent=state.busy?"외부 데이터 소스의 응답을 확인하는 중입니다.":err?"최신 조회 실패. 현재 기온 대신 마지막 정상값을 유지 중입니다.":state.status==="fresh"?"정상 조회 완료. 아래 시각은 출처 기준 시각과 실제 조회 시각을 구분합니다.":good?"저장된 마지막 정상값입니다. 조회를 누르면 최신 데이터로 검증합니다.":"첫 실제 데이터 조회 전입니다.";
    $("incidentTitle").textContent=err?err.title:"장애 발생 이력 없음";
    $("incidentDetail").textContent=err?err.text+" (실제 일별 기록은 변경되지 않음)":"실제 API 실패나 자체 합성 테스트 시 오류 설명과 복구 방법을 표시합니다.";
    $("apiSource").href=API;
    $("rawPayload").textContent=good?jsonText(good.raw,4500):"아직 정상 응답이 없습니다.";
    $("normalized").textContent=good?jsonText({value:good.value,unit:good.unit,observedAt:good.observedAt,fetchedAt:good.fetchedAt,sourceUrl:good.sourceUrl,timezone:good.timezone,kstDailyKeys:state.records.map(r=>r.kstDate)}):"아직 정상 저장이 없습니다.";
    $("displayPayload").textContent=good?jsonText({displayedTemperature:$("tempValue").textContent,displayedUnit:"°C",displayedSource:"Open-Meteo",displayedSourceTime:$("observedAt").textContent,displayedFetchTime:$("fetchedAt").textContent,staleness:$("freshValue").textContent,errorCode:$("errorValue").textContent}):"아직 표시값이 없습니다.";
    const d=difference(),el=$("delta");
    if(d){el.className="delta"+(d.delta<0?" negative":"");el.textContent=(d.delta>0?"+":"")+fmtNum(d.delta)+" °C";const sub=document.createElement("span");sub.textContent=d.days===1?"전일 대비 · "+d.a.kstDate+" → "+d.b.kstDate:"최근 2개 기록 간 "+d.days+"일 차이 · 전일 비교 아님";el.appendChild(sub);$("deltaNote").textContent="계산: "+fmtNum(d.b.value)+" − "+fmtNum(d.a.value)+" = "+fmtNum(d.delta)+" °C";}else{el.className="delta";el.textContent="—";const sub=document.createElement("span");sub.textContent="2개 날짜 기록 필요";el.appendChild(sub);$("deltaNote").textContent="현재 "+state.records.length+"개의 실제 KST 날짜. 다음 날짜에 같은 브라우저로 다시 접속하세요.";}
    renderHistory();renderChart();
    $("clock").textContent=formatDateTime(new Date().toISOString());
  }
  function renderHistory(){
    const b=$("historyBody");b.replaceChildren();
    if(!state.records.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=5;td.className="empty";td.textContent="저장된 실제 날짜 기록이 없습니다.";tr.appendChild(td);b.appendChild(tr);return;}
    for(const r of state.records.slice().reverse()){
      const tr=document.createElement("tr");
      for(const text of [r.kstDate,fmtNum(r.value)+" °C",formatDateTime(r.observedAt),formatDateTime(r.fetchedAt)]){
        const td=document.createElement("td");td.textContent=text;tr.appendChild(td);
      }
      const td=document.createElement("td"),a=document.createElement("a");a.href=API;a.target="_blank";a.rel="noopener noreferrer";a.textContent="원본 API ↗";td.appendChild(a);tr.appendChild(td);b.appendChild(tr);
    }
  }
  function renderChart(){
    const node=$("chart");node.replaceChildren();const list=state.records.slice(-14);
    if(!list.length){const d=document.createElement("div");d.className="placeholder";d.textContent="첫 번째 실제 관측이 기록되면 여기에 그래프가 표시됩니다.";node.appendChild(d);return;}
    const ns="http://www.w3.org/2000/svg";const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 740 166");svg.setAttribute("preserveAspectRatio","none");
    const vals=list.map(x=>x.value),lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max(1,(hi-lo)*.25),min=lo-pad,max=hi+pad;
    const xy=list.map((r,i)=>({x:list.length===1?370:45+i*650/(list.length-1),y:135-((r.value-min)/(max-min))*108,r}));
    function add(tag,attrs,txt){const el=document.createElementNS(ns,tag);for(const k in attrs)el.setAttribute(k,attrs[k]);if(txt!==undefined)el.textContent=txt;svg.appendChild(el);return el;}
    for(let i=0;i<4;i++){const y=25+i*37;add("line",{x1:40,x2:700,y1:y,y2:y,stroke:"#36475e","stroke-width":"1","stroke-dasharray":"4 5"});}
    if(xy.length>1)add("polyline",{points:xy.map(p=>p.x+","+p.y).join(" "),fill:"none",stroke:"#6de1c2","stroke-width":"3","stroke-linejoin":"round","stroke-linecap":"round"});
    for(const p of xy){add("circle",{cx:p.x,cy:p.y,r:5,fill:"#8bb9ff",stroke:"#142138","stroke-width":2});add("text",{x:p.x,y:p.y-15,"text-anchor":"middle"},fmtNum(p.r.value)+" °C");add("text",{x:p.x,y:160,"text-anchor":"middle"},p.r.kstDate.slice(5));}
    node.appendChild(svg);
  }
  function download(name,data,type){
    const blob=new Blob([data],{type:type||"application/json;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
  }
  function csvText(){
    const head=["kst_date","value","unit","source_observed_at","retrieved_at","source_url","timezone"];
    const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
    return "\uFEFF"+[head,...state.records.map(r=>[r.kstDate,r.value,r.unit,r.observedAt,r.fetchedAt,r.sourceUrl,r.timezone])].map(row=>row.map(quote).join(",")).join("\r\n");
  }
  $("refresh").addEventListener("click",refreshLive);
  $("recover").addEventListener("click",refreshLive);
  $("downloadHistory").addEventListener("click",()=>download("T04-daymark-real-KST-records.csv",csvText(),"text/csv;charset=utf-8"));
  $("downloadEvidence").addEventListener("click",()=>download("T04-daymark-validation.json",jsonText({project:"DAYMARK ALEPH T04",generatedAt:new Date().toISOString(),timezone:TZ,sourceUrl:API,sourceType:"Open-Meteo model-based current temperature",realData:{lastGood:state.lastGood,records:state.records},status:{mode:state.error?state.error.mode:"real",freshness:state.error?"stale":state.status==="fresh"?"fresh":"cached",error_code:state.error?.code||"none"},note:"Local simulation is NOT ALEPH official fixture. Each actual KST day only has one preserved record."},1000000)));
  document.querySelectorAll("[data-failure]").forEach(b=>b.addEventListener("click",()=>simulate(b.dataset.failure)));
  async function loadPublicRecords(){
    try{
      // GitHub Actions commits made with GITHUB_TOKEN may not trigger Pages builds.
      // Read the public raw repository first so new dates show without a deploy.
      const candidates=[
        "https://raw.githubusercontent.com/hayounsy/aleph-project/main/t04/data/observations.json?v="+Date.now(),
        "./data/observations.json?v="+Date.now()
      ];
      let data=null;
      for(const candidate of candidates){
        try{
          const response=await fetch(candidate,{cache:"no-store",credentials:"omit"});
          if(!response.ok)continue;
          const parsed=await response.json();
          if(parsed?.kind==="real-public-observations"&&Array.isArray(parsed.records)){data=parsed;break;}
        }catch(_){}
      }
      if(!data)return;
      if(data.kind!=="real-public-observations"||data.sourceUrl!==API||data.timezone!==TZ||!Array.isArray(data.records))return;
      const valid=data.records.filter(r=>r&&/^\d{4}-\d{2}-\d{2}$/.test(r.kstDate||"")&&Number.isFinite(r.value)&&r.unit==="°C"&&r.sourceUrl===API&&!Number.isNaN(Date.parse(r.observedAt))&&!Number.isNaN(Date.parse(r.fetchedAt))&&r.raw&&typeof r.raw==="object");
      if(valid.length===0)return;
      const byDate=new Map(state.records.map(r=>[r.kstDate,r]));
      for(const r of valid)byDate.set(r.kstDate,r);
      state.records=Array.from(byDate.values()).sort((a,b)=>a.kstDate.localeCompare(b.kstDate)).slice(0,2);
      const latest=valid.slice().sort((a,b)=>Date.parse(b.fetchedAt)-Date.parse(a.fetchedAt))[0];
      if(!state.lastGood||Date.parse(latest.fetchedAt)>Date.parse(state.lastGood.fetchedAt))state.lastGood=latest;
      if(state.status==="waiting")state.status="cached";
      persist();
      render();
    }catch(_){/* Public snapshot is an optional fallback; the live API still works. */}
  }
  load();render();loadPublicRecords().finally(refreshLive);
})();
