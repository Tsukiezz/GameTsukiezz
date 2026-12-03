"""Account service. Run from the project root with python admin/server/run.py."""
import hashlib
import json
import secrets
from pathlib import Path
from uuid import UUID

import pyodbc
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from database import connect, password_hash, verify_password

ROOT = Path(__file__).resolve().parents[2]
app = FastAPI(title="Tsuventure Accounts", docs_url=None, redoc_url=None)
COOKIE = "tsu_session"
DUMMY_HASH = password_hash(secrets.token_urlsafe(32))


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)

    @field_validator("username")
    @classmethod
    def normalize(cls, value):
        return value.lower()


class PasswordChange(BaseModel):
    password: str = Field(min_length=8, max_length=128)


class UserStatus(BaseModel):
    active: bool


class Save(BaseModel):
    revision: int = Field(ge=0)
    values: dict[str, str]

    @field_validator("values")
    @classmethod
    def validate_values(cls, values):
        if len(values) > 128:
            raise ValueError("Quá nhiều mục trong bản lưu.")
        for key, value in values.items():
            if len(key) > 160 or not key.startswith(("tsuventure_", "tsukiezz_")):
                raise ValueError("Khóa bản lưu không hợp lệ.")
            if len(value) > 5*1024*1024:
                raise ValueError("Một mục trong bản lưu quá lớn.")
        if len(json.dumps(values, ensure_ascii=False).encode()) > 20*1024*1024:
            raise ValueError("Bản lưu quá lớn.")
        return values


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def csrf(token):
    return digest("tsuventure-csrf:" + token)


def public_user(row):
    return {"id": str(row[0]), "username": row[1], "admin": bool(row[2])}


def user(request: Request):
    token = request.cookies.get(COOKIE, "")
    if len(token) > 128 or not token:
        raise HTTPException(401, "Hãy đăng nhập để tiếp tục.")
    with connect() as db:
        row = db.cursor().execute("""
            SELECT u.Id,u.Username,u.IsAdmin FROM dbo.Sessions s
            JOIN dbo.Users u ON u.Id=s.UserId
            WHERE s.TokenHash=? AND s.ExpiresAt>SYSUTCDATETIME() AND u.IsActive=1
        """, digest(token)).fetchone()
    if not row:
        raise HTTPException(401, "Phiên đăng nhập đã hết hạn.")
    if request.method not in ("GET", "HEAD"):
        if not secrets.compare_digest(request.headers.get("x-csrf-token", ""), csrf(token)):
            raise HTTPException(403, "Phiên thao tác không hợp lệ. Hãy tải lại trang.")
    return public_user(row)


def admin(current=Depends(user)):
    if not current["admin"]:
        raise HTTPException(403, "Tài khoản này không có quyền quản trị.")
    return current


def audit(db, actor, action, target=None):
    db.cursor().execute("INSERT dbo.AuditLog(ActorId,Action,TargetId) VALUES (?,?,?)",
                        actor, action, target)


@app.middleware("http")
async def security_headers(request, call_next):
    size = request.headers.get("content-length", "0")
    if not size.isdigit() or int(size) > 24*1024*1024:
        return JSONResponse({"detail": "Yêu cầu quá lớn."}, status_code=413)
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        if request.headers.get("x-requested-with") != "Tsuventure":
            return JSONResponse({"detail": "Yêu cầu không hợp lệ."}, status_code=403)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "same-origin"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(pyodbc.Error)
async def database_error(request, error):
    return JSONResponse({"detail": "Máy chủ tài khoản chưa kết nối được SQL Server."}, status_code=503)


@app.get("/api/health")
def health():
    with connect() as db:
        db.cursor().execute("SELECT TOP (1) Id FROM dbo.Users")
    return {"status": "ok", "database": "SQL Server"}


@app.post("/api/auth/register", status_code=201)
def register(body: Credentials, request: Request):
    with connect() as db:
        cursor = db.cursor()
        if cursor.execute("SELECT Id FROM dbo.Users WHERE Username=?", body.username).fetchone():
            raise HTTPException(409, "Tên tài khoản đã được sử dụng.")
        try:
            row = cursor.execute("""
                INSERT dbo.Users(Username,PasswordHash)
                OUTPUT inserted.Id VALUES (?,?)
            """, body.username, password_hash(body.password)).fetchone()
        except pyodbc.IntegrityError:
            raise HTTPException(409, "Tên tài khoản đã được sử dụng.")
        audit(db, str(row[0]), "register", str(row[0]))
    return {"message": "Đã tạo tài khoản. Bạn có thể đăng nhập."}


