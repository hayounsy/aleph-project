# DAYMARK — ALEPH Studio T04

**결과물:** https://hayounsy.github.io/aleph-project/t04/

**실제 공개 소스:** Open-Meteo Forecast API의 current.temperature_2m (대구 고정 좌표, 모델 기반 현재 2m 기온)

- 실제 API URL: https://api.open-meteo.com/v1/forecast?latitude=35.8714&longitude=128.6014&current=temperature_2m&timezone=Asia%2FSeoul&forecast_days=1
- 값 단위: °C
- 데이터 기준시각: 원본 current.time과 utc_offset_seconds에서 만든 RFC3339 (Asia/Seoul)
- 조회 시각: 요청 성공 당시의 UTC ISO8601 시각
- 기록 날짜: Asia/Seoul 기준 날짜
- 로그인, API 키, 유료 서비스, 개인정보 없음

## 구현 구성

- index.html, style.css, app.js: 실제 API 조회, 자동 초기 요청, 현재값·단위·출처·출처시각·조회시각·시간대 표시, 장애 분류 및 마지막 정상값 유지, CSV·JSON 내보내기.
- data/observations.json: 실제 날짜별 공개 기록. GitHub Actions는 같은 날짜 한 행만 보존하고, 서로 다른 실제 KST 날짜 **정확히 2건까지만** 추가해 C22 평가용 기록을 고정합니다.
- scripts/capture.py: Python 표준 라이브러리로 원본 API에 HTTPS 조회하여 실제 현재 KST 날짜를 저장. **합성/미래 날짜 생성 금지**.
- .github/workflows/t04-daymark.yml: 신규 파일 push/수동/매일 04:37 UTC(13:37 KST) 실행. GitHub가 실행시각을 지연하거나 실행하지 않을 수 있음.
- 공개 화면은 GitHub의 최신 raw 기록을 우선 불러오고 GitHub Pages 정적 파일을 예비경로로 사용. 개인 브라우저의 추가 관측값은 localStorage에 저장.
- 같은 실제 KST 날짜는 공개 데이터에 1행만 유지. 사용자의 브라우저에서는 첫 기록과 최신 정상조회값을 별도로 보존해 조회 과정을 비교할 수 있음.
- 다섯 장애의 자체 시뮬레이션은 실제 날짜 기록에 영향을 미치지 않음.

## ALEPH 공식 원본 fixture — 변경 없이 보관

fixtures/aleph-t04/t04-real-information-board-public-v1/에 공개 패키지의 파일 원문을 보관합니다. 별도로 내려받은 공식 README, 계약, 자산 목록은 fixtures/aleph-t04/upstream-*에 원문 그대로 추가했습니다.

- 출처: https://aleph-omega.vercel.app/assets/studio-task-assets/t04-real-information-board/t04-real-information-board-public-v1.zip
- SHA-256 원본 대조: asset-manifest.json 기준 **17/17 일치**.
- 브라우저 replay.js는 실제 데이터와 분리된 합성 상태만 리셋·재생합니다.
- 공식 검증: 동일 KST 날짜 3회 갱신, D1→D2(+15), 지연, 401, 429, 오프라인, 스키마 오류, 오류 후 recover-d2 **8/8 PASS**.
- GitHub Actions 실검사 결과: evidence/official-fixture-test-results.json.
- 고정 ZIP과 파일별 해시 기록: evidence/fixture-source-report.json.

합성 fixture 날짜인 2026-08-24, 2026-08-25는 **실제 일별 기록이 아닙니다.** 공식 판정 계약 2.0의 실제 KST 날짜·봉인 영수증 2건을 대체하지 않습니다.

## 실제 날짜 2건 확인 방법 — ALEPH 플랫폼 기록 필수

2026-12-15 첫 번째 공개 수집이 GitHub Actions에서 성공했습니다. data/observations.json에 실제 공개 원본과 저장값이 포함됩니다. **이 정보를 ALEPH 과제의 '과정 기록 · 실제 공개 원천 기록' 양식에 12월 15일에 기록**해 주세요.

- 실제 공개 원천 URL: 위 Open-Meteo API URL
- 원천의 관측 시각 (KST 포함): 2026-12-15T13:45:00+09:00
- 정규화 값: 8.4
- 단위: °C

다음 실제 KST 날짜(예: 2026-12-16)에 수집된 두 번째 공개 기록을 data/observations.json에서 확인하고, **같은 ALEPH 과정 기록을 다시 제출**해야 합니다. 이렇게 생성된 서로 다른 날짜의 플랫폼 서버 영수증이 최종 C22~C24 판정에 사용됩니다. ZIP fixture는 영수증을 대신하지 않습니다.

**주의:** GitHub Actions가 다음 날짜 데이터를 실제로 저장했는지 확인해야 합니다. 자동 수집은 예정되어 있지만 성공을 보장하지 않으므로 Actions 실행 결과를 확인하세요. 실제 데이터가 없으면 임의로 생성하지 마세요.

## 제출란 안내

- 결과물 URL: https://hayounsy.github.io/aleph-project/t04/
- 소스 URL: 40자리 커밋 SHA 고정 URL을 사용하세요.
- 짧은 확인 4줄은 ① 접속 위치 ② 3단계 이내 수행 절차 ③ 통과 시 ④ 실패 시 안내를 분리합니다.
- AI와 내 판단은 실제 구현·선택·거절 여부만 작성합니다.
- 실제 날짜 2건/플랫폼 봉인 영수증 2건을 확인하기 전에는 C22~C24를 완료로 표시하지 않습니다.
