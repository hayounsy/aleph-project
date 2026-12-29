# SKT ALEPH T08 — 패스키 인증 및 계정별 비공개 공간

> **제출 직전 초안 | 2026-12-30 기준**
> 실제 배포·브라우저·Cloudflare D1 로그에 근거해 작성했습니다. 아직 수집하지 않은 증거는 완료라고 표시하지 않습니다.
> 본 과제의 계정(`owner-demo`, `reviewer-demo`)과 메모는 실습용 가상 정보입니다. 실제 개인 연락처·신분증 번호·인증 비밀값은 제출하지 않습니다.

## 제출 URL

- **공개 결과물:** https://aleph-t08-passkey-room.hayounsy-pds.workers.dev
- **소스 저장소 (게시 완료):** https://github.com/hayounsy/aleph-project/tree/t08-passkey-20261230/t08
  **검증:** 2026-12-30 GitHub 커밋 `d5ed24d38e7c46dd677dc9237a514fa382fca28b`에서 T08 파일 19개가 업로드된 것을 확인했습니다. 비로그인 시크릿 창 접근은 별도로 확인해야 합니다.
- **심사 범위:** 공개 소개 페이지 `/`와 잠금 화면 `/private/`. 심사자에게 초대권이나 패스키를 요구하지 않습니다.

## ① 무엇으로 붙였나

- 구현 분류: **검증된 인증 라이브러리 사용**. 브라우저 WebAuthn API + `@simplewebauthn/server@13.3.0`.
- 실행: **Cloudflare Workers**, 데이터 저장: **Cloudflare D1**.
- 패스키: 등록 시 인증장치가 키 쌍을 만들고 서버에는 `credentials.public_key`(Base64URL 인코딩 공개키)만 보관. 개인키는 WebAuthn 인증장치/패스키 제공업체가 보관. 서버는 비밀번호를 만들거나 받지 않음.
- 등록/로그인 challenge: D1 `challenges` 테이블에 120초 동안 기록, 서버가 일회성으로 소모.
- 로그인 세션: 8시간 만료의 `__Host-t08_session` 쿠키(`Secure; HttpOnly; SameSite=Strict`), D1에는 세션 토큰 원문 대신 SHA-256 해시 보관. 로그아웃 시 세션 폐기.
- 실제 패스키 보관 위치: **Windows Hello / 기기**. 서버에 두 개의 서로 다른 Credential ID가 등록된 상태를 확인했지만 동일 PC 보관은 기기 분실에 대한 독립적 대비책이 아님.

## ② 왜 그걸 골랐나

기존 T01은 누구나 볼 수 있는 정적 소개 페이지입니다. 화면에서만 비공개 자료를 숨기면 HTML 또는 네트워크 응답에 내용이 남을 수 있으므로, 인증 API와 비공개 데이터 반환을 Workers/D1 서버로 분리했습니다. 공개 소개는 계속 공개하고, 비공개 항목은 세션 검증에 통과한 사용자에게만 전달합니다. 공개키 서명 검증은 직접 암호 알고리즘을 구현하지 않고 WebAuthn 검증 라이브러리에 맡겨 오류 가능성을 줄였습니다.

## ③ 어디를 어떻게 고쳤나

| 흐름 | 프런트엔드 | 서버/DB |
|---|---|---|
| 최초 패스키 등록 | `t08/public-extra/private/private.js`의 `register()`에서 `navigator.credentials.create()` | `t08/src/worker.js`: `registrationOptions()`, `registrationVerify()`, `registrationCancel()`; D1 `invites`, `challenges`, `credentials` |
| 로그인 | 같은 파일의 `login()`에서 `navigator.credentials.get()` | `loginOptions()`, `loginVerify()`, `fetchChallenge()`; 등록된 공개키로 서명 검증, `sessions`에 해시 저장 |
| 로그아웃 | `logout()`, `displayLocked()` | `logout()`에서 세션 폐기 및 쿠키 만료 |
| 비공개 자료 조회 | `privateData()`가 로그인 후 자료를 받아 DOM에 표시 | `privateData()`에서 `session()` 검증, 세션의 `account_id`로 `private_notes` 조회; 다른 계정 경로는 `403` |
| 패스키 2개 및 삭제 | `loadKeys()` | `listCredentials()`, `deleteCredential()` — 마지막 키 삭제 금지 |
| 공개 페이지 보존 | `t08/scripts/build-public.mjs` | T01 원본 에셋을 복제해 T08 공개 안내를 추가 |

관련 D1 스키마는 `t08/migrations/0001_init.sql`, 운영자용 계정/초대권 생성 스크립트는 `t08/scripts/create-invites.mjs`에 있습니다. **초대권 원문과 인증 응답 원문은 소스에 넣지 않았습니다.**

