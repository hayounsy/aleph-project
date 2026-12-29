import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {
  b64urlToBytes, bytesToB64url, randomToken, tokenHash, parseSessionCookie,sessionCookie,
  safeName,allowedOwner,isChallengeLive,noStoreHeaders,CHALLENGE_TTL_SECONDS,
} from '../src/auth.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
test('Base64URL serializes arbitrary public keys as reversible bytes',()=>{
  const bytes=Uint8Array.from([0,1,2,127,128,254,255]);
  assert.deepEqual(b64urlToBytes(bytesToB64url(bytes)),bytes);
});
test('256-bit tokens are unpredictable and store only SHA256 digests',async()=>{
  const x=randomToken(),y=randomToken();
  assert.notEqual(x,y); assert.match(x,/^[\w-]{43}$/);
  assert.notEqual(await tokenHash(x),x);
  assert.equal((await tokenHash(x)).length,64);
});
test('Session uses HttpOnly Secure SameSite Strict cookie and parser',()=>{
  const token=randomToken(),header=sessionCookie(token);
  assert.match(header,/HttpOnly/);assert.match(header,/SameSite=Strict/);
  assert.match(header,/Secure/);assert.match(header,/Path=\//);
  assert.equal(parseSessionCookie(`other=x; ${header}`),token);
});
test('Consumed, expired, wrong purpose challenge cannot be reused',()=>{
  const now=20000;
  const c={purpose:'login',created_at:now,expires_at:now+CHALLENGE_TTL_SECONDS,consumed_at:null};
  assert.equal(isChallengeLive(c,'login',now),true);
  assert.equal(isChallengeLive({...c,consumed_at:now+1},'login',now),false);
  assert.equal(isChallengeLive(c,'register',now),false);
  assert.equal(isChallengeLive(c,'login',now+CHALLENGE_TTL_SECONDS),false);
});
test('Tenant check never grants access to a different account',()=>{
  assert.equal(allowedOwner('owner-demo','owner-demo'),true);
  assert.equal(allowedOwner('reviewer-demo','owner-demo'),false);
});
test('Input names bounded and API caching blocked',()=>{
  assert.equal(safeName(' a  '),'a');assert.equal(safeName('a'.repeat(500)).length,40);
  assert.match(noStoreHeaders()['Cache-Control'],/no-store/);
});
test('Public HTML/JS templates have no seeded private data or password fields',()=>{
  for(const f of ['public-extra/private/index.html','public-extra/private/private.js','public-extra/passkey-section.css']){
    const source=readFileSync(resolve(root,f),'utf8');
    assert.doesNotMatch(source,/input\s+type=["']password/i);
    assert.doesNotMatch(source,/이 문서는 T08 검증을 위한 가상/);
  }
});
test('Private server responses are account filtered and credential verification exists',()=>{
  const src=readFileSync(resolve(root,'src/worker.js'),'utf8');
  assert.match(src,/private_notes WHERE account_id=\?/);
  assert.match(src,/verifyRegistrationResponse/);
  assert.match(src,/verifyAuthenticationResponse/);
  assert.match(src,/SELECT id,public_key,name/);
  assert.match(src,/UPDATE challenges SET consumed_at=\?/);
  assert.match(src,/revoked_at=\?/);
  assert.match(src,/LAST_PASSKEY/);
});
