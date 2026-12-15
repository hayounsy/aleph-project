#!/usr/bin/env python3
"""Download unmodified public ALEPH T04 synthetic fixtures.

This runs inside GitHub Actions because this assistant's isolated local container
cannot resolve the upstream hostname. It NEVER generates real-date observations.
"""
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import urllib.request
import zipfile

BASE="https://aleph-omega.vercel.app/assets/studio-task-assets/t04-real-information-board/"
ROOT=Path(__file__).resolve().parent.parent
TARGET=ROOT/"fixtures"/"aleph-t04"
REPORT=ROOT/"evidence"/"fixture-source-report.json"

def fetch(url):
    req=urllib.request.Request(url,headers={"User-Agent":"ALEPH-T04-Fixture-Downloader/1.0","Accept":"*/*"})
    with urllib.request.urlopen(req,timeout=35) as res:
        if res.status != 200: raise RuntimeError(f"{url}: HTTP {res.status}")
        return res.read()

def write_untouched(rel, data, digest_map):
    path=PurePosixPath(rel)
    if path.is_absolute() or any(part in ("", ".", "..") for part in path.parts):
        raise RuntimeError("Unsafe zip path: "+str(path))
    out=TARGET.joinpath(*path.parts)
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_bytes(data)
    digest_map[str(path)]=hashlib.sha256(data).hexdigest()

def main():
    TARGET.mkdir(parents=True,exist_ok=True)
    zip_name="t04-real-information-board-public-v1.zip"
    zip_bytes=fetch(BASE+zip_name)
    digests={}
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as z:
        names=z.namelist()
        for entry in names:
            if entry.endswith("/") or entry.startswith("__MACOSX/") or entry.endswith(".DS_Store"): continue
            if len(entry.split("/"))>12: raise RuntimeError("Excessive ZIP nesting")
            data=z.read(entry)
            if len(data)>4_000_000: raise RuntimeError("Oversized file in fixture package")
            write_untouched(entry,data,digests)
    for name in ("README.md","public-contract.json","asset-manifest.json"):
        raw=fetch(BASE+name)
        # Preserve the official standalone files byte-for-byte.
        write_untouched("upstream-"+name,raw,digests)
    report={
        "sourcePackageUrl":BASE+zip_name,
        "zipSha256":hashlib.sha256(zip_bytes).hexdigest(),
        "sourceBaseUrl":BASE,
        "note":"Official upstream synthetic fixture bytes were not edited. Extra upstream- files are separate original downloads. No test is marked PASS by this download alone.",
        "files":digests,
    }
    REPORT.parent.mkdir(parents=True,exist_ok=True)
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Fetched",len(digests),"original public fixture/contract files. ZIP SHA256:",report["zipSha256"])

if __name__=="__main__":main()
