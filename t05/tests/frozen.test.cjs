'use strict';
/* FROZEN FOR ALEPH T05 — do not edit after AI A start. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const SOURCE='https://api.open-meteo.com/v1/forecast?latitude=35.8714&longitude=128.6014&current=temperature_2m&timezone=Asia%2FSeoul&forecast_days=1';
const r15={kstDate:'2026-12-15',value:8.4,unit:'°C',observedAt:'2026-12-15T13:45:00+09:00',fetchedAt:'2026-12-15T04:47:44+00:00',sourceUrl:SOURCE,timezone:'Asia/Seoul',raw:{current:{temperature_2m:8.4}}};
const r17={kstDate:'2026-12-17',value:6.0,unit:'°C',observedAt:'2026-12-17T00:30:00+09:00',fetchedAt:'2026-12-16T15:37:02+00:00',sourceUrl:SOURCE,timezone:'Asia/Seoul',raw:{current:{temperature_2m:6.0}}};
const r16={kstDate:'2026-12-16',value:9.9,unit:'°C',observedAt:'2026-12-16T13:30:00+09:00',fetchedAt:'2026-12-16T04:32:00+00:00',sourceUrl:SOURCE,timezone:'Asia/Seoul',raw:{current:{temperature_2m:9.9}}};
const payload=records=>({schemaVersion:1,kind:'real-public-observations',timezone:'Asia/Seoul',sourceUrl:SOURCE,records});
const clone=o=>JSON.parse(JSON.stringify(o));
const audit=records=>{
 const mod=require(path.join(__dirname,'..','audit-core.js'));
 assert.equal(typeof mod.analyzeObservations,'function','Public audit function missing');
 return mod.analyzeObservations(payload(records));
};
const requireStatus=(r,status)=>{assert.equal(r.status,status);assert.ok(Array.isArray(r.issues));};
test('T05-F01 · 실제 두 날짜 입력 → PASS, -2.4°C, 2일 간격',()=>{
 const r=audit([clone(r15),clone(r17)]);requireStatus(r,'PASS');
 assert.equal(r.recordCount,2);assert.deepEqual(r.dates,['2026-12-15','2026-12-17']);assert.equal(r.delta,-2.4);assert.equal(r.gapDays,2);assert.equal(r.comparisonLabel,'2일 간격 비교');assert.deepEqual(r.issues,[]);
});
test('T05-F02 · 연속 KST 날짜 입력 → PASS, +1.5°C, 전일 대비',()=>{
 const r=audit([clone(r15),clone(r16)]);requireStatus(r,'PASS');
 assert.equal(r.delta,1.5);assert.equal(r.gapDays,1);assert.equal(r.comparisonLabel,'전일 대비');
});
test('T05-F03 · 날짜 역순 입력 → 날짜 정렬 및 같은 결과',()=>{
 const r=audit([clone(r17),clone(r15)]);requireStatus(r,'PASS');
 assert.deepEqual(r.dates,['2026-12-15','2026-12-17']);assert.equal(r.delta,-2.4);assert.equal(r.gapDays,2);
});
test('T05-F04 · 동일 날짜 두 행 입력 → DUPLICATE_DATE',()=>{
 const duplicate={...clone(r15),value:9.0,raw:{current:{temperature_2m:9.0}}};
 const r=audit([clone(r15),duplicate]);requireStatus(r,'FAIL');assert.ok(r.issues.includes('DUPLICATE_DATE'));assert.equal(r.delta,null);
});
test('T05-F05 · 저장값과 원본 기온 불일치 → RAW_VALUE_MISMATCH',()=>{
 const changed=clone(r15);changed.raw.current.temperature_2m=9.0;
 const r=audit([changed,clone(r17)]);requireStatus(r,'FAIL');assert.ok(r.issues.includes('RAW_VALUE_MISMATCH'));assert.equal(r.delta,null);
});
test('T05-F06 · 외부 공개 원천 URL 변경 → SOURCE_URL_MISMATCH',()=>{
 const changed=clone(r17);changed.sourceUrl='https://example.com/different';
 const r=audit([clone(r15),changed]);requireStatus(r,'FAIL');assert.ok(r.issues.includes('SOURCE_URL_MISMATCH'));
});
test('T05-F07 · 단위 °F 입력 → UNIT_MISMATCH',()=>{
 const changed=clone(r17);changed.unit='°F';
 const r=audit([clone(r15),changed]);requireStatus(r,'FAIL');assert.ok(r.issues.includes('UNIT_MISMATCH'));
});
test('T05-F08 · 관측 시각이 비정상 → INVALID_TIMESTAMP',()=>{
 const changed=clone(r15);changed.observedAt='yesterday';
 const r=audit([changed,clone(r17)]);requireStatus(r,'FAIL');assert.ok(r.issues.includes('INVALID_TIMESTAMP'));
});
test('T05-F09 · 실제 기록 1행만 → INSUFFICIENT, 기록 부족',()=>{
 const r=audit([clone(r15)]);requireStatus(r,'INSUFFICIENT');
 assert.equal(r.recordCount,1);assert.equal(r.delta,null);assert.equal(r.gapDays,null);assert.equal(r.comparisonLabel,'기록 부족');assert.deepEqual(r.issues,[]);
});
test('T05-F10 · 서로 다른 날짜 3행 → TOO_MANY_RECORDS',()=>{
 const r=audit([clone(r15),clone(r16),clone(r17)]);requireStatus(r,'FAIL');assert.ok(r.issues.includes('TOO_MANY_RECORDS'));assert.equal(r.delta,null);
});
