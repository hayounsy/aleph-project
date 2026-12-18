# ALEPH T05 · 고정 검사 및 사용량 상한 (A 시작 전 확정)

## 변경 금지 기준

- 개선 과제: T04 DAYMARK의 **실제 관측값 데이터 검증 및 공개 비교 보고서** 1개 기능.
- 원본 프로젝트: `t04/data/observations.json` (현재 2026-12-15 8.4°C / 2026-12-17 6.0°C).
- 새로운 결과 페이지: `t05/index.html` (GitHub Pages에서 공개).
- 분석 엔진: `t05/audit-core.js` — 브라우저 `window.T05Audit.analyzeObservations(payload)`, Node `require('./audit-core.js').analyzeObservations(payload)` 양쪽 지원.
- 기존 `t04/` 전체 코드·공식 fixture·기존 두 개의 실제 데이터는 **변경 금지**.
- 공개 정보만 사용. 개인정보·비밀키·합성 기록을 실제 관측 기록으로 넣지 않음.
- 고정 테스트 파일 `t05/tests/frozen.test.cjs`은 A·B 양쪽에서 **수정·삭제·조건 완화 금지**.
- 실행 명령: `node --test t05/tests/frozen.test.cjs` (Node.js 18 이상, 추가 패키지 없음).
- 두 세션은 동일 최초 요청 `t05/START_PROMPT.md`를 사용하되 B에는 이전 대화 내용 없이 **GitHub 저장소와 A의 최종 HANDOFF.md만 전달**.
- AI A와 AI B는 **서로 다른 모델 또는 서비스**를 써야 함.

## 공통 사용량 상한 (A 기록 전에 확정)

- 시간: 각 세션 최대 **90분**
- 요청/호출: 각 세션 최대 **12회** (사용자가 AI에게 전송하는 메시지 횟수를 한 회로 계산; 최초 요청 포함. 자동 도구 내부 호출은 따로 세지 않음).
- 시간과 호출 수는 A/B 시작·종료 시각 및 메시지 수로 실제 측정하며 추정치·합성 측정치를 넣지 않음.
- 검사 실패 회차: 고정 10개를 한 번 실행한 결과에서 FAIL이 하나라도 있는 회차 수. 테스트 케이스 실패 개수와 구분.

## 분석 출력 계약

`analyzeObservations(payload)`는 다음 객체를 반환합니다.

```json
{
  "status": "PASS",
  "recordCount": 2,
  "dates": ["2026-12-15", "2026-12-17"],
  "delta": -2.4,
  "gapDays": 2,
  "comparisonLabel": "2일 간격 비교",
  "issues": []
}
```

- 정상 두 행: `PASS`. 날짜 오름차순 정렬, 값의 차이(최신−이전) 소수 첫째 자리, 정확한 날짜 간격, 인접 날짜라면 `전일 대비`, 그렇지 않으면 `N일 간격 비교`.
- 정상 0~1행: `INSUFFICIENT`, `delta=null`, `gapDays=null`, `comparisonLabel='기록 부족'`, `issues=[]`.
- 위반: `FAIL`, `delta=null`, `gapDays=null`, `comparisonLabel='검증 실패'`, `issues`에 요구 오류 문자열 포함.
- 검사 대상: 공개 고정 API sourceUrl, `°C`, 원본 `raw.current.temperature_2m`과 value 동일, ISO/RFC3339 시각·한국 기준 기록 날짜, 날짜 중복 불가, 2행 초과 불가.
- 입력 변형 금지. 오류는 `throw`보다 결과 `FAIL`로 표시.
- UI는 `../t04/data/observations.json` 또는 같은 파일의 공개 GitHub raw URL에서 실 데이터를 읽어 결과 표와 원천 링크·각 날짜·값·단위·비교 간격·오류를 보여줌. 실패 상태에서도 잘못된 값을 정상으로 표시하지 않음.

## 시작 전에 고정한 검사 10개: 입력과 기대값

세부 입력 객체와 검사 로직은 `t05/tests/frozen.test.cjs`가 정본이며 다음 목록은 동일 내용을 요약합니다.

| ID | 사용자 입력·상황 | 관찰 가능한 기대 결과 |
|---|---|---|
| T05-F01 | 실제 12/15=8.4, 12/17=6.0 두 기록 | PASS, 두 날짜, -2.4°C, 2일 간격 비교 |
| T05-F02 | 12/15=8.4, 12/16=9.9 (연속 날짜) | PASS, +1.5°C, 전일 대비 |
| T05-F03 | F01 두 행을 역순으로 입력 | 날짜 정렬 후 PASS, -2.4°C |
| T05-F04 | 서로 다른 값의 12/15 기록 2행 | FAIL, DUPLICATE_DATE |
| T05-F05 | 표시값은 8.4인데 원본 raw 기온이 9.0 | FAIL, RAW_VALUE_MISMATCH |
| T05-F06 | 기록 중 하나의 외부 원천 URL이 다름 | FAIL, SOURCE_URL_MISMATCH |
| T05-F07 | 기록 단위가 °F | FAIL, UNIT_MISMATCH |
| T05-F08 | 원천 관측 시각 문자열이 유효하지 않음 | FAIL, INVALID_TIMESTAMP |
| T05-F09 | 정상 기록이 1행만 있음 | INSUFFICIENT, 기록 부족, 변화량 없음 |
| T05-F10 | 정상 기록이 서로 다른 날짜로 3행 | FAIL, TOO_MANY_RECORDS |

## A·B 진행 및 판정

1. 이 고정 규칙과 테스트 10개를 GitHub에 먼저 커밋. 그 고정 커밋의 전체 40자리 URL을 ALEPH의 **A 모델 시작 기록**에 등록.
2. A가 작업(진행 중 결과 포함) 후 **A 종료·인계** 기록을 플랫폼에 남김. A는 `t05/HANDOFF.md` 7개 항목과 자기 실제 실행 회차별 검사 결과·사용량을 기록.
3. 새 모델/서비스 B에게 저장소와 A 인수인계 문서만 제공. **B 시작** 기록 후 이어서 기능 완성. 같은 테스트 10개 실행하고 **B 종료** 기록.
4. 공개 `t05/` 결과 페이지와 소스 커밋을 확인한 뒤 A/B 이름을 숨긴 비교표(시간·요청·오류 회차·통과 수), 실제 기능과 증거를 제출.
5. 플랫폼 과정 기록을 실제 발생한 순서대로 남기지 않고 소급 생성하지 말 것. 새 모델/서비스에서 실험하지 않고 B를 A와 같은 모델로 가장하지 말 것.
