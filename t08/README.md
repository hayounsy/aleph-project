# 과제 T08 · 내 소개 페이지에 패스키 달기

> **상태:** 구현 소스 준비. Cloudflare 실제 배포, 패스키 등록, 원격 DB 및 기기 기반 검증은 아직 완료되지 않았습니다. 증빙 파일에 가짜 성공 기록을 채우지 마세요.

## 어떤 파일을 바꾸는가

기존 GitHub 저장소: `https://github.com/hayounsy/aleph-project`

T01 원본 `index.html`, `style.css`, `script.js`, `assets/`는 수정하지 않습니다. 이 프로젝트를 저장소의 `t08/` 폴더에 넣고 `npm run build`를 실행하면, 원본을 Cloudflare 배포용 `t08/dist/`에 복제한 다음 소개 페이지 아래에 **공개된 패스키 공간 안내 영역**만 추가합니다. 원본 Github Pages 페이지는 계속 공개됩니다. Cloudflare Workers에서 제공되는 **새 배포 주소가 T08 제출 결과물 URL**입니다. 이 구조를 사용하면 기존 T01 내용과 `/private/`의 잠금 화면을 같은 HTTPS 출처에서 제공할 수 있습니다.

## 아키텍처

```
누구나 GET /                  -> 정적 소개 페이지 (T01 원본 전체 + T08 안내)
누구나 GET /private/          -> 잠금 화면 HTML/JS (비공개 메모 없음)
GET /api/private             -> D1, 서버측 유효 세션 없으면 401
GET /api/private/:accountId  -> D1, 다른 계정이면 403
POST /api/register/options   -> 유효 초대권 또는 기존 세션 + 서버 생성 challenge
POST /api/register/verify    -> WebAuthn attestation 검증 + 공개키 저장
POST /api/register/cancel    -> 등록 창 취소 시 임시 challenge 삭제 (공개키 미저장)
POST /api/login/options      -> 매번 난수 challenge 저장
POST /api/login/verify       -> 서버 저장 공개키 서명 검증 + 세션 발급
POST /api/logout             -> 세션 서버 폐기
GET /api/credentials         -> 내 계정 패스키 이름/날짜/공개키
DELETE /api/credentials/:id  -> 소유권 확인 + 마지막 패스키 삭제 방지
```

인증 방식: `@simplewebauthn/server@13.3.0`(검증 라이브러리) + 브라우저 기본 WebAuthn API. 비밀번호 필드/비밀번호 검증 기능은 **없습니다**. Cloudflare Workers와 D1에 세션은 랜덤 토큰의 **SHA-256 해시**만 저장합니다. 쿠키는 `__Host-` 접두사, `Secure`, `HttpOnly`, `SameSite=Strict`, 8시간 유효이며 로그아웃으로 DB 세션을 취소합니다. 서버가 `PUBLIC_ORIGIN`을 고정하여 RP ID와 origin을 확인하고, 상태 변경 요청의 Origin도 비교합니다. Challenge는 D1에 120초 보관되며 **원자적으로 단 한 번만 소모**됩니다. 개인키는 브라우저 WebAuthn API의 관리 영역에서 서버로 나가지 않습니다. 비공개 자료는 세션의 `account_id`로 서버에서 조회합니다.

## Cloudflare 최초 배포 (Windows PowerShell)

필수: Node.js 22 이상, Cloudflare 계정/Workers, Cloudflare CLI 로그인 권한, 등록할 수 있는 Windows Hello/Android/iPhone/FIDO2 기기. 명령어는 `aleph-project` 저장소 루트의 **t08 폴더**에서 실행하세요.

```powershell
git clone https://github.com/hayounsy/aleph-project.git
cd aleph-project
# 이 배포용 소스의 t08 폴더를 여기에 복사합니다.
cd t08
npm install
npx wrangler login
npx wrangler d1 create aleph-t08
```

