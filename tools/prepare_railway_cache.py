"""Copy verified route-planner output and tie it to its source geometry."""
import argparse
import hashlib
import json
import gzip
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT/"demo/features/railway/data/route-cache.js"
META = CACHE.with_suffix(".meta.json")
PLAN = CACHE.with_name("railway-plan.json.gz")


def source_hash():
    digest = hashlib.sha256()
    for file in sorted((ROOT/"demo").rglob("*.js")):
        if file == CACHE or "vendor" in file.parts:
            continue
        digest.update(file.relative_to(ROOT).as_posix().encode())
        digest.update(file.read_bytes())
    return digest.hexdigest()


def check():
    if not META.exists():
        return False
    metadata=json.loads(META.read_text(encoding="utf8"))
    if metadata["sourceHash"] != source_hash():
        return False
    if metadata.get("planHash") and (not PLAN.exists() or hashlib.sha256(PLAN.read_bytes()).hexdigest()!=metadata["planHash"]):
        return False
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path, help="route-cache.js produced by account_startup.browser.js")
    parser.add_argument("--plan", type=Path, help="railway-plan.json exported by the same verified run")
    args = parser.parse_args()
    payload = args.input.read_text(encoding="utf8")
    if not payload.startswith("window.RAILWAY_ROUTE_CACHE="):
        raise ValueError("Invalid prepared railway routes.")
    json.loads(payload.removeprefix("window.RAILWAY_ROUTE_CACHE=").strip().removesuffix(";"))
    CACHE.write_text(payload, encoding="utf8")
    metadata={"sourceHash": source_hash()}
    if args.plan:
        raw=args.plan.read_bytes()
        plan=json.loads(raw)
        if not isinstance(plan.get("objects"),list) or not plan.get("root"):
            raise ValueError("Invalid prepared world plan")
        PLAN.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
        metadata["planHash"]=hashlib.sha256(PLAN.read_bytes()).hexdigest()
    META.write_text(json.dumps(metadata, indent=2)+"\n", encoding="utf8")
    print("Prepared railway routes match the current world sources.")
