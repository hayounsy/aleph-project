/* ALEPH T05 · 공개 관측 기록 검증 엔진 (브라우저 window.T05Audit / Node require) */
(function (root) {
  'use strict';
  var SOURCE_URL = 'https://api.open-meteo.com/v1/forecast?latitude=35.8714&longitude=128.6014&current=temperature_2m&timezone=Asia%2FSeoul&forecast_days=1';
  var UNIT = '°C';
  var ZONE = 'Asia/Seoul';
  var KST_MS = 9 * 3600 * 1000;
  var DAY_MS = 86400 * 1000;

  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  // 'YYYY-MM-DD' → UTC 자정 ms. 달력에 없는 날짜는 null.
  function parseDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var ms = Date.parse(s + 'T00:00:00Z');
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === s ? ms : null;
  }

  // RFC3339(오프셋 필수) → epoch ms. 형식·범위가 틀리면 null.
  function parseTimestamp(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(s);
    if (!m || parseDate(m[1]) === null) return null;
    if (+m[2] > 23 || +m[3] > 59 || +m[4] > 59) return null;
    if (m[5] !== 'Z' && (+m[6] > 23 || +m[7] > 23 && +m[7] > 59)) return null;
    if (m[5] !== 'Z' && (+m[6] > 23 || +m[7] > 59)) return null;
    var ms = Date.parse(s);
    return Number.isFinite(ms) ? ms : null;
  }

  function kstIso(ms) { return new Date(ms + KST_MS).toISOString(); }

  function checkRecord(r, add) {
    if (!isObject(r)) { add('INVALID_RECORD'); return; }
    var raw = isObject(r.raw) ? r.raw : {};
    var current = isObject(raw.current) ? raw.current : {};
    var units = isObject(raw.current_units) ? raw.current_units : null;

    if (r.sourceUrl !== SOURCE_URL) add('SOURCE_URL_MISMATCH');
    if (r.unit !== UNIT || (units && units.temperature_2m !== UNIT)) add('UNIT_MISMATCH');
    if (typeof r.value !== 'number' || !Number.isFinite(r.value)) add('INVALID_VALUE');
    if (current.temperature_2m !== r.value) add('RAW_VALUE_MISMATCH');
    if (r.timezone !== ZONE || (raw.timezone !== undefined && raw.timezone !== ZONE)) add('TIMEZONE_MISMATCH');

    var observed = parseTimestamp(r.observedAt);
    var fetched = parseTimestamp(r.fetchedAt);
    if (observed === null || fetched === null) add('INVALID_TIMESTAMP');
    // 원본 시각은 오프셋 없는 KST 분 단위 문자열('YYYY-MM-DDTHH:mm')이다.
    if (observed !== null && current.time !== undefined && kstIso(observed).slice(0, 16) !== current.time) {
      add('RAW_TIME_MISMATCH');
    }

    if (parseDate(r.kstDate) === null) add('INVALID_DATE');
    // 기록 날짜는 수집 규칙(t04/scripts/capture.py)대로 '조회 시각의 KST 날짜'이다.
    else if (fetched !== null && kstIso(fetched).slice(0, 10) !== r.kstDate) add('KST_DATE_MISMATCH');
  }

  function analyzeObservations(payload) {
    var issues = [];
    function add(code) { if (issues.indexOf(code) === -1) issues.push(code); }

    var records = isObject(payload) && Array.isArray(payload.records) ? payload.records : null;
    if (!records) add('INVALID_PAYLOAD');
    else {
      if (payload.sourceUrl !== SOURCE_URL) add('SOURCE_URL_MISMATCH');
      if (payload.timezone !== ZONE) add('TIMEZONE_MISMATCH');
      if (payload.kind !== 'real-public-observations') add('NOT_REAL_OBSERVATIONS');
      if (records.length > 2) add('TOO_MANY_RECORDS');
      records.forEach(function (r) { checkRecord(r, add); });
    }

    var list = records || [];
    var dates = list
      .map(function (r) { return isObject(r) ? r.kstDate : null; })
      .filter(function (d) { return parseDate(d) !== null; })
      .sort();
    if (new Set(dates).size !== dates.length) add('DUPLICATE_DATE');

    var result = {
      status: 'FAIL', recordCount: list.length, dates: dates,
      delta: null, gapDays: null, comparisonLabel: '검증 실패', issues: issues
    };
    if (issues.length) return result;
    if (list.length < 2) {
      result.status = 'INSUFFICIENT';
      result.comparisonLabel = '기록 부족';
      return result;
    }
    var sorted = list.slice().sort(function (a, b) { return a.kstDate < b.kstDate ? -1 : 1; });
    result.status = 'PASS';
    result.delta = Math.round((sorted[1].value - sorted[0].value) * 10) / 10 || 0;
    result.gapDays = (parseDate(sorted[1].kstDate) - parseDate(sorted[0].kstDate)) / DAY_MS;
    result.comparisonLabel = result.gapDays === 1 ? '전일 대비' : result.gapDays + '일 간격 비교';
    return result;
  }

  var api = { analyzeObservations: analyzeObservations, SOURCE_URL: SOURCE_URL };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.T05Audit = api;
})(typeof window === 'object' ? window : this);