## ④ 안 열리는 것을 확인한 기록

### A. 비로그인 직접 조회

- 공개 홈페이지 `GET /` → **HTTP 200** (2026-12-29 배포 후 실제 curl 확인).
- 서버 상태 `GET /api/health` → **HTTP 200** `{"ok":true,"mode":"passwordless"}`.
- 비로그인 `GET /api/private` → **HTTP 401** (실제 curl 확인).
- 로그인 성공 후 비공개 메모 **3개 표시** (`owner-demo`, `reviewer-demo`에 각기 다른 가상 메모 3개, 실제 사용자가 확인).
- **추가 확인 필요:** 시크릿 창에서 로그인 없이 받은 HTML·JS·응답 본문에 메모 문자열이 없는지 검사한 결과 캡처(C18).

### B. 정상 서명 로그인과 변조 서명 거절

```text
login_verify 200 signature_verified
2026-12-29T15:05:17.400Z BAD SIGNATURE 401 INVALID_SIGNATURE (signature REDACTED)
login_verify 401 unverified
```

로그인 인증 원문과 세션 원문은 제출하지 않음. 위 감사 로그의 `unverified` 401은 변조 서명 검사 직후 기록임.

### C. 새 질문과 이미 사용한 질문 재사용

```text
2026-12-29T14:53:14.561Z LOGIN CHALLENGES EK43h5SGDPcc… vs aXqWuZvntoXC… different=true
2026-12-29T14:53:14.562Z REGISTER CHALLENGES kJx9As22tF_K… vs 1gAXvJa_Mawa… different=true
2026-12-29T14:57:13.865Z REPLAY 409 CHALLENGE_USED (assertion REDACTED)
login_verify 409 expired_or_replayed_challenge
```

질문 전체/서명/세션값이 아닌 일부 접두부와 거절 코드만 제출.

### D. 양방향 계정 접근 차단

```text
FOREIGN owner-demo -> reviewer-demo: 403 FORBIDDEN_ACCOUNT
OWNER OVERRIDE /api/private?owner=reviewer-demo response.account=owner-demo items=3
2026-12-29T15:11:15.939Z FOREIGN reviewer-demo -> owner-demo: 403 FORBIDDEN_ACCOUNT
2026-12-29T15:11:16.471Z OWNER OVERRIDE /api/private?owner=owner-demo response.account=reviewer-demo items=3
2026-12-29T15:11:16.471Z COUNT before=3 after=3 stable=true
```

**주의:** 현재 `COUNT` 검사는 로그인 계정의 메모 건수를 비교합니다. 과제 C39는 *상대 계정의 메모 건수*가 거절 전후에 같아야 하므로 D1에서 계정별 메모 건수를 거절 전/후 각각 조회해 보강해야 합니다. 관련 소스 위치: `t08/src/worker.js`의 `privateData()`와 `allowedOwner`(`t08/src/auth.js`).

### E. 패스키 2개 등록, 하나 삭제, 남은 키 로그인

- `owner-demo`에 서로 다른 두 Credential ID가 등록됐던 화면과 SQL 조회 기록 확인 (`내 첫 패스키`, `WinHello-02`). 두 키의 등록 날짜와 공개키 미리보기도 표시됨.
- `WinHello-02` 삭제 후 `owner-demo`에 `내 첫 패스키` 한 개 남음.
- 감사 로그: `credential_delete 200 credential_removed` → `login_verify 200 signature_verified`.
- `reviewer-demo`에 별도 패스키 `Reviewer 테스트 패스키`가 등록돼 있고 로그인 및 자기 메모 3개 조회 확인.
- 감사 로그에 삭제 이후 `login_verify 401 unknown_credential`이 있으나, 해당 로그만으로 어떤 Credential ID인지 확정할 수 없음. **C45는 삭제된 인증정보로 실제 로그인 거절을 재현해 별도 증거 확보 필요.**
- 마지막 패스키 삭제 시 서버가 `409 LAST_PASSKEY`를 반환하도록 구현했으며, 브라우저 목록에서는 마지막 1개 삭제 버튼을 비활성화함. **서버에 직접 보낸 최후 키 삭제 409 응답은 별도 확인 필요.**

### F. 로그아웃

- 감사 로그에 `logout 200 session_revoked`가 기록되어 있음.
- **추가 확인 필요:** 로그아웃 *전에 발급된 동일 세션 쿠키*로 `GET /api/private` 재요청 시 **401** 거절(C33). 쿠키 원문은 채팅·소스·제출문에 포함하지 않음.

### G. 등록 요청/서버 공개키 및 취소