`d1 create` 결과에 나오는 `database_id`(UUID)를 `t08/wrangler.jsonc`의 `REPLACE_WITH_YOUR_D1_DATABASE_ID`에 붙여 넣으세요. ID는 비밀키가 아니라 D1 리소스 식별자입니다.

```powershell
npm run db:remote
npm run deploy
```

첫 번째 배포가 알려 주는 **정확한 HTTPS Workers URL**(예: `https://aleph-t08-passkey-room.<your-subdomain>.workers.dev`)을 `wrangler.jsonc`의 `vars.PUBLIC_ORIGIN`에 넣고 다시 배포합니다. 프로덕션에서는 `http://localhost:8787`를 사용하면 안 됩니다. **후행 `/` 없이** 입력하세요.

```powershell
npm run deploy
npm run invite:remote
```

출력된 `owner-demo`와 `reviewer-demo` 초대권은 30분만 유효하며 사용 즉시 폐기됩니다. **초대권 원문은 Git/문서/화면 캡처/커뮤니티에 올리지 마세요.** 링크는 각각 다음처럼 구성합니다.

```
https://YOUR-WORKERS-DOMAIN/private/#invite=TOKEN_FOR_OWNER
https://YOUR-WORKERS-DOMAIN/private/#invite=TOKEN_FOR_REVIEWER
```

URL `#` 뒤 fragment는 HTTP 요청에 실리지 않으며 브라우저가 페이지 로드 직후 주소창에서 지웁니다. 단, 복사한 링크 자체는 민감한 값이므로 공개하면 안 됩니다. 두 번째 시험 계정용 초대권은 먼저 로그아웃한 뒤 같은 브라우저에서 등록할 수 있습니다. **서로 다른 계정은 반드시 서로 다른 패스키**로 등록해야 합니다.

**참고:** 기존 GitHub Pages의 T01 배포 주소는 그대로 유지되지만 T08 심사용으로는 위 Workers HTTPS URL을 제출합니다. 심사자가 접근하는 `/`는 인증 없이 기존 T01 소개를 그대로 보여 줍니다. 심사자는 잠긴 화면까지만 보면 되고 패스키를 등록할 필요가 없습니다.

## 로컬 개발 (선택)

먼저 D1 데이터베이스를 만든 뒤 ID를 config에 설정하고, `npm run db:local`, `npm run invite:local`, `npm run dev` 순으로 실행합니다. 로컬 주소는 `http://localhost:8787`입니다. WebAuthn은 HTTPS 또는 예외적인 `localhost`에서만 동작합니다. 다른 임의 HTTP 호스트/IP 주소는 사용할 수 없습니다.

## 통과 검증 순서 (실제 기기에서 수행)

