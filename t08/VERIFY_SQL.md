# T08 D1 검증용 SQL — 절대 토큰 원문 조회/제출 금지

아래 SQL은 실제 D1 배포 뒤 `npx wrangler d1 execute aleph-t08 --remote --command "..."`로 조회합니다. 화면 캡처에는 공개키 접두부만 사용하고, 초대권 해시·세션 토큰 해시·서명·질문 전체를 공개하지 않습니다.

```sql
-- 계정마다 패스키 개수와 등록일(서버 초 기준), 이름, 저장위치, 공개키 앞부분
SELECT account_id, name, storage_label, datetime(created_at,'unixepoch') AS registered_at,
       substr(public_key,1,24) || '…' AS public_key_preview
FROM credentials ORDER BY account_id, created_at;

-- 등록/로그인 질문 앞 12자 및 사용 여부: 실제 질문 원문은 절대 제출하지 않음
SELECT purpose, substr(challenge,1,12) || '…' AS challenge_preview,
       datetime(created_at,'unixepoch') AS created_at, (consumed_at IS NOT NULL) AS consumed
FROM challenges ORDER BY created_at DESC LIMIT 30;

-- 가상 계정별 비공개 데이터 건수: 본문 공개 없이 검증
SELECT account_id, COUNT(*) AS items FROM private_notes GROUP BY account_id;

-- 성공/거절 상태: 세션·토큰·원문 인증 정보 없이 이벤트만 조회
SELECT action, status, account_id, reason, datetime(created_at,'unixepoch') AS occurred_at
FROM audit_events ORDER BY created_at DESC LIMIT 40;
```

> `public_key`는 Credential Public Key를 Base64URL로 인코딩한 것으로 **공개키**입니다. 이것으로 서명 검증을 수행하며 개인키는 D1에 저장되지 않습니다.