- 소스는 브라우저 `attestationObject`, `clientDataJSON` 등 WebAuthn 등록 응답을 서버로 보내며 **개인키 필드가 없음**. 등록된 공개키는 `credentials.public_key`에 보관.
- **추가 확인 필요:** 등록 요청 본문의 *필드명만* 마스킹하여 저장(C23), 실제 공개키 Base64URL 접두부와 설명(C22), 등록 취소 전후 credential 건수 불변 로그(C25).

## ⑤ AI와 내 판단 — 3줄

1. **AI에게 맡긴 일:** 기존 T01 보존 방식 분석, Workers/D1/WebAuthn 소스·테스트 설계, 배포 명령과 보안 검증 기록 정리.
2. **내가 직접 판단한 일:** Windows Hello를 사용해 실제 기기로 패스키를 등록·검증하고, `owner-demo`와 `reviewer-demo` 두 계정으로 양방향 접근제어를 확인했다.
3. **AI 말을 따르지 않은 일:** AI는 두 번째 패스키를 Google 비밀번호 관리자 등 별도 저장소에 만들도록 권했으나, 나는 동일 PC에서 먼저 두 개의 Credential ID를 만드는 방식을 선택해 과제 검증을 진행했다. 다만 PC 분실에 대비한 독립적인 복구 수단은 추가로 필요함을 확인했다.

## ⑥ 아직 못 막은 것

1. 패스키 삭제 후에도 이미 발급한 다른 세션은 자동 폐기되지 않음. 보완: 전체 세션 철회·민감 작업의 재인증.
2. 앱 자체의 요청 속도 제한이 미구현. 보완: Cloudflare Rate Limiting 및 악용 탐지.
3. 두 패스키를 모두 같은 PC에 저장하므로 해당 PC 분실·손상 시 독립적 복구를 보장하지 않음. 보완: 별도 기기 또는 FIDO2 보안 키 등록.
4. 마지막 패스키 삭제는 막았지만 모든 인증 수단을 실제로 잃어버렸을 때의 본인 확인 기반 복구 프로세스는 없음.

## 짧은 확인 방법 — 4줄

1. **어디로 가나요?** 공개 결과물 `https://aleph-t08-passkey-room.hayounsy-pds.workers.dev`의 첫 화면과 `/private/`로 이동합니다.
2. **세 단계 안에 무엇을 하나요?** ① 공개 소개 확인 ② 잠긴 비공개 공간 열기 ③ 비로그인 상태로 `/api/private` 요청.
3. **무엇이 보이면 통과인가요?** 소개 페이지는 자유롭게 열리고, 비공개 내용은 나타나지 않으며 API는 `401`로 거절합니다.
4. **안 될 때 무엇이 보이나요?** 인증 실패 `401`, 다른 계정 접근 `403`, 질문 재사용 `409`, 마지막 패스키 삭제 시도 `409` 등의 안내가 나옵니다.

## 제출 전 확인표

| 기준 | 상태 | 남은 증거 |
|---|---|---|
| C01, C10 | 확인 | Workers HTTPS·공개 홈페이지 200 |
| C02, C03 | 원격 소스 업로드 확인 | 시크릿 창에서 비로그인 공개 여부 확인 필요 |
| C11~C17 | 대부분 확인 | T01 공개 내용 및 잠김 화면 캡처 정리 |
| C18 | **대기** | 비로그인 HTML/JS/응답 본문 검사 |
| C19~C24 | 부분 확인 | 등록 요청 마스킹 및 공개키 접두부 자료 보강 |
| C25 | **대기** | 등록 취소 시 저장 건수 불변 검증 |
| C26~C32 | 확인 | Windows Hello 및 challenge·서명·세션 기록 |
| C33 | **대기** | 로그아웃 전 쿠키를 로그아웃 후 재사용해 401 확인 |
| C34~C38 | 확인 | 인증값 마스킹·비밀번호 없음·두 계정 양방향 403 |
| C39 | **대기** | *상대 계정* 메모 건수의 거절 전·후 비교 |
| C40~C44 | 확인 | 소스의 계정 강제 지정 무시, 두 패스키와 삭제 후 로그인 |
| C45 | **대기** | 특정 삭제 패스키의 인증 401 재현 |
| C46 | 구현 확인 | 최후 패스키 삭제 정책 설명/화면 보관 |
| C47~C53 | 설명서 작성 | 실사용 검증 결과와 미충족 항목을 정직하게 반영 |

**보안 주의:** 초대권 원문, `Cookie` 값, 세션값, 서명/attestation 원문을 공개 문서나 GitHub에 저장하지 않습니다. 과거 채팅에 초대권 원문이 포함돼 있어 사용·만료되지 않은 초대권은 별도 폐기합니다.
