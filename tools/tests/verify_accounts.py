"""Integration checks against real SQL Server through the account HTTP API."""
import concurrent.futures
import json
import os
import secrets
import sys
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/"admin/server"))
from database import connect

base = os.environ.get("TSU_TEST_ACCOUNT_URL", "http://127.0.0.1:8890")
checks = []
prefix = "test_" + secrets.token_hex(5)
password = secrets.token_urlsafe(16)
headers = {"X-Requested-With": "Tsuventure"}
identifiers = []


def check(name, valid):
    checks.append({"name": name, "ok": bool(valid)})
    if not valid:
        raise AssertionError(name)


def client():
    return httpx.Client(base_url=base, headers=headers, timeout=30)


def signin(http, username, password):
    response = http.post("/api/auth/login", json={"username": username, "password": password})
    check("Correct credentials create an authenticated session", response.status_code == 200)
    http.headers["X-CSRF-Token"] = response.json()["csrf"]
    return response.json()["user"]


try:
    first, second, administrator = client(), client(), client()
    check("Health check confirms SQL Server", first.get("/api/health").json()["database"] == "SQL Server")
    check("Anonymous callers cannot read player data", first.get("/api/save").status_code == 401)
    check("Anonymous callers cannot list users", first.get("/api/admin/users").status_code == 401)
    for http, name in ((first, prefix+"_a"), (second, prefix+"_b")):
        response = http.post("/api/auth/register", json={"username": name, "password": password})
        check("A player can register using only username and password", response.status_code == 201)
        identifiers.append(signin(http, name, password)["id"])
    check("Registration cannot request administrator privileges", not first.get("/api/auth/me").json()["user"]["admin"])
    check("Usernames are unique regardless of letter case", first.post("/api/auth/register",
          json={"username": (prefix+"_a").upper(), "password": password}).status_code == 409)
    check("Incorrect passwords are rejected", client().post("/api/auth/login",
          json={"username": prefix+"_a", "password": password+"wrong"}).status_code == 401)
    check("Player cannot use administrator routes", first.get("/api/admin/users").status_code == 403)
    initial = {"tsuventure_account_test": json.dumps({"coins": 21})}
    check("A new account begins without another user's save", first.get("/api/save").json()["values"] is None)
    response = first.put("/api/save", json={"revision": 0, "values": initial})
    check("A save is persisted in SQL Server", response.status_code == 200 and first.get("/api/save").json()["values"] == initial)
    check("The other account cannot see that save", second.get("/api/save").json()["values"] is None)
    check("Stale revisions cannot overwrite newer progress", first.put("/api/save",
          json={"revision": 0, "values": initial}).status_code == 409)
    token = first.headers["X-CSRF-Token"]
    first.headers["X-CSRF-Token"] = "invalid"
    check("Writes require the authenticated CSRF token", first.put("/api/save",
          json={"revision": 1, "values": initial}).status_code == 403)
    first.headers["X-CSRF-Token"] = token
    check("Unrelated local-storage keys cannot be stored as progress", first.put("/api/save",
          json={"revision": 1, "values": {"password": "forbidden"}}).status_code == 422)
    credentials = (ROOT/".runtime/accounts/admin-credentials.txt").read_text(encoding="utf8").splitlines()
    admin_name = credentials[1].split(": ", 1)[1]
    admin_password = credentials[2].split(": ", 1)[1]
    admin_user = signin(administrator, admin_name, admin_password)
    users = administrator.get("/api/admin/users", params={"q": prefix}).json()
    check("Administrator can find player accounts", users["total"] == 2)
    check("Listing user accounts exposes no password hashes", "PasswordHash" not in json.dumps(users))
    check("Administrator can inspect a player's stored progress",
          administrator.get("/api/admin/users/"+identifiers[0]+"/save").json()["values"] == initial)
    check("Administrator cannot disable the account currently in use",
          administrator.patch("/api/admin/users/"+admin_user["id"], json={"active": False}).status_code == 400)
    check("Administrator can disable a player", administrator.patch(
          "/api/admin/users/"+identifiers[0], json={"active": False}).status_code == 200)
    check("Disabling a player immediately revokes their sessions", first.get("/api/save").status_code == 401)
    check("A disabled player cannot log in", client().post("/api/auth/login",
          json={"username": prefix+"_a", "password": password}).status_code == 401)
    administrator.patch("/api/admin/users/"+identifiers[0], json={"active": True})
    signin(first, prefix+"_a", password)
    replacement = secrets.token_urlsafe(18)
    check("Administrator can reset a player's password", administrator.post(
          "/api/admin/users/"+identifiers[0]+"/password", json={"password": replacement}).status_code == 200)
    check("Password reset revokes existing sessions", first.get("/api/auth/me").status_code == 401)
    signin(first, prefix+"_a", replacement)
    check("Password reset preserves progress", first.get("/api/save").json()["values"] == initial)
    with connect() as db:
        row = db.cursor().execute("SELECT PasswordHash FROM dbo.Users WHERE Id=?", identifiers[0]).fetchone()
        check("SQL Server stores a salted scrypt hash", row[0].startswith("scrypt$") and replacement not in row[0])
    cookies = dict(first.cookies)

    def concurrent_save(_):
        with client() as other:
            other.cookies.update(cookies)
            other.headers["X-CSRF-Token"] = first.headers["X-CSRF-Token"]
            return other.put("/api/save", json={"revision": 1, "values": initial}).status_code

    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        statuses = sorted(pool.map(concurrent_save, range(2)))
    check("Concurrent updates produce one success and one conflict", statuses == [200, 409])
    check("Administrative actions have an audit trail", any(
          event["action"] == "reset-password" for event in administrator.get("/api/admin/audit").json()))
    first.post("/api/auth/logout")
    check("Logout invalidates the session", first.get("/api/auth/me").status_code == 401)
finally:
    with connect() as db:
        for identifier in identifiers:
            db.cursor().execute("DELETE dbo.AuditLog WHERE ActorId=? OR TargetId=?", identifier, identifier)
            db.cursor().execute("DELETE dbo.Users WHERE Id=?", identifier)
    report = ROOT/".runtime/accounts/api-checks.json"
    report.write_text(json.dumps(checks, ensure_ascii=False, indent=2), encoding="utf8")
    print(json.dumps({"checks": len(checks), "failures": [c for c in checks if not c["ok"]]}))