@app.post("/api/auth/login")
def login(body: Credentials, request: Request, response: Response):
    address = request.client.host if request.client else "unknown"
    keys = [digest("user:" + body.username), digest("address:" + address)]
    with connect() as db:
        cursor = db.cursor()
        cursor.execute("DELETE dbo.LoginAttempts WHERE AttemptedAt<DATEADD(minute,-15,SYSUTCDATETIME())")
        for key in keys:
            count = cursor.execute("SELECT COUNT(*) FROM dbo.LoginAttempts WHERE AttemptKey=?", key).fetchone()[0]
            if count >= 12:
                raise HTTPException(429, "Đã thử quá nhiều lần. Hãy đợi 15 phút.")
        row = cursor.execute(
            "SELECT Id,Username,IsAdmin,PasswordHash,IsActive FROM dbo.Users WHERE Username=?",
            body.username).fetchone()
        verified = verify_password(body.password, row[3] if row else DUMMY_HASH)
        if not row or not verified or not row[4]:
            for key in keys:
                cursor.execute("INSERT dbo.LoginAttempts(AttemptKey) VALUES (?)", key)
            db.commit()
            raise HTTPException(401, "Tài khoản hoặc mật khẩu không đúng.")
        cursor.execute("DELETE dbo.LoginAttempts WHERE AttemptKey=?", keys[0])
        cursor.execute("DELETE dbo.Sessions WHERE ExpiresAt<=SYSUTCDATETIME()")
        cursor.execute("UPDATE dbo.Users SET LastLoginAt=SYSUTCDATETIME() WHERE Id=?", str(row[0]))
        token = secrets.token_urlsafe(48)
        cursor.execute("""
            INSERT dbo.Sessions(TokenHash,UserId,ExpiresAt)
            VALUES (?,?,DATEADD(hour,12,SYSUTCDATETIME()))
        """, digest(token), str(row[0]))
        audit(db, str(row[0]), "login")
    response.set_cookie(COOKIE, token, max_age=43200, httponly=True,
                        secure=request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https",
                        samesite="strict", path="/api")
    return {"user": public_user(row), "csrf": csrf(token)}


@app.get("/api/auth/me")
def me(request: Request, current=Depends(user)):
    return {"user": current, "csrf": csrf(request.cookies[COOKIE])}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response, current=Depends(user)):
    with connect() as db:
        db.cursor().execute("DELETE dbo.Sessions WHERE TokenHash=?", digest(request.cookies[COOKIE]))
    response.delete_cookie(COOKIE, path="/api")
    return {"ok": True}


@app.get("/api/save")
def get_save(current=Depends(user)):
    with connect() as db:
        row = db.cursor().execute("SELECT SaveJson,Revision,UpdatedAt FROM dbo.PlayerSaves WHERE UserId=?",
                                   current["id"]).fetchone()
    return {"values": json.loads(row[0]) if row else None, "revision": row[1] if row else 0,
            "updatedAt": row[2].isoformat() if row else None}


@app.put("/api/save")
def put_save(body: Save, current=Depends(user)):
    encoded = json.dumps(body.values, ensure_ascii=False, separators=(",", ":"))
    with connect() as db:
        cursor = db.cursor()
        row = cursor.execute("SELECT Revision FROM dbo.PlayerSaves WITH (UPDLOCK,HOLDLOCK) WHERE UserId=?",
                             current["id"]).fetchone()
        revision = row[0] if row else 0
        if revision != body.revision:
            raise HTTPException(409, "Bản lưu đã đổi ở phiên khác. Hãy tải lại game trước khi tiếp tục.")
        if row:
            cursor.execute("""
                UPDATE dbo.PlayerSaves SET SaveJson=?,Revision=Revision+1,UpdatedAt=SYSUTCDATETIME()
                WHERE UserId=?
            """, encoded, current["id"])
        else:
            cursor.execute("INSERT dbo.PlayerSaves(UserId,SaveJson) VALUES (?,?)", current["id"], encoded)
    return {"revision": revision + 1}


