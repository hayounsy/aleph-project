# ALEPH T08 — 제출 보고서 초안

> **작성 상태: 미완료/사전 준비.** 아래 [실제 확인 후 기입]을 채워야 제출할 수 있습니다. 추정 HTTP 로그·가짜 패스키·성공 캡처를 만들어 내지 않습니다.
>
> 사용한 모든 데이터는 T08 검증을 위해 만든 **가상 정보**입니다. 실제 연락처, 주민등록번호, 신분증 번호, 암호, 세션, 초대권은 포함하지 않습니다.

## 제출 URL

- 공개 결과물 HTTPS: **[실제 Cloudflare Workers 배포 URL]** — 시크릿 창에서 공개 T01 내용 유지 확인 후 기입
- 공개 소스 HTTPS: `https://github.com/hayounsy/aleph-project/tree/main/t08` — **[소스 업로드 후 URL과 커밋 확인]**
- 공개 페이지는 심사자의 가입·로그인 없이 열리며, 심사자는 비공개 기록을 열지 않습니다.

## 인증 구현 설명서 (여섯 항목)

### ① 무엇으로 붙였나

- 구현 분류: **라이브러리 사용** (직접 암호 검증 구현 아님 / 인증 SaaS 사용 아님).
- 인증: WebAuthn/FIDO2 및 `@simplewebauthn/server@13.3.0`; 브라우저의 `navigator.credentials.create()` / `navigator.credentials.get()`.
- API: Cloudflare Workers; D1에 사용자·공개키·질문·세션 해시·가상 메모를 분리 저장.
- 인증 후 유지: `Secure`, `HttpOnly`, `SameSite=Strict` 세션 쿠키. DB는 쿠키 원문이 아닌 토큰의 SHA-256 해시 보관, 로그아웃 시 DB 폐기.
- 저장한 패스키 실제 위치: **[Windows Hello / Google 비밀번호 관리자 / Apple 암호 / FIDO2 보안 키 등 실제 선택 확인]**.

### ② 왜 그걸 골랐나

- 기존 T01은 정적 GitHub Pages이므로 화면에서 숨기기만 하면 네트워크·소스에 비공개 본문이 남습니다.
- Workers 정적 에셋에 기존 T01 파일을 보존하고 D1의 서버 인증 후에만 비공개 데이터를 반환하도록 구조를 변경했습니다.
- WebAuthn 검증은 검증된 라이브러리에 맡기고, 계정 분리·일회성·세션 만료·삭제 정책을 서버에서 다룹니다.
- 공개키 암호 방식이므로 서버가 사용자 개인키를 보관하거나 비밀번호를 받을 이유가 없습니다.

### ③ 어디를 어떻게 고쳤나

- `t08/scripts/build-public.mjs`: 원본 T01 HTML/CSS/JS와 이미지를 보존해 Cloudflare 배포물 구성. 새 공개 잠금 안내만 추가.
- `t08/public-extra/private/index.html`, `private.js`, `private.css`: 잠금 화면, 등록·로그인 버튼, 패스키 목록, 가상 자료 표시, 검증 기록.
- **등록:** `t08/src/worker.js` 함수 `registrationOptions` → 서버 난수 challenge D1 보관; `registrationVerify` → WebAuthn 검증 후 공개키/ID/카운터/이름/등록일 저장. 브라우저 `register` → `navigator.credentials.create`.
- **로그인:** `t08/src/worker.js`의 `loginOptions`, `loginVerify` → 새 challenge 발급·원자적 소모·서버 저장 공개키 서명 검증 후 쿠키 발급. 브라우저 `login` → `navigator.credentials.get`.
- **로그아웃:** `t08/src/worker.js` `logout` → 세션 폐기와 쿠키 만료. 브라우저 `logout`.
- **비공개 자료 조회:** `t08/src/worker.js` `privateData` → `session()`으로 서버 세션 확인 후 **무조건 현재 세션의 계정 ID**로 D1 조회. 다른 계정 경로는 403.
- **기기 분실 대응:** `listCredentials`, `deleteCredential` → 이름·날짜·공개키 표시, 소유권 체크, 최후 패스키 삭제 방지.
- **DB:** `t08/migrations/0001_init.sql`. 2개 가상 계정과 각 3개 가상 메모는 `t08/scripts/create-invites.mjs`로 생성하며, 초대권 원문은 D1에 저장하지 않고 해시로 확인합니다.

### ④ 안 열리는 것을 확인한 기록

**A. 비로그인 직접 주소 접근 — 서버 401**

