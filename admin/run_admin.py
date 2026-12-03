"""Start the local SQL-backed service and publish its HTTPS route on Vercel."""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT/".runtime/accounts"
RUNTIME.mkdir(parents=True, exist_ok=True)
FLAGS = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0


def running():
    try:
        with urllib.request.urlopen("http://127.0.0.1:8890/api/health", timeout=3) as response:
            return response.status == 200
    except OSError:
        return False


def start():
    if not running():
        subprocess.run([sys.executable, str(ROOT/"admin/server/setup.py")], cwd=ROOT, check=True)
        log = open(RUNTIME/"server.log", "a", encoding="utf8")
        process = subprocess.Popen([sys.executable, str(ROOT/"admin/server/run.py")], cwd=ROOT,
                                   stdout=log, stderr=log, creationflags=FLAGS)
        (RUNTIME/"server.pid").write_text(str(process.pid))
        for _ in range(40):
            if running():
                break
            time.sleep(.25)
        if not running():
            raise RuntimeError("Khong khoi dong duoc API. Xem .runtime/accounts/server.log")
    connector = RUNTIME/"cloudflared.exe"
    if not connector.exists():
        urllib.request.urlretrieve(
            "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe", connector)
    old = RUNTIME/"tunnel-url.txt"
    if old.exists():
        try:
            with urllib.request.urlopen(old.read_text().strip()+"/api/health", timeout=8) as response:
                if response.status == 200:
                    print("Trang quan tri: https://tsuventure-admin.vercel.app")
                    return
        except OSError:
            pass
    logpath = RUNTIME/"tunnel-restart.log"
    with open(logpath, "w", encoding="utf8") as log:
        process = subprocess.Popen([str(connector), "tunnel", "--url", "http://127.0.0.1:8890", "--no-autoupdate"],
                                   cwd=ROOT, stdout=log, stderr=log, creationflags=FLAGS)
    (RUNTIME/"tunnel.pid").write_text(str(process.pid))
    url = None
    for _ in range(100):
        text = logpath.read_text(encoding="utf8", errors="replace")
        match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", text)
        if match:
            url = match[0]
            break
        if process.poll() is not None:
            raise RuntimeError("Duong ham da dung. Xem .runtime/accounts/tunnel-restart.log")
        time.sleep(.3)
    if not url:
        raise RuntimeError("Khong nhan duoc dia chi HTTPS.")
    old.write_text(url)
    configpath = ROOT/"admin/web/vercel.json"
    config = json.loads(configpath.read_text(encoding="utf8"))
    config["rewrites"] = [{"source": "/api/:path*", "destination": url+"/api/:path*"},
                          {"source": "/download", "destination": url+"/download"}]
    configpath.write_text(json.dumps(config, indent=2)+"\n", encoding="utf8")
    subprocess.run(["npx.cmd" if os.name == "nt" else "npx", "--yes", "vercel@68.4.0", "deploy",
                    "--cwd", str(ROOT), "--prod", "--yes"], cwd=ROOT, check=True)
    print("Trang quan tri: https://tsuventure-admin.vercel.app")
    print("Giu may va ket noi mang hoat dong khi nguoi choi dang nhap.")


if __name__ == "__main__":
    start()