@app.get("/api/admin/users")
def list_users(q: str = "", page: int = 1, current=Depends(admin)):
    page = max(1, page)
    search = "%" + q[:32].replace("[", "[[]").replace("%", "[%]").replace("_", "[_]") + "%"
    with connect() as db:
        cursor = db.cursor()
        total = cursor.execute("SELECT COUNT(*) FROM dbo.Users WHERE Username LIKE ?", search).fetchone()[0]
        rows = cursor.execute("""
            SELECT u.Id,u.Username,u.IsAdmin,u.IsActive,u.CreatedAt,u.LastLoginAt,
                   s.Revision,s.UpdatedAt,DATALENGTH(s.SaveJson)
            FROM dbo.Users u LEFT JOIN dbo.PlayerSaves s ON s.UserId=u.Id
            WHERE u.Username LIKE ? ORDER BY u.CreatedAt DESC
            OFFSET ? ROWS FETCH NEXT 25 ROWS ONLY
        """, search, (page-1)*25).fetchall()
        totals = cursor.execute("""
            SELECT COUNT(*),SUM(CASE WHEN IsActive=1 THEN 1 ELSE 0 END),
            (SELECT COUNT(*) FROM dbo.PlayerSaves) FROM dbo.Users
        """).fetchone()
    return {"total": total, "page": page, "stats": {"users": totals[0], "active": totals[1] or 0, "saves": totals[2]},
            "users": [{**public_user(r), "active": bool(r[3]), "createdAt": r[4].isoformat(),
                       "lastLoginAt": r[5].isoformat() if r[5] else None, "revision": r[6] or 0,
                       "savedAt": r[7].isoformat() if r[7] else None, "saveBytes": r[8] or 0} for r in rows]}


@app.post("/api/admin/users", status_code=201)
def create_user(body: Credentials, current=Depends(admin)):
    with connect() as db:
        try:
            row = db.cursor().execute("""
                INSERT dbo.Users(Username,PasswordHash) OUTPUT inserted.Id VALUES (?,?)
            """, body.username, password_hash(body.password)).fetchone()
        except pyodbc.IntegrityError:
            raise HTTPException(409, "Tên tài khoản đã tồn tại.")
        audit(db, current["id"], "create-user", str(row[0]))
    return {"id": str(row[0])}


@app.patch("/api/admin/users/{identifier}")
def set_status(identifier: UUID, body: UserStatus, current=Depends(admin)):
    if str(identifier).lower() == current["id"].lower():
        raise HTTPException(400, "Bạn đang dùng tài khoản này.")
    with connect() as db:
        cursor = db.cursor()
        row = cursor.execute("SELECT IsAdmin FROM dbo.Users WHERE Id=?", str(identifier)).fetchone()
        if not row:
            raise HTTPException(404, "Không tìm thấy tài khoản.")
        if row[0]:
            raise HTTPException(400, "Chức năng này chỉ quản lý tài khoản người chơi.")
        cursor.execute("UPDATE dbo.Users SET IsActive=? WHERE Id=?", body.active, str(identifier))
        if not body.active:
            cursor.execute("DELETE dbo.Sessions WHERE UserId=?", str(identifier))
        audit(db, current["id"], "activate" if body.active else "disable", str(identifier))
    return {"ok": True}


@app.post("/api/admin/users/{identifier}/password")
def reset_password(identifier: UUID, body: PasswordChange, current=Depends(admin)):
    with connect() as db:
        cursor = db.cursor()
        row = cursor.execute("SELECT IsAdmin FROM dbo.Users WHERE Id=?", str(identifier)).fetchone()
        if not row:
            raise HTTPException(404, "Không tìm thấy tài khoản.")
        if row[0] and str(identifier).lower() != current["id"].lower():
            raise HTTPException(403, "Bạn chỉ có thể đổi mật khẩu quản trị của mình.")
        cursor.execute("UPDATE dbo.Users SET PasswordHash=? WHERE Id=?", password_hash(body.password), str(identifier))
        cursor.execute("DELETE dbo.Sessions WHERE UserId=?", str(identifier))
        audit(db, current["id"], "reset-password", str(identifier))
    return {"ok": True}


@app.get("/api/admin/users/{identifier}/save")
def inspect_save(identifier: UUID, current=Depends(admin)):
    with connect() as db:
        row = db.cursor().execute("SELECT SaveJson,Revision,UpdatedAt FROM dbo.PlayerSaves WHERE UserId=?",
                                   str(identifier)).fetchone()
    if not row:
        raise HTTPException(404, "Người chơi chưa có bản lưu.")
    return {"values": json.loads(row[0]), "revision": row[1], "updatedAt": row[2].isoformat()}


@app.get("/api/admin/audit")
def audit_log(current=Depends(admin)):
    with connect() as db:
        rows = db.cursor().execute("""
            SELECT TOP (30) a.Action,u.Username,a.TargetId,a.CreatedAt
            FROM dbo.AuditLog a LEFT JOIN dbo.Users u ON a.ActorId=u.Id ORDER BY a.Id DESC
        """).fetchall()
    return [{"action": r[0], "username": r[1], "target": str(r[2]) if r[2] else None,
             "at": r[3].isoformat()} for r in rows]


@app.get("/download")
def download():
    return FileResponse(ROOT/"downloads/Tsuventure.exe", filename="Tsuventure.exe",
                        media_type="application/octet-stream")


app.mount("/play", StaticFiles(directory=ROOT/"demo", html=True), name="game")
app.mount("/", StaticFiles(directory=ROOT/"admin/web", html=True), name="admin")
