"""Create only the dedicated game database and its first administrator."""
import argparse
import os
import secrets
from pathlib import Path

import pyodbc
from database import connect, password_hash

ROOT = Path(__file__).resolve().parents[2]

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--username", default="tsukiezz_admin")
    args = parser.parse_args()
    if not os.environ.get("TSU_SQL_CONNECTION"):
        master = pyodbc.connect(
            "DRIVER={ODBC Driver 17 for SQL Server};SERVER=localhost;DATABASE=master;"
            "Trusted_Connection=yes;Encrypt=yes;TrustServerCertificate=yes", autocommit=True)
        master.execute("IF DB_ID(N'TsuventureAccounts') IS NULL CREATE DATABASE [TsuventureAccounts]")
        master.close()
    with connect() as db:
        db.cursor().execute(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
        if not db.cursor().execute("SELECT TOP (1) Id FROM dbo.Users WHERE IsAdmin=1").fetchone():
            password = secrets.token_urlsafe(18)
            db.cursor().execute("INSERT dbo.Users(Username,PasswordHash,IsAdmin) VALUES (?,?,1)",
                                args.username, password_hash(password))
            secret = ROOT/".runtime/accounts/admin-credentials.txt"
            secret.parent.mkdir(parents=True, exist_ok=True)
            secret.write_text(f"Trang quản trị: http://127.0.0.1:8890/\n"
                              f"Tài khoản: {args.username}\nMật khẩu: {password}\n", encoding="utf-8")
            print("Administrator created. Credentials are in .runtime/accounts/admin-credentials.txt")
        else:
            print("Schema ready. Existing administrator retained.")
