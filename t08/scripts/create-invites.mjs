// Operator-only CLI. First enrollment is authorized with an expiring, one-use
// invitation token. This is not a login password and must never be committed.
import { randomBytes, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import { randomUUID } from 'node:crypto';
const mode = process.argv.includes('--remote') ? '--remote' : '--local';
const accounts = [
  ['owner-demo', ['프로젝트 아이디어','지원처 비교 메모','이번 주 기술 회고']],
  ['reviewer-demo', ['가상 실습 계획','테스트 대상 메모','오류 분석 회고']]
];
function q(s) { return "'" + String(s).replaceAll("'", "''") + "'"; }
for (const [id, titles] of accounts) {
  const token = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(token).digest('hex');
  const now = Math.floor(Date.now() / 1000);
  const sql = [
    `INSERT OR IGNORE INTO accounts(id, handle, created_at) VALUES(${q(id)},${q(id)},${now});`,
    `INSERT INTO invites(token_hash, account_id, expires_at) VALUES(${q(hash)},${q(id)},${now + 1800});`,
    ...titles.map((title, i) => `INSERT OR IGNORE INTO private_notes(id,account_id,title,body,created_at) VALUES (${q(id+'-note-'+(i+1))}, ${q(id)}, ${q(title)}, ${q('이 문서는 T08 검증을 위한 가상 '+(i+1)+'번 메모입니다. 실제 개인 정보가 아닙니다.')}, ${now});`)
  ].join('\n');
  const dir=mkdtempSync(join(tmpdir(),'aleph-t08-seed-'));
  const sqlFile=join(dir,'seed.sql');
  writeFileSync(sqlFile,sql,{mode:0o600}); // Contains hashes only, never plaintext invite tokens.
  const args=['wrangler','d1','execute','aleph-t08',mode,'--file',sqlFile];
  const result = spawnSync(process.execPath, [join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'd1', 'execute', 'aleph-t08', mode, '--file', sqlFile], {encoding:'utf8'});
  rmSync(dir,{recursive:true,force:true});
  if (result.status !== 0) { console.error('D1 실패:', result.stderr || result.stdout); process.exit(1); }
  console.log(`${id}: #invite=${token} (30분 유효 / 1회만 사용, 공개·제출 금지)`);
}
