"""Publish a verified Windows build with the existing GitHub Git credentials."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("tag")
    parser.add_argument("--notes", type=Path, required=True)
    args = parser.parse_args()
    remote = subprocess.check_output(["git", "remote", "get-url", "origin"], cwd=ROOT, text=True).strip()
    match = re.fullmatch(r"https://github\.com/([\w.-]+/[\w.-]+?)(?:\.git)?", remote)
    if not match:
        raise ValueError("This publisher requires an HTTPS GitHub origin")
    repo = match[1]
    credentials = subprocess.run(["git", "credential", "fill"],
        input="protocol=https\nhost=github.com\n\n", capture_output=True, text=True, check=True,
        env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    fields = dict(line.split("=", 1) for line in credentials.stdout.splitlines() if "=" in line)
    token = fields.get("password")
    if not token:
        raise RuntimeError("No existing GitHub credential available")

    def request(url, method="GET", body=None, binary=False):
        payload = body if binary else json.dumps(body).encode() if body is not None else None
        headers = {"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                   "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Tsuventure-release",
                   "Content-Type": "application/octet-stream" if binary else "application/json"}
        with urllib.request.urlopen(urllib.request.Request(url, data=payload, method=method, headers=headers), timeout=180) as response:
            return json.load(response)

    api = "https://api.github.com/repos/" + repo
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    try:
        release = request(api + "/releases/tags/" + args.tag)
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        release = request(api + "/releases", "POST", {
            "tag_name": args.tag, "target_commitish": commit,
            "name": "Tsuventure Windows · " + args.tag,
            "body": args.notes.read_text(encoding="utf8"), "draft": False, "prerelease": False})
    build = ROOT/"downloads/Tsuventure.exe"
    if any(asset["name"] == build.name for asset in release["assets"]):
        raise RuntimeError("An asset with this name already exists; use a new release tag")
    asset = request(release["upload_url"].split("{")[0] + "?name=Tsuventure.exe", "POST", build.read_bytes(), binary=True)
    if asset["size"] != build.stat().st_size:
        raise RuntimeError("Uploaded asset size differs")
    print(json.dumps({"release": release["html_url"], "download": asset["browser_download_url"], "bytes": asset["size"]}))


if __name__ == "__main__":
    main()
