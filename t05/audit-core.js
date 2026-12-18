'use strict';
/* ALEPH T05 · 공개 관측 데이터 검증·비교 엔진 (외부 의존성 없음)
 * Node:    require('./audit-core.js').analyzeObservations(payload)
 * Browser: window.T05Audit.analyzeObservations(payload)
 * 입력은 변형하지 않으며, 오류는 throw 대신 status 'FAIL' 결과로 반환한다. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.T05Audit = api;
}(typeof self !== 'undefined' ? self : this, function () {
  const SOURCE_URL = 'https://api.open-meteo.com/v1/forecast?latitude=35.8714&longitude=128.6014&current=temperature_2m&timezone=Asia%2FSeoul&forecast_days=1';
  const UNIT = '°C';
  const TZ = 'Asia/Seoul';
  const KST_OFFSET_MIN = 540;
  const MAX_RECORDS = 2;
  const DAY_MS = 86400000;
  const RFC3339 = /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/;
  const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const round1 = n => { const r = Math.round(n * 10) / 10; return Object.is(r, -0) ? 0 : r; };

  function parseCalendarDate(s) { // 'YYYY-MM-DD' → UTC 자정 ms, 불가능한 날짜는 null
    const m = typeof s === 'string' && DATE_RE.exec(s);
    if (!m) return null;
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    const t = Date.UTC(y, mo - 1, d);
    const c = new Date(t);
    return c.getUTCFullYear() === y && c.getUTCMonth() === mo - 1 && c.getUTCDate() === d ? t : null;
  }

  function parseTimestamp(s) { // RFC3339/ISO 시각 → UTC ms, 형식·범위 오류는 null
    const m = typeof s === 'string' && RFC3339.exec(s);
    if (!m) return null;
    if (parseCalendarDate(`${m[1]}-${m[2]}-${m[3]}`) === null) return null;
    const hh = +m[4], mi = +m[5], ss = +m[6];
    if (hh > 23 || mi > 59 || ss > 60) return null;
    let offMin = 0;
    if (!/^[Zz]$/.test(m[8])) {
      const om = /^([+-])(\d{2}):(\d{2})$/.exec(m[8]);
      if (+om[2] > 23 || +om[3] > 59) return null;
      offMin = (om[1] === '-' ? -1 : 1) * (+om[2] * 60 + +om[3]);
    }
    const local = Date.UTC(+m[1], +m[2] - 1, +m[3], hh, mi, Math.min(ss, 59));
    return local - offMin * 60000;
  }

  function kstDateOf(utcMs) {
    const d = new Date(utcMs + KST_OFFSET_MIN * 60000);
    const p = n => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  }

  function checkRecord(rec) {
    const issues = [];
    const add = c => { if (!issues.includes(c)) issues.push(c); };
    if (!isObj(rec)) return { issues: ['INVALID_RECORD'], date: null, value: null };

    if (rec.sourceUrl !== SOURCE_URL) add('SOURCE_URL_MISMATCH');
    if (rec.unit !== UNIT) add('UNIT_MISMATCH');
    if (rec.timezone !== TZ) add('TIMEZONE_MISMATCH');

    const hasValue = typeof rec.value === 'number' && Number.isFinite(rec.value);
    if (!hasValue) add('INVALID_VALUE');

    const raw = isObj(rec.raw) && isObj(rec.raw.current) ? rec.raw.current : null;
    const rawTemp = raw ? raw.temperature_2m : undefined;
    if (!(typeof rawTemp === 'number' && Number.isFinite(rawTemp)) || (hasValue && rawTemp !== rec.value)) add('RAW_VALUE_MISMATCH');
    const rawUnit = isObj(rec.raw) && isObj(rec.raw.current_units) ? rec.raw.current_units.temperature_2m : undefined;
    if (rawUnit !== undefined && rawUnit !== UNIT) add('UNIT_MISMATCH');

    const dateMs = parseCalendarDate(rec.kstDate);
    if (dateMs === null) add('INVALID_DATE');
    const obsMs = parseTimestamp(rec.observedAt);
    if (obsMs === null) add('INVALID_TIMESTAMP');
    if (rec.fetchedAt !== undefined && parseTimestamp(rec.fetchedAt) === null) add('INVALID_TIMESTAMP');
    if (dateMs !== null && obsMs !== null && kstDateOf(obsMs) !== rec.kstDate) add('DATE_MISMATCH');
    if (obsMs !== null && raw && typeof raw.time === 'string') {
      const rawMs = parseTimestamp(raw.time + ':00+09:00');
      if (rawMs !== null && rawMs !== obsMs) add('RAW_TIME_MISMATCH');
    }
    return { issues, date: dateMs === null ? null : rec.kstDate, dateMs, value: hasValue ? rec.value : null };
  }

  function failure(recordCount, issues, rows, dates) {
    return { status: 'FAIL', recordCount, dates, delta: null, gapDays: null, comparisonLabel: '검증 실패', issues, rows };
  }

  function analyzeObservations(payload) {
    if (!isObj(payload)) return failure(0, ['INVALID_PAYLOAD'], [], []);
    if (!Array.isArray(payload.records)) return failure(0, ['INVALID_PAYLOAD'], [], []);

    const issues = [];
    const add = c => { if (!issues.includes(c)) issues.push(c); };
    if (payload.sourceUrl !== undefined && payload.sourceUrl !== SOURCE_URL) add('SOURCE_URL_MISMATCH');
    if (payload.timezone !== undefined && payload.timezone !== TZ) add('TIMEZONE_MISMATCH');

    const checked = payload.records.map(checkRecord);
    checked.forEach(c => c.issues.forEach(add));
    if (payload.records.length > MAX_RECORDS) add('TOO_MANY_RECORDS');
    const seen = new Set();
    checked.forEach(c => { if (c.date) { if (seen.has(c.date)) add('DUPLICATE_DATE'); seen.add(c.date); } });

    const sorted = checked.map((c, i) => ({ c, rec: payload.records[i] }))
      .sort((a, b) => (a.c.dateMs ?? Infinity) - (b.c.dateMs ?? Infinity));
    const rows = sorted.map(({ c, rec }) => ({
      kstDate: isObj(rec) ? rec.kstDate ?? null : null,
      value: isObj(rec) ? rec.value ?? null : null,
      unit: isObj(rec) ? rec.unit ?? null : null,
      observedAt: isObj(rec) ? rec.observedAt ?? null : null,
      sourceUrl: isObj(rec) ? rec.sourceUrl ?? null : null,
      ok: c.issues.length === 0,
      issues: c.issues.slice()
    }));
    const dates = sorted.map(s => s.c.date).filter(Boolean);

    if (issues.length) return failure(payload.records.length, issues, rows, dates);
    if (payload.records.length < 2) {
      return { status: 'INSUFFICIENT', recordCount: payload.records.length, dates, delta: null, gapDays: null, comparisonLabel: '기록 부족', issues: [], rows };
    }
    const [older, newer] = sorted.map(s => s.c);
    const gapDays = Math.round((newer.dateMs - older.dateMs) / DAY_MS);
    return {
      status: 'PASS', recordCount: 2, dates,
      delta: round1(newer.value - older.value), gapDays,
      comparisonLabel: gapDays === 1 ? '전일 대비' : `${gapDays}일 간격 비교`,
      issues: [], rows
    };
  }

  return { analyzeObservations, SOURCE_URL, UNIT, TIMEZONE: TZ };
}));
