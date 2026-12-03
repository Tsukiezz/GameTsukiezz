"""Refresh cache keys for local assets referenced by the demo entry point."""
from pathlib import Path
import hashlib
import re
import json
from prepare_railway_cache import check, CACHE, META, PLAN

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'demo'
page = WEB / 'index.html'
if META.exists() and not check():
    CACHE.write_text('window.RAILWAY_ROUTE_CACHE={version:1,routes:{}};\n', encoding='utf8')
    META.unlink()
    print('World geometry changed. Railway routes will be surveyed on startup.')

def refresh(match):
    attribute, quote, url = match.groups()
    if url.startswith(('http:', 'https:', '//', 'data:', '#')):
        return match.group()
    relative = url.split('?', 1)[0]
    asset = (WEB / relative).resolve()
    if not asset.is_relative_to(WEB.resolve()) or not asset.is_file():
        return match.group()
    digest = hashlib.sha256(asset.read_bytes()).hexdigest()[:12]
    return f'{attribute}={quote}{relative}?v={digest}{quote}'

manifest_path = WEB / 'core/boot-manifest.json'
if manifest_path.is_file():
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    manifest.pop('preparedRailway',None)
    if check() and PLAN.exists() and json.loads(META.read_text(encoding='utf8')).get('planHash'):
        manifest['preparedRailway']=PLAN.relative_to(WEB).as_posix()+'?v='+hashlib.sha256(PLAN.read_bytes()).hexdigest()[:12]
    for index, url in enumerate(manifest['scripts']):
        relative = url.split('?', 1)[0]
        asset = WEB / relative
        if not asset.is_file():
            raise FileNotFoundError(asset)
        manifest['scripts'][index] = relative + '?v=' + hashlib.sha256(asset.read_bytes()).hexdigest()[:12]
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
source = page.read_text(encoding='utf-8')
page.write_text(re.sub(r'''\b(src|href|data-boot-manifest)=(['"])([^'"\s]+)\2''', refresh, source), encoding='utf-8')
print('Local asset cache keys refreshed')
