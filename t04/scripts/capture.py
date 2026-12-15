#!/usr/bin/env python3
"""ALEPH T04: collect one real public Open-Meteo value per KST calendar day.

No API keys, private data, synthetic dates, or ALEPH fixture data.
Run by the scheduled GitHub Actions workflow; generated JSON is public.
"""
from __future__ import annotations
import datetime as dt
import json
from pathlib import Path
import urllib.request
from zoneinfo import ZoneInfo

SOURCE_URL = "https://api.open-meteo.com/v1/forecast?latitude=35.8714&longitude=128.6014&current=temperature_2m&timezone=Asia%2FSeoul&forecast_days=1"
TZ = ZoneInfo("Asia/Seoul")
OUT = Path(__file__).resolve().parent.parent / "data" / "observations.json"

def fetch():
    request = urllib.request.Request(SOURCE_URL, headers={
        "User-Agent": "ALEPH-T04-Daymark/1.0 (public educational weather monitor)",
        "Accept": "application/json",
    })
    with urllib.request.urlopen(request, timeout=25) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}")
        obj = json.load(response)
    current = obj.get("current")
    units = obj.get("current_units")
    if (not isinstance(current, dict) or not isinstance(units, dict)
        or not isinstance(current.get("temperature_2m"), (int, float))
        or isinstance(current.get("temperature_2m"), bool)
        or units.get("temperature_2m") != "°C"
        or obj.get("timezone") != "Asia/Seoul"
        or obj.get("utc_offset_seconds") != 32400):
        raise RuntimeError("Unexpected Open-Meteo response schema")
    raw_time = current.get("time")
    if not isinstance(raw_time, str):
        raise RuntimeError("Missing current.time")
    observed = dt.datetime.fromisoformat(raw_time).replace(tzinfo=TZ)
    now_utc = dt.datetime.now(dt.timezone.utc)
    now_kst = now_utc.astimezone(TZ)
    return {
        "kstDate": now_kst.date().isoformat(),
        "value": float(current["temperature_2m"]),
        "unit": "°C",
        "observedAt": observed.isoformat(timespec="seconds"),
        "fetchedAt": now_utc.isoformat(timespec="seconds"),
        "sourceUrl": SOURCE_URL,
        "timezone": "Asia/Seoul",
        "raw": obj,
    }

def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if OUT.exists():
        payload = json.loads(OUT.read_text(encoding="utf-8"))
        records = payload.get("records", [])
        if not isinstance(records, list):
            raise RuntimeError("Invalid existing observations.json")
    else:
        records = []
    if len(records) >= 2:
        print("Two distinct real KST dates already recorded. Freeze exactly two for ALEPH T04 grading.")
        return
    snapshot = fetch()
    if any(r.get("kstDate") == snapshot["kstDate"] for r in records):
        print("Already recorded KST date", snapshot["kstDate"], "- not modifying the first daily record")
        return
    records.append(snapshot)
    records.sort(key=lambda r: r["kstDate"])
    OUT.write_text(json.dumps({
        "schemaVersion": 1,
        "kind": "real-public-observations",
        "metric": "temperature_2m",
        "place": "Daegu, Korea (public fixed coordinates)",
        "sourceUrl": SOURCE_URL,
        "timezone": "Asia/Seoul",
        "records": records,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Recorded new real KST date:", snapshot["kstDate"], "rows:", len(records))

if __name__ == "__main__":
    main()
