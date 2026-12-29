import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import {
  nowSeconds, randomToken, tokenHash, parseSessionCookie, sessionCookie,
  safeName, b64urlToBytes, bytesToB64url, CHALLENGE_TTL_SECONDS,
  SESSION_TTL_SECONDS, allowedOwner, isChallengeLive, noStoreHeaders,
} from './auth.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...noStoreHeaders(headers) },
});
const fail = (status, code, message) => json({ ok: false, code, message }, status);
const getOrigin = env => new URL(env.PUBLIC_ORIGIN).origin;
const getRpId = env => new URL(env.PUBLIC_ORIGIN).hostname;
const audit = async (env, action, status, accountId = null, reason = '') => {
  await env.DB.prepare('INSERT INTO audit_events(id, action, status, account_id, reason, created_at) VALUES (?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), action, status, accountId, reason, nowSeconds()).run();
};
async function readBody(req) {
  if (Number(req.headers.get('Content-Length')) > 131072) throw new Error('BODY_TOO_LARGE');
  const txt = await req.text();
  if (txt.length > 131072) throw new Error('BODY_TOO_LARGE');
  const value = JSON.parse(txt);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_JSON');
  return value;
}
async function session(req, env) {
  const token = parseSessionCookie(req.headers.get('Cookie') || '');
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const hash = await tokenHash(token);
  const row = await env.DB.prepare('SELECT s.token_hash, s.account_id, a.handle FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at > ?')
    .bind(hash, nowSeconds()).first();
  return row || null;
}
async function newSession(env, accountId) {
  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions(token_hash, account_id, created_at, expires_at) VALUES(?,?,?,?)')
    .bind(await tokenHash(token), accountId, nowSeconds(), nowSeconds() + SESSION_TTL_SECONDS).run();
  return sessionCookie(token);
}
async function fetchChallenge(env, id, purpose) {
  if (typeof id !== 'string' || id.length > 100) return null;
  const row = await env.DB.prepare('SELECT * FROM challenges WHERE id=?').bind(id).first();
  if (!isChallengeLive(row, purpose)) return null;
  // Atomic, single-use redemption. Consumed before signature verification:
  // even an invalid response cannot be replayed with the same challenge.
  const consumed = await env.DB.prepare('UPDATE challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL AND expires_at > ? AND purpose=?')
    .bind(nowSeconds(), id, nowSeconds(), purpose).run();
  return consumed.meta.changes === 1 ? row : null;
}
async function registrationOptions(req, env) {
  const body = await readBody(req);
  const self = await session(req, env);
  let account;
  let inviteHash = null;
  if (self) {
    account = await env.DB.prepare('SELECT id, handle FROM accounts WHERE id=?').bind(self.account_id).first();
  } else {
    if (typeof body.invite !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(body.invite)) return fail(403, 'INVITE_REQUIRED', '첫 등록에는 1회용 등록 초대권이 필요합니다.');
    inviteHash = await tokenHash(body.invite);
    account = await env.DB.prepare(`SELECT a.id,a.handle FROM invites i JOIN accounts a ON a.id=i.account_id
      WHERE i.token_hash=? AND i.used_at IS NULL AND i.expires_at > ?
      AND NOT EXISTS(SELECT 1 FROM credentials c WHERE c.account_id=a.id)`)
      .bind(inviteHash, nowSeconds()).first();
  }
  if (!account) { await audit(env, 'registration_options', 403, null, 'invalid_or_used_invite'); return fail(403, 'INVITE_INVALID', '등록 초대권이 만료되었거나 이미 사용되었습니다.'); }
  const existing = (await env.DB.prepare('SELECT id,transports FROM credentials WHERE account_id=? ORDER BY created_at').bind(account.id).all()).results;
  if (existing.length >= 5) return fail(409, 'CREDENTIAL_LIMIT', '한 계정에 최대 다섯 개까지 등록할 수 있습니다.');
  const options = await generateRegistrationOptions({
    rpName: 'SY Portfolio - Private Room', rpID: getRpId(env),
    userName: account.handle, userDisplayName: account.handle,
    userID: new TextEncoder().encode(account.id),
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    excludeCredentials: existing.map(c => ({ id: c.id, transports: JSON.parse(c.transports) })),
    supportedAlgorithmIDs: [-7, -257], timeout: CHALLENGE_TTL_SECONDS * 1000,
  });
  const flowId = crypto.randomUUID();
  await env.DB.prepare(`INSERT INTO challenges(id,challenge,purpose,account_id,invite_hash,session_hash,created_at,expires_at)
    VALUES(?,?,?,?,?,?,?,?)`).bind(flowId, options.challenge, 'register', account.id, inviteHash, self?.token_hash ?? null, nowSeconds(), nowSeconds() + CHALLENGE_TTL_SECONDS).run();
  await audit(env, 'registration_options', 200, account.id, 'unique_challenge_issued');
  return json({ flowId, options });
}
async function registrationCancel(req, env) {
  const body=await readBody(req);
  if (typeof body.flowId !== 'string') return fail(400,'INVALID_REQUEST','등록 질문 번호가 없습니다.');
  const row=await env.DB.prepare("SELECT id,account_id,invite_hash,session_hash FROM challenges WHERE id=? AND purpose='register' AND consumed_at IS NULL")
    .bind(body.flowId).first();
  if (!row) return json({ok:true,cancelled:true});
  const self=await session(req,env);
  const permitted = row.invite_hash
    ? (typeof body.invite==='string' && await tokenHash(body.invite)===row.invite_hash)
    : (self && self.account_id===row.account_id && self.token_hash===row.session_hash);
  if (!permitted) return fail(403,'FORBIDDEN','다른 등록 절차를 취소할 수 없습니다.');
  await env.DB.prepare("DELETE FROM challenges WHERE id=? AND purpose='register' AND consumed_at IS NULL").bind(row.id).run();
  await audit(env,'registration_cancel',200,row.account_id,'pending_challenge_deleted_no_credential_saved');
  return json({ok:true,cancelled:true,credentialSaved:false});
}
async function registrationVerify(req, env) {
  const body = await readBody(req);
  const flow = await fetchChallenge(env, body.flowId, 'register');
  if (!flow) { await audit(env, 'registration_verify', 409, null, 'expired_or_replayed_challenge'); return fail(409, 'CHALLENGE_USED', '이미 사용했거나 만료된 등록 질문입니다.'); }
  const self = await session(req, env);
  let invite = false;
  if (flow.invite_hash) {
    if (typeof body.invite !== 'string' || await tokenHash(body.invite) !== flow.invite_hash) return fail(403, 'INVITE_MISMATCH', '등록 초대권이 다릅니다.');
    const token = await env.DB.prepare('SELECT token_hash FROM invites WHERE token_hash=? AND account_id=? AND used_at IS NULL AND expires_at > ?')
      .bind(flow.invite_hash, flow.account_id, nowSeconds()).first();
    if (!token) return fail(403, 'INVITE_INVALID', '등록 초대권이 유효하지 않습니다.');
    invite = true;
  } else if (!self || self.account_id !== flow.account_id || self.token_hash !== flow.session_hash) {
    return fail(401, 'SESSION_REQUIRED', '패스키를 추가하려면 로그인해야 합니다.');
  }
  const name = safeName(body.name);
  const storage = safeName(body.storageLabel);
  if (!name || !storage || !body.response?.id) return fail(400, 'INVALID_REGISTRATION', '패스키 이름과 보관 위치가 필요합니다.');
  let verified;
  try {
    verified = await verifyRegistrationResponse({
      response: body.response, expectedChallenge: flow.challenge,
      expectedOrigin: getOrigin(env), expectedRPID: getRpId(env),
      requireUserVerification: true,
    });
  } catch (_) {
    await audit(env, 'registration_verify', 401, flow.account_id, 'signature_or_origin_invalid');
    return fail(401, 'INVALID_ATTESTATION', '기기 등록 검증에 실패했습니다. 새로 시도하세요.');
  }
  if (!verified.verified || !verified.registrationInfo?.credential) return fail(401, 'INVALID_ATTESTATION', '등록 검증에 실패했습니다.');
  const { credential, credentialDeviceType, credentialBackedUp } = verified.registrationInfo;
  if (credential.id !== body.response.id) return fail(401, 'CREDENTIAL_MISMATCH', '등록 ID가 일치하지 않습니다.');
  const pk = bytesToB64url(credential.publicKey);
  const insert = env.DB.prepare(`INSERT INTO credentials(id,account_id,public_key,counter,transports,device_type,backed_up,name,storage_label,created_at)
    SELECT ?,?,?,?,?,?,?,?,?,? ${invite ? `FROM invites i WHERE i.token_hash=? AND i.account_id=? AND i.used_at IS NULL AND i.expires_at > ?
      AND NOT EXISTS (SELECT 1 FROM credentials c WHERE c.account_id=?)` : ''}`);
  const args = [credential.id, flow.account_id, pk, credential.counter,
    JSON.stringify(body.response.response?.transports || []), credentialDeviceType || 'unknown', credentialBackedUp ? 1 : 0, name, storage, nowSeconds()];
  if (invite) args.push(flow.invite_hash, flow.account_id, nowSeconds(), flow.account_id);
  try {
    const statements = [insert.bind(...args)];
    if (invite) statements.push(env.DB.prepare('UPDATE invites SET used_at=? WHERE token_hash=? AND used_at IS NULL').bind(nowSeconds(), flow.invite_hash));
    const outcome = await env.DB.batch(statements);
    if (outcome[0].meta.changes !== 1 || (invite && outcome[1].meta.changes !== 1)) {
      await audit(env, 'registration_verify', 409, flow.account_id, 'invite_consumed');
      return fail(409, 'INVITE_USED', '초대권이 이미 사용되었습니다.');
    }
  } catch (_) {
    await audit(env, 'registration_verify', 409, flow.account_id, 'credential_duplicate');
    return fail(409, 'CREDENTIAL_DUPLICATE', '이미 등록된 패스키입니다.');
  }
  await audit(env, 'registration_verify', 200, flow.account_id, 'public_key_saved');
  return json({ ok: true, verified: true, account: flow.account_id,
    publicKeyPreview: pk.slice(0, 24) + '…', storageLabel: storage }, 200,
    self ? {} : { 'Set-Cookie': await newSession(env, flow.account_id) });
}
async function loginOptions(env) {
  const options = await generateAuthenticationOptions({ rpID: getRpId(env), userVerification: 'required', timeout: CHALLENGE_TTL_SECONDS * 1000 });
  const flowId = crypto.randomUUID();
  await env.DB.prepare(`INSERT INTO challenges(id,challenge,purpose,created_at,expires_at) VALUES(?,?,'login',?,?)`)
    .bind(flowId, options.challenge, nowSeconds(), nowSeconds() + CHALLENGE_TTL_SECONDS).run();
  await audit(env, 'login_options', 200, null, 'unique_challenge_issued');
  return json({ flowId, options });
}
async function loginVerify(req, env) {
  const body = await readBody(req);
  const flow = await fetchChallenge(env, body.flowId, 'login');
  if (!flow) { await audit(env, 'login_verify', 409, null, 'expired_or_replayed_challenge'); return fail(409, 'CHALLENGE_USED', '이미 사용했거나 만료된 로그인 질문입니다.'); }
  if (typeof body.response?.id !== 'string') return fail(400, 'INVALID_ASSERTION', '로그인 응답이 올바르지 않습니다.');
  const credential = await env.DB.prepare('SELECT * FROM credentials WHERE id=?').bind(body.response.id).first();
  if (!credential) { await audit(env, 'login_verify', 401, null, 'unknown_credential'); return fail(401, 'UNKNOWN_PASSKEY', '등록되지 않았거나 삭제된 패스키입니다.'); }
  let result;
  try {
    result = await verifyAuthenticationResponse({
      response: body.response, expectedChallenge: flow.challenge,
      expectedOrigin: getOrigin(env), expectedRPID: getRpId(env),
      credential: {
        id: credential.id, publicKey: b64urlToBytes(credential.public_key),
        counter: credential.counter, transports: JSON.parse(credential.transports),
      },
      requireUserVerification: true,
    });
  } catch (_) {
    await audit(env, 'login_verify', 401, credential.account_id, 'invalid_signature_or_origin');
    return fail(401, 'INVALID_SIGNATURE', '공개키 서명 검증에 실패했습니다.');
  }
  if (!result.verified) { await audit(env, 'login_verify', 401, credential.account_id, 'unverified'); return fail(401, 'INVALID_SIGNATURE', '공개키 서명 검증에 실패했습니다.'); }
  await env.DB.prepare('UPDATE credentials SET counter=? WHERE id=? AND account_id=?')
    .bind(result.authenticationInfo.newCounter, credential.id, credential.account_id).run();
  await audit(env, 'login_verify', 200, credential.account_id, 'signature_verified');
  return json({ ok: true, verified: true, account: credential.account_id }, 200,
    { 'Set-Cookie': await newSession(env, credential.account_id) });
}
async function logout(req, env) {
  const self = await session(req, env);
  if (!self) return fail(401, 'NOT_LOGGED_IN', '이미 로그아웃 상태입니다.');
  await env.DB.prepare('UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL')
    .bind(nowSeconds(), self.token_hash).run();
  await audit(env, 'logout', 200, self.account_id, 'session_revoked');
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}
async function privateData(req, env, route, self) {
  if (!self) { await audit(env, 'private_get', 401, null, 'session_missing'); return fail(401, 'UNAUTHORIZED', '패스키 로그인 후 확인할 수 있습니다.'); }
  const parts = route.split('/').filter(Boolean);
  const target = parts[2] || null;
  if (target && target !== 'count' && !allowedOwner(target, self.account_id)) {
    await audit(env, 'private_get', 403, self.account_id, 'foreign_account_denied');
    return fail(403, 'FORBIDDEN_ACCOUNT', '다른 계정의 비공개 자료에는 접근할 수 없습니다.');
  }
  if (target === 'count') {
    const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM private_notes WHERE account_id=?').bind(self.account_id).first();
    return json({ account: self.account_id, count: count.count });
  }
  // Untrusted URL/body owner hints do NOT affect the tenant filter.
  const records = (await env.DB.prepare('SELECT id,title,body,created_at FROM private_notes WHERE account_id=? ORDER BY id')
    .bind(self.account_id).all()).results;
  await audit(env, 'private_get', 200, self.account_id, 'owner_scoped_read');
  return json({ account: self.account_id, count: records.length, items: records });
}
async function listCredentials(env, self) {
  if (!self) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  const rows = (await env.DB.prepare('SELECT id,public_key,name,storage_label,created_at,device_type,backed_up FROM credentials WHERE account_id=? ORDER BY created_at,id')
    .bind(self.account_id).all()).results;
  return json({ account: self.account_id, credentials: rows.map(r => ({
    id: r.id, name: r.name, storageLabel: r.storage_label, createdAt: new Date(r.created_at * 1000).toISOString(),
    publicKey: r.public_key, deviceType: r.device_type, backedUp: Boolean(r.backed_up),
  })), zeroKeysPolicy: '마지막 패스키는 삭제할 수 없습니다. 기기 분실 시 관리자의 별도 신원 확인 및 초대권 재발급이 필요합니다.' });
}
async function deleteCredential(env, self, id) {
  if (!self) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  const found = await env.DB.prepare('SELECT id FROM credentials WHERE id=? AND account_id=?').bind(id, self.account_id).first();
  if (!found) return fail(404, 'NOT_FOUND', '내 계정에서 해당 패스키를 찾지 못했습니다.');
  // Atomic condition prevents parallel requests from deleting the final key.
  const update = await env.DB.prepare(`DELETE FROM credentials WHERE id=? AND account_id=?
    AND (SELECT COUNT(*) FROM credentials WHERE account_id=?) > 1`)
    .bind(id, self.account_id, self.account_id).run();
  if (update.meta.changes !== 1) {
    await audit(env, 'credential_delete', 409, self.account_id, 'last_key_protected');
    return fail(409, 'LAST_PASSKEY', '마지막 패스키는 지울 수 없습니다. 남은 패스키가 0개가 되면 로그인할 수 없습니다.');
  }
  // Any previously issued sessions remain valid until logout/expiry: documented limitation.
  await audit(env, 'credential_delete', 200, self.account_id, 'credential_removed');
  return json({ ok: true, removed: id });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!env.PUBLIC_ORIGIN || env.PUBLIC_ORIGIN.endsWith('/')) return fail(503, 'MISCONFIGURED', '서버 PUBLIC_ORIGIN을 설정해야 합니다.');
    if (request.method === 'OPTIONS') return fail(405, 'NOT_ALLOWED', 'CORS 요청을 허용하지 않습니다.');
    if (request.method !== 'GET' && request.headers.get('Origin') !== getOrigin(env)) {
      return fail(403, 'ORIGIN_MISMATCH', '요청 출처가 일치하지 않습니다.');
    }
    try {
      const self = await session(request, env);
      if (path === '/api/health' && request.method === 'GET') return json({ ok: true, mode: 'passwordless' });
      if (path === '/api/me' && request.method === 'GET') return json(self ? { authenticated: true, account: self.account_id, handle: self.handle } : { authenticated: false });
      if (path === '/api/register/options' && request.method === 'POST') return registrationOptions(request, env);
      if (path === '/api/register/verify' && request.method === 'POST') return registrationVerify(request, env);
      if (path === '/api/register/cancel' && request.method === 'POST') return registrationCancel(request, env);
      if (path === '/api/login/options' && request.method === 'POST') return loginOptions(env);
      if (path === '/api/login/verify' && request.method === 'POST') return loginVerify(request, env);
      if (path === '/api/logout' && request.method === 'POST') return logout(request, env);
      if ((path === '/api/private' || path === '/api/private/count' || /^\/api\/private\/[^/]+$/.test(path)) && request.method === 'GET') return privateData(request, env, path, self);
      if (path === '/api/credentials' && request.method === 'GET') return listCredentials(env, self);
      const delMatch = /^\/api\/credentials\/([A-Za-z0-9_-]+)$/.exec(path);
      if (delMatch && request.method === 'DELETE') return deleteCredential(env, self, delMatch[1]);
      return fail(404, 'NOT_FOUND', '없는 API입니다.');
    } catch (error) {
      if (['BODY_TOO_LARGE', 'INVALID_JSON'].includes(error.message) || error instanceof SyntaxError) return fail(400, 'INVALID_REQUEST', '요청 본문이 잘못되었습니다.');
      console.error('T08 internal error', error.name); // No credentials or payloads in logs.
      return fail(500, 'INTERNAL_ERROR', '서버 오류가 발생했습니다.');
    }
  },
};