```
[실제 확인 후 기입]
GET /api/private
HTTP 401 {"code":"UNAUTHORIZED", ...}
GET /private/  -> HTTP 200 / 화면에 잠긴 안내만 표시
View source -> 비공개 메모 원문 없음
인증된 세션에서 GET /api/private -> HTTP 200 / items 3건
```

**B. 서로 다른 계정 접근 — 서버 403 (양방향) / 건수 불변**

```
[실제 확인 후 기입]
owner-demo 세션: GET /api/private/reviewer-demo -> HTTP 403 FORBIDDEN_ACCOUNT
owner-demo 세션: GET /api/private?owner=reviewer-demo -> HTTP 200 account=owner-demo
reviewer-demo 세션: GET /api/private/owner-demo -> HTTP 403 FORBIDDEN_ACCOUNT
reviewer-demo 세션: GET /api/private?owner=owner-demo -> HTTP 200 account=reviewer-demo
owner-demo 비공개 건수: 이전 [   ] / 이후 [   ] (동일해야 함)
reviewer-demo 비공개 건수: 이전 [   ] / 이후 [   ] (동일해야 함)
인증된 각자 세션의 GET /api/private -> HTTP 200, 다른 내용 3건씩
```

**C. 이미 쓴 질문 재사용과 서명 변조 — 서버 409 / 401**

```
[실제 확인 후 기입]
등록 질문 A: [앞 12자]... / B: [앞 12자]... / 서로 다름 [ ]
로그인 질문 A: [앞 12자]... / B: [앞 12자]... / 서로 다름 [ ]
유효한 새 질문으로 로그인 -> HTTP 200 verified=true (요청 서명·세션 비공개)
동일 flowId와 동일 서명 재전송 -> HTTP 409 CHALLENGE_USED
새 질문으로 서명 변조 전송 -> HTTP 401 INVALID_SIGNATURE
```

**D. 패스키 삭제 후 로그인과 로그아웃 — 성공·실패**

```
[실제 확인 후 기입]
등록 패스키: [실제 이름/등록일/위치/공개키 앞 24자] 및 [두 번째 정보]
패스키 2개 상태에서 첫 번째 삭제 -> HTTP 200
남은 패스키로 로그인 -> HTTP 200 verified=true
삭제한 패스키로 로그인 -> HTTP 401 UNKNOWN_PASSKEY
최후 패스키 삭제 시도 -> HTTP 409 LAST_PASSKEY (UI에서는 버튼 비활성화)
기존 세션으로 GET /api/private -> HTTP 200
POST /api/logout -> HTTP 200
로그아웃 **이전** 쿠키를 재전송한 GET /api/private -> HTTP 401 (쿠키 값 REDACTED)
```

등록 본문에서 확인할 필드(실제 값은 표시하지 않음):

```json
{
  "flowId": "<REDACTED>",
  "name": "내 첫 패스키",
  "storageLabel": "<ACTUAL_PROVIDER>",
  "response": {
    "id": "<CREDENTIAL_ID_REDACTED>",
    "response": {
      "clientDataJSON": "<REDACTED>",
      "attestationObject": "<REDACTED>",
      "transports": []
    }
  }
}
```

개인키 항목이 없고, 서버의 `credentials.public_key`는 공개키의 Base64URL 인코딩 문자열입니다. **[실제 DB에 저장된 공개키 앞 24자 입력]**. 공개키는 비밀번호나 개인키가 아닙니다. 사용자 개인키는 WebAuthn 인증장치/패스키 제공업체가 관리하며 서버가 받지 않습니다. 등록 창 중도 취소 시 `POST /api/register/cancel`로 미사용 challenge 삭제, `registrationVerify` 미호출, 저장 credential 건수 불변 **[실제 캡처]**.

### ⑤ AI와 나

- **AI에게 맡긴 일:** 기존 T01 정적 구조 분석, Worker+D1 인증 서버·패스키 화면·테스트·증거 템플릿 작성.
- **내가 직접 판단한 일:** **[실제 선택: 패스키 보관 위치, 두 등록 기기의 조합, 가상 메모 항목, 공개 소개 범위, 배포·검증 결과]**.
- **AI 말을 따르지 않은 일:** **[아직 결정하지 않음. 실제로 제안을 채택하지 않았다면 해당 제안과 다른 판단 및 근거 입력. 없었다면 모든 제안을 실제 검증해 적합하다고 판단한 이유 기입.]**

### ⑥ 아직 못 막은 것

