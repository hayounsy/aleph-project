// Run from t08 project under aleph-project/t08. Copies T01 unchanged into
// Cloudflare Workers assets then injects *only* public navigation to T08.
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
const root = resolve(import.meta.dirname, '../..');
const here = resolve(import.meta.dirname, '..');
const out = join(here, 'dist');
const indexPath = join(root, 'index.html');
if (!existsSync(indexPath) || !existsSync(join(root, 'style.css')) || !existsSync(join(root, 'script.js'))) {
  throw new Error('T01 index.html/style.css/script.js not found. Place t08/ under aleph-project root.');
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['style.css', 'script.js']) cpSync(join(root, f), join(out, f));
if (existsSync(join(root, 'assets'))) cpSync(join(root, 'assets'), join(out, 'assets'), { recursive: true });
cpSync(join(here,'public-extra/private'), join(out,'private'), { recursive:true });
cpSync(join(here,'public-extra/passkey-section.css'),join(out,'passkey-section.css'));
let html = readFileSync(indexPath, 'utf8');
const publicSection = `\n<!-- T08: Only a public signpost. All private content is loaded after server-side authentication. -->\n<section id="passkey-room" class="t08-intro" aria-labelledby="t08-intro-title"><div class="t08-intro-inner"><span class="t08-eyebrow">05 / PASSKEY ACCESS</span><h2 id="t08-intro-title">공개된 이야기와, 나만의 기록.</h2><p>소개 페이지는 누구에게나 공개되어 있습니다. 비공개 메모는 패스키 인증 뒤에만 서버에서 내려옵니다.</p><div class="t08-lock"><strong>PRIVATE / LOCKED</strong><span>비공개 프로젝트 기록 · 항목 3개 이상 · 인증 전 미전송</span></div><a class="t08-enter" href="/private/">패스키 전용 공간 열기 →</a></div></section>\n`;
if (!html.includes('</main>')) throw new Error('T01 HTML missing </main>');
html = html.replace('</main>', `${publicSection}</main>`);
html = html.replace('</head>', '  <link rel="stylesheet" href="/passkey-section.css">\n</head>');
writeFileSync(join(out,'index.html'), html);
console.log('T01 assets copied; T08 public signpost added. No private data in dist/.');