1. **시크릿 창 / 비로그인:** `/` 공개 소개 화면 표시 → `/private/` 잠금 문구 → 개발자도구 Network에서 `/api/private` 응답 `401`과 본문 확인. `View source`와 정적 JS에 가상 메모 본문이 없는지 확인.
2. **등록:** `owner-demo` 초대 링크로 패스키 `Windows Hello` 등록. 목록에서 이름/날짜/공개키 확인. 로그인된 상태로 다른 인증 장치(휴대폰 또는 FIDO2 보안키)를 골라 두 번째 패스키 등록. **저장 위치는 실제 선택한 곳으로** 설정.
3. **질문:** 로그인 상태에서 `등록·로그인 질문 비교` 누르고 두 등록 질문과 두 로그인 질문의 서로 다른 12자 접두부를 증빙. 전체 질문, 쿠키, 초대권은 제출하지 않음.
4. **인증:** 로그아웃 후 저장된 패스키로 로그인하여 3개 메모 조회. `틀린 서명 401 검사`에서 인증 후 일부러 변경한 서명 401, 다시 로그인하고 `사용한 질문 409 재사용 검사`에서 409를 확인.
5. **복구:** 패스키 두 개가 있는 화면 캡처 → 하나 삭제 → 로그아웃 → 남은 패스키로 로그인 성공 → 삭제된 패스키 선택 시 401 `UNKNOWN_PASSKEY` 확인. OS/비밀번호 관리자에 남은 패스키 실물도 정리(서버 삭제와는 별개). 마지막 패스키 삭제는 409 `LAST_PASSKEY`로 보호함.
6. **두 계정 격리:** owner 로그인 상태에서 `다른 계정 403 검사`로 `reviewer-demo` 접근 403, 전후 건수 동일 및 주소 `?owner=reviewer-demo`가 owner 자료만 반환하는지 확인. reviewer로 로그아웃/재로그인 후 반대 방향 확인. 각 계정마다 내용이 다른 가상 메모 3건.
7. **로그아웃:** Network에서 이전 `__Host-t08_session` 쿠키 값을 **임시 로컬에만 기록**해 둔 뒤 로그아웃. 이전 값으로 `GET /api/private` 요청을 다시 보내 401 확인; 증거에 쿠키는 `<REDACTED>`로 표시. 일반 브라우저는 HttpOnly 쿠키를 JS에서 읽을 수 없으므로 DevTools의 요청 헤더/명령어로만 임시 확인합니다.
8. **소스/배포 검증:** 코드를 Github 공개 저장소에 올린 후 T08의 URL을 시크릿 창에서 열어 등록·로그인·OAuth·CAPTCHA 없이 조회 가능함을 확인. `npm run check`는 정적 테스트이며 실제 WebAuthn/Cloudflare 성공을 뜻하지 않습니다.

## 위험/제약

- **물리적 기기 등록 및 실제 HTTPS 배포는 운영자가 직접 실행**해야 합니다. 보조 도구가 사용자 Windows Hello 팝업을 대신 승인하거나 Cloudflare 계정을 임의로 배포하지 않습니다.
- 원래 저장한 패스키를 지워도 이미 발급된 세션은 만료/로그아웃까지 유지됩니다. 추가 패스키 등록/삭제 전에 최근 패스키 재인증을 요구하지 않으므로 세션 탈취 위험을 줄이기 위해 추후 재인증과 세션 전체 철회가 필요합니다.
- 별도의 IP 속도 제한, 봇 탐지, 계정 복구 서비스는 아직 추가하지 않았습니다. 실서비스에서는 Cloudflare Rate Limiting, 별도 신원 확인/복구 정책이 필요합니다.
- `owner-demo`, `reviewer-demo`, 메모들은 모두 허구 자료입니다. **실제 연락처, 신분증 번호, 실계정 비밀값을 넣지 마세요.**
- 패스키 제공업체에 동기화된 복제본은 서버에서는 하나의 Credential ID로 보일 수 있습니다. ‘두 개’ 통과는 서로 다른 Credential ID가 목록에 실제 두 개 존재해야 합니다.

## 제출 문서

`SUBMISSION_TEMPLATE.md`에서 여섯 항목과 통과 ID별 증빙을 채워 제출하세요. `npm run check`는 코드를 정적으로 검증할 뿐, 미배포 상태에서 T08-C01/C02/C20/C28/C30 등의 완주를 주장하지 않습니다.

## 원본 저장소에 소스 올리기 (배포 전에 한 번)

압축파일의 **`t08/` 폴더를 기존 `aleph-project/` 폴더 안에 그대로** 압축 해제합니다. 원본 T01 파일은 바뀌지 않습니다.

```powershell
cd aleph-project
git status --short
git add t08
git commit -m "feat(t08): add passwordless WebAuthn private room"
git push origin main
```

그 다음 `https://github.com/hayounsy/aleph-project/tree/main/t08`가 시크릿 창에서 열리는지 확인합니다. 다른 과제 변경 내역이 있다면 `git status`를 살펴본 뒤 `t08`만 별도로 커밋하세요.