- 패스키를 삭제해도 **기존에 발급된 세션은 로그아웃 또는 8시간 만료 전까지 여전히 유효**합니다. 새 패스키 추가/삭제에 최근 인증 확인도 요구하지 않습니다. 세션 전체 철회 / 민감 작업 재인증이 아직 없습니다.
- 다량의 로그인 질문 요청에 대한 **별도 요청 속도 제한/봇 방어**가 없습니다. 기본 플랫폼 보호 외에 애플리케이션 수준 제한은 추가해야 합니다.
- 마지막 키 삭제는 막지만 두 기기를 모두 잃은 경우 **자동 복구 절차가 없습니다**. 운영자가 별도로 신원을 확인한 뒤 인증 수단을 재설정하고 초대권을 발급해야 합니다.

## 짧은 확인 방법 — 4줄

1. **어디로 가나요:** [실제 HTTPS Workers 공개 URL], 첫 화면의 **패스키 전용 공간 열기**로 이동합니다.
2. **세 단계 안에 무엇을 하나요:** ① 공개 소개 화면 확인 → ② `/private/` 잠긴 안내 확인 → ③ 시크릿 창에서 `/api/private` 요청해 401 확인.
3. **무엇이 보이면 통과인가요:** 공개 소개는 인증 없이 열리고, 비공개 내용은 보이지 않으며 직접 API 응답은 HTTP 401입니다.
4. **안 될 때는 무엇이 보이나요:** 인증 실패 401, 다른 계정 요청 403, 질문 재사용 409, 마지막 패스키 삭제 409와 안내 문구가 보입니다.

## 완주 체크리스트

**의미:** `코드 구현`은 검증 전 상태입니다. `현장 확인 필요`는 실제 계정·기기·서버·증거가 없으면 통과를 주장할 수 없습니다.

| 기준 | 현재 상태 | 검증할 증거 |
|---|---|---|
| C01,C02,C03 | **현장 확인 필요** | Workers HTTPS 배포 결과, GitHub HTTPS 소스 공개, 새 시크릿 창 |
| C10,C11,C12 | 코드 구현 / 현장 확인 필요 | T01 공개 첫 화면 유지, 가상 데이터만 사용 |
| C13,C14,C15 | 코드 구현 / 현장 확인 필요 | 잠금 화면 / 인증 후 가상 메모 세 개 이상 |
| C16,C17,C18 | 코드 구현 / 현장 확인 필요 | 미인증 API 401, 페이지 HTML/JS·응답 본문에 비공개 본문 없음 |
| C19,C20 | 코드 구현 / 현장 확인 필요 | D1 등록 challenge, 등록 옵션 2회 상이한 값 |
| C21,C22,C23 | 코드 구현 / 현장 확인 필요 | D1 public_key, 실제 등록 본문 필드와 개인키 부재 |
| C24,C25,C26 | 코드 구현 / 현장 확인 필요 | 이름·보관 위치 목록, 등록 취소 전후 DB 동일 |
| C27,C28,C29,C30,C31 | 코드 구현 / 현장 확인 필요 | 매번 다른 인증 challenge, 서명 성공 200 / 실패 401 / 재사용 409 |
| C32,C33,C34,C35 | 코드 구현 / 현장 확인 필요 | 세션 기반, 로그아웃 전후 동일 쿠키 재시도 401, 값 마스킹, 비밀번호 없음 |
| C36,C37,C38,C39,C40,C41 | 코드 구현 / 현장 확인 필요 | 두 계정 양방향 403, 건수 불변, owner 무시, `privateData` 소스 |
| C42,C43,C44,C45,C46 | 코드 구현 / 현장 확인 필요 | 패스키 2개·등록 날짜, 삭제 후 성공/실패, 마지막 키 정책 |
| C47,C48,C49,C50,C51 | 문서 초안 / 현장 확인 필요 | 인증 설명 6개, 4가지 실제 요청/응답, 미해결점 |
| C52,C53 | 문서 초안 / 사용자 판단 필요 | 4줄 확인 방법, AI와 내 판단 3줄 |

## 제출 전 필수 위생 검사

- [ ] 제출 URL 2개 모두 HTTPS, 로그인·초대·CAPTCHA 없이 열림
- [ ] T01 원본 내용 유지 / `/private/`는 누구나 '잠긴 안내'만 열 수 있음
- [ ] 소스 및 제출문에서 `invite=`, `Cookie:`, `Authorization:`, 세션·서명 원문·실제 개인정보 제거
- [ ] 패스키 2개와 가상 계정 2개를 **실제 기기**로 등록/검증
- [ ] 각 계정 가상 메모 3건 이상의 서로 다른 본문 확인
- [ ] 성공/거절 쌍 4종 실제 HTTP 상태 증빙 / 시크릿 창 확인
- [ ] AI와 내 판단에서 사용자 판단을 실제 작업 기준으로 완성
