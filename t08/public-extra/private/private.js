// Browser code: no passwords, no private payload in static files.
const $ = id => document.getElementById(id);
let lastLoginProof = null;
let evidenceLines = [];
function record(line) {
  evidenceLines.push(`${new Date().toISOString()} ${line}`);
  $('evidence').textContent=evidenceLines.slice(-50).join('\n');
}
const invite = new URLSearchParams(location.hash.slice(1)).get('invite') || '';
if (invite) history.replaceState(null, '', location.pathname + location.search);
const b64url = buffer => {
  const bytes = new Uint8Array(buffer); let chars = '';
  for (const b of bytes) chars += String.fromCharCode(b);
  return btoa(chars).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
};
const decode = value => {
  const raw = atob(value.replace(/-/g,'+').replace(/_/g,'/') + '='.repeat((4-value.length%4)%4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};
async function api(path, method='GET', payload) {
  const response = await fetch(path, { method, credentials:'same-origin',
    headers: payload === undefined ? {} : { 'Content-Type': 'application/json' },
    body: payload === undefined ? undefined : JSON.stringify(payload), cache:'no-store' });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(`${response.status} ${data.code}: ${data.message}`), {status:response.status, data});
  return data;
}
function notice(message, isError=false) { $('notice').textContent = message; $('notice').classList.toggle('error', isError); }
function awaitUser(working) { for (const id of ['login','register','logout','refresh']) $(id).disabled = working; }
function displayLocked() {
  $('notes').replaceChildren(); $('keys').replaceChildren(); // purge previously rendered private data on logout
  $('locked').hidden = false; $('unlocked').hidden = true;
  $('keys').hidden = true; $('keys-locked').hidden = false; $('state-badge').textContent = '잠김';
  $('data-status').textContent = '서버 접근 제한'; $('login').hidden = false; $('logout').hidden = true;
  $('account').textContent = '로그인하지 않았습니다.';
}
function createdCredential(publicKey) {
  return { ...publicKey, challenge: decode(publicKey.challenge),
    user: {...publicKey.user, id: decode(publicKey.user.id) },
    excludeCredentials: (publicKey.excludeCredentials || []).map(c=>({...c,id:decode(c.id)})) };
}
function assertedCredential(publicKey) {
  return { ...publicKey, challenge: decode(publicKey.challenge),
    allowCredentials: (publicKey.allowCredentials || []).map(c=>({...c,id:decode(c.id)})) };
}
function registrationJSON(credential) {
  return { id: b64url(credential.rawId), rawId: b64url(credential.rawId), type:credential.type,
    authenticatorAttachment: credential.authenticatorAttachment || undefined,
    response: { clientDataJSON:b64url(credential.response.clientDataJSON),
      attestationObject:b64url(credential.response.attestationObject),
      transports:credential.response.getTransports?.() || [] },
    clientExtensionResults:credential.getClientExtensionResults() };
}
function authenticationJSON(credential) {
  return { id:b64url(credential.rawId), rawId:b64url(credential.rawId), type:credential.type,
    authenticatorAttachment: credential.authenticatorAttachment || undefined,
    response: { clientDataJSON:b64url(credential.response.clientDataJSON),
      authenticatorData:b64url(credential.response.authenticatorData),
      signature:b64url(credential.response.signature),
      userHandle:credential.response.userHandle ? b64url(credential.response.userHandle) : undefined },
    clientExtensionResults:credential.getClientExtensionResults() };
}
async function login() {
  if (!window.PublicKeyCredential || !navigator.credentials?.get) throw new Error('이 브라우저는 패스키를 지원하지 않습니다.');
  const { flowId, options } = await api('/api/login/options','POST',{});
  let selected;
  try { selected = await navigator.credentials.get({ publicKey:assertedCredential(options) }); }
  catch(error) { if (error.name==='NotAllowedError') { notice('로그인 창을 취소했습니다. 저장하거나 변경한 자료는 없습니다.'); return; } throw error; }
  const proof = authenticationJSON(selected);
  const result = await api('/api/login/verify','POST', {flowId, response:proof});
  lastLoginProof = {flowId, response:proof}; // Memory only; never stored or displayed.
  record(`LOGIN 200 verified=true account=${result.account} (credential assertion REDACTED)`);
  notice(`서버 공개키 서명 검증 완료. ${result.account} 계정으로 로그인했습니다.`);
  await refreshAll();
}
async function register() {
  if (!window.PublicKeyCredential || !navigator.credentials?.create) throw new Error('이 브라우저는 패스키를 지원하지 않습니다.');
  const name = $('key-name').value.trim(), storageLabel = $('storage').value;
  if (!name) throw new Error('패스키 이름을 입력해야 합니다.');
  const { flowId, options } = await api('/api/register/options','POST', invite ? {invite} : {});
  let made;
  try { made = await navigator.credentials.create({ publicKey:createdCredential(options) }); }
  catch(error) {
    try{await api('/api/register/cancel','POST',{flowId,invite:invite||undefined});record('REGISTER CANCEL 200; unused challenge removed; no credential saved');}
    catch(cancelError){record(`REGISTER CANCEL ${cancelError.status||'ERR'}; pending challenge expires in 120 seconds`);}
    if (error.name==='NotAllowedError' || error.name==='AbortError') {
      notice('등록을 취소했습니다. 등록 질문을 지웠고 공개키는 서버에 저장하지 않았습니다.');return;
    }
    throw error;
  }
  const result = await api('/api/register/verify','POST', { flowId, invite:invite || undefined, name, storageLabel, response:registrationJSON(made) });
  record(`REGISTER 200 account=${result.account}, publicKey=${result.publicKeyPreview} (private key NOT transmitted)`);
  notice(`패스키 등록 완료. 서버에는 공개키(${result.publicKeyPreview})만 저장됩니다. 개인키는 기기/패스키 제공업체가 관리합니다.`);
  await refreshAll();
}
async function privateData() {
  const data = await api('/api/private');
  const list = $('notes'); list.replaceChildren();
  for(const item of data.items) {
    const li=document.createElement('li'), heading=document.createElement('h3'), body=document.createElement('p');
    heading.textContent=item.title; body.textContent=item.body; li.append(heading,body); list.append(li);
  }
  $('notes-summary').textContent=`${data.account} · 나만 볼 수 있는 메모 ${data.count}개`;
  $('locked').hidden=true; $('unlocked').hidden=false; $('data-status').textContent='서버 인증 통과';
}
async function loadKeys() {
  const data=await api('/api/credentials'); $('keys').replaceChildren();
  for(const key of data.credentials) {
    const li=document.createElement('li'), name=document.createElement('strong'), meta=document.createElement('span'), pub=document.createElement('span'), btn=document.createElement('button');
    name.textContent=key.name; meta.className='metadata'; meta.textContent=`등록: ${new Date(key.createdAt).toLocaleString('ko-KR')} · ${key.storageLabel}`;
    pub.className='metadata'; pub.textContent=`공개키 미리보기: ${key.publicKey.slice(0,20)}…`;
    btn.className='secondary small key-action'; btn.textContent='패스키 삭제';
    btn.disabled=data.credentials.length<=1;
    btn.title=btn.disabled ? '마지막 패스키는 삭제할 수 없습니다.' : '';
    btn.addEventListener('click', async()=>{
      if(!confirm(`"${key.name}" 패스키를 이 서버에서 삭제할까요?`)) return;
      try { await api('/api/credentials/'+encodeURIComponent(key.id),'DELETE'); notice('패스키 삭제 완료. 남은 패스키로 다시 로그인해 확인하세요.'); await loadKeys(); }
      catch(error){notice(error.message,true);}
    });
    li.append(name,meta,pub,btn); $('keys').append(li);
  }
  $('keys').hidden=false; $('keys-locked').hidden=true;
}
async function refreshAll() {
  const state=await api('/api/me');
  if (!state.authenticated) { displayLocked(); return; }
  $('state-badge').textContent='인증됨'; $('account').textContent=`현재 계정: ${state.handle}`;
  $('login').hidden=true; $('logout').hidden=false;
  await Promise.all([privateData(),loadKeys()]);
}
async function logout() { await api('/api/logout','POST',{}); lastLoginProof = null; record('LOGOUT 200; session revoked, cookie removed'); displayLocked(); notice('로그아웃 완료. 기존 세션은 서버에서 폐기되었습니다.'); }
for(const [id,handler] of [['login',login],['register',register],['logout',logout],['refresh',privateData]]) {
  $(id).addEventListener('click',async()=>{ awaitUser(true); try{await handler();}catch(error){notice(error.message,true);}finally{awaitUser(false);} });
}
// Active security checks: never export session cookies, assertions or invite values.
async function comparisonCheck() {
  const x = await api('/api/login/options','POST',{});
  const y = await api('/api/login/options','POST',{});
  const regX = await api('/api/register/options','POST',{});
  const regY = await api('/api/register/options','POST',{});
  record(`LOGIN CHALLENGES ${x.options.challenge.slice(0,12)}… vs ${y.options.challenge.slice(0,12)}… different=${x.options.challenge!==y.options.challenge}`);
  record(`REGISTER CHALLENGES ${regX.options.challenge.slice(0,12)}… vs ${regY.options.challenge.slice(0,12)}… different=${regX.options.challenge!==regY.options.challenge}`);
}
async function badSignatureCheck() {
  const {flowId,options}=await api('/api/login/options','POST',{});
  let selected;
  try { selected=await navigator.credentials.get({publicKey:assertedCredential(options)}); }
  catch(e) { if(e.name==='NotAllowedError') {record('BAD SIGNATURE: user cancelled, no attempt');return;} throw e; }
  const proof=authenticationJSON(selected);
  // Modify one byte in the signature (not the challenge) so verification MUST fail.
  const bytes=decode(proof.response.signature); bytes[bytes.length-1]^=1;
  proof.response.signature=b64url(bytes);
  try { await api('/api/login/verify','POST',{flowId,response:proof}); record('ERROR: corrupted signature accepted'); }
  catch(e){record(`BAD SIGNATURE ${e.status} ${e.data?.code||'ERROR'} (signature REDACTED)`);}
}
async function replayCheck() {
  if (!lastLoginProof) { record('REPLAY: use passkey login first on this tab'); return; }
  try { await api('/api/login/verify','POST',lastLoginProof); record('ERROR: replay accepted'); }
  catch(e){record(`REPLAY ${e.status} ${e.data?.code||'ERROR'} (assertion REDACTED)`);}
  lastLoginProof = null;
}
async function foreignCheck() {
  const me=await api('/api/me');
  if(!me.authenticated){record('FOREIGN: login required');return;}
  const before=await api('/api/private/count');
  const foreign=me.account==='owner-demo'?'reviewer-demo':'owner-demo';
  try{await api('/api/private/'+foreign);record('ERROR: foreign data allowed');}
  catch(e){record(`FOREIGN ${me.account} -> ${foreign}: ${e.status} ${e.data?.code||'ERROR'}`);}
  const own=await api('/api/private?owner='+foreign);
  const after=await api('/api/private/count');
  record(`OWNER OVERRIDE /api/private?owner=${foreign} response.account=${own.account} items=${own.count}`);
  record(`COUNT before=${before.count} after=${after.count} stable=${before.count===after.count}`);
}
for (const [id, handler] of [['compare',comparisonCheck],['bad-signature',badSignatureCheck],['replay',replayCheck],['foreign',foreignCheck]]) {
  $(id).addEventListener('click',async()=>{try{await handler();}catch(error){record(`${id}: ${error.status||'ERR'} ${error.data?.code||error.name}`);notice(error.message,true);} });
}
$('copy-evidence').addEventListener('click',async()=>{
  try {await navigator.clipboard.writeText(evidenceLines.join('\n'));notice('마스킹된 검증 기록을 복사했습니다.');}
  catch(error) {notice('복사 권한이 없어 실패했습니다. 텍스트를 직접 복사하세요.',true);}
});
if(invite) $('invite-hint').textContent='등록 초대권을 확인했습니다. 30분 내에 등록하세요. 값은 브라우저 주소에서 제거했으며 저장하지 않습니다.';
refreshAll().catch(()=>notice('인증 상태를 확인할 수 없습니다. 서버 연결을 확인하세요.',true));
