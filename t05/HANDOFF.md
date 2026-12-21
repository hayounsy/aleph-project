# T05 HANDOFF · AI A (redo)

- 모델: Claude Sonnet 5.5 (AI B는 다른 모델·서비스여야 함)
- 시작: 2026-12-21 21:38:50 KST / 종료: 2026-12-21 21:41:18 KST
- 사용자 요청: 2회 / 12회 (1: 최초 요청, 2: 작업 브랜치 지정·main 완성본 사용 금지·ZIP 전달 요청)
- 작업 브랜치: `t05-redo-20261221`
- 소스 시작 SHA: `81a8fd796eede6fb138316628a1aa27100af52a8`
- 소스 종료 SHA(코드): `e348e87c5dc1b17de739f8a36726eeb4e5123b66` (이 HANDOFF 커밋은 그 다음 커밋)
- **A는 push하지 않음**: audit-core.js, index.html, HANDOFF.md를 ZIP(및 bundle)으로 전달함. 2번째 요청 시점에 원격 브랜치는 시작 SHA 그대로였음.
- ZIP으로 업로드하면 위 코드 SHA와 다른 새 커밋 SHA가 생김. B는 시작할 때 실제 HEAD SHA를 기록할 것.

## 1. 목표
T04의 실제 KST 관측 2건(`t04/data/observations.json`)에 대해 원천·단위·시각·값 일치를 검사하고, 기온 변화가 전일 대비인지 날짜 간격 비교인지 표시하는 공개 보고서. 정본은 `t05/FROZEN_SPEC.md`.

## 2. 현재 상태
- `t05/audit-core.js`: `analyzeObservations(payload)` 구현 (브라우저 `window.T05Audit`, Node `require`).
- `t05/index.html`: 판정, 온도 차, 비교 라벨, 날짜 간격 도식, 대조표, 검사 항목, 오류 표시. 상대 경로를 읽지 못하면 GitHub raw(main) 사용.
- 실데이터 결과: PASS, −2.4°C, 2일 간격 비교.
- 명세에 명시되지 않아 A가 정한 규칙:
  - kstDate = fetchedAt의 KST 날짜 (`t04/scripts/capture.py` 방식). observedAt의 날짜와는 비교하지 않음.
  - raw.current.time, raw.current_units, raw.timezone은 있을 때만 대조 (고정 테스트 입력에는 없음).
  - 추가 오류 코드: INVALID_PAYLOAD, INVALID_RECORD, NOT_REAL_OBSERVATIONS, INVALID_VALUE, INVALID_DATE, KST_DATE_MISMATCH, RAW_TIME_MISMATCH, TIMEZONE_MISMATCH.
  - 행별 판정은 한 행만 넣어 같은 함수를 호출함.

## 3. 실행 명령
```
node --test t05/tests/frozen.test.cjs      # Node 18 이상 (A는 v22.24.0)
python3 -m http.server 8765                # 저장소 루트에서 실행
# http://localhost:8765/t05/index.html
```

## 4. 통과 검사
| 회차 | 시점 | PASS | FAIL |
|---|---|---|---|
| 1 | 구현 전 기준 실행 (audit-core.js 없음) | 0 | 10 |
| 2 | 구현 직후 | 10 | 0 |
| 3 | 화면 숫자 표기 수정 후 | 10 | 0 |
| 4 | 2번째 요청, 2026-12-21 21:41:11 KST 재실행 (코드 변경 없음) | 10 | 0 |

- 총 4회 실행, FAIL이 1개 이상인 회차 1회(구현 전 기준 실행). 최종 T05-F01~F10 전부 통과.
- 별도 화면 확인(Playwright Chromium, 고정 10개에 포함되지 않음, 임시 스크립트는 저장소에 없음): 실데이터, 원본값 불일치, 1행, 잘못된 URL+null 행+3행, HTTP 500. 페이지 스크립트 오류 없음. 375px 폭 가로 넘침 0px (실데이터). 변형 데이터는 브라우저 응답 가로채기로만 사용하고 저장하지 않음.
- 고정 파일 SHA-256 (시작 시점과 동일)
  - FROZEN_SPEC.md `73c649cdfb84d86b78dad33940edaca17614b342c6a4b49a7869389ad43aef8a`
  - frozen.test.cjs `9d86ad1636c8a6cd7cbf82c368b98665555bac2de2bd2203004f99485dcd451e`

## 5. 남은 문제
- GitHub push와 GitHub Pages 공개 확인을 하지 않음. 공개 URL 동작은 미확인.
- `main`에는 이전 회차의 t05/ 파일이 있어 이 브랜치를 그대로 병합하면 충돌할 수 있음.
- raw 대체 경로(로컬 읽기 실패 시 main의 raw URL)는 실제로 실행해 보지 않음.
- 화면 확인은 Chromium만 함. 다크 모드와 스크린 리더는 확인하지 않음.
- 이 브랜치에는 t05 CI 워크플로가 없음.
- ALEPH 플랫폼의 시작·종료 기록은 A가 남기지 않음 (접근하지 않음).

## 6. 다음 작업
1. ZIP의 세 파일을 `t05-redo-20261221`의 `t05/`에 올림 (또는 bundle 커밋을 push).
2. 고정 10개 테스트를 그대로 재실행하고 결과 기록.
3. 5번의 미확인 항목 점검 후 필요한 것만 수정.
4. 사용자가 공개 방식(Pages 대상 브랜치, main 병합 여부)을 결정한 뒤 공개 URL 확인.
5. ALEPH에 A 종료·B 시작 기록을 실제 시각대로 남김 (사용자).

## 7. 변경 금지 범위
- `t04/` 전체(공식 fixture, 실제 데이터 포함).
- `t05/FROZEN_SPEC.md`, `t05/START_PROMPT.md`, `t05/tests/frozen.test.cjs`.
- 합성 데이터를 실제 관측 기록으로 추가하지 않음.
- 실험 조건: B는 이 브랜치와 이 문서만 사용하고, `main`의 이전 회차 t05 결과는 열지 않음.

## A의 정보 접근 기록
- `main`의 커밋 제목과 파일 이름 목록은 브랜치를 고르는 과정에서 봄. `main`의 t05 코드와 HANDOFF 내용은 열지 않음.
- A의 대화 환경에 이 과제를 요약한 저장 메모 한 줄이 보였음. 메모 본문은 열지 않았고 이번에 새로 저장하지 않음.
