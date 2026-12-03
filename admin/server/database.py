"""SQL Server connections and password storage for Tsuventure accounts."""
import hashlib
import hmac
import os
import secrets
from contextlib import contextmanager

import pyodbc


def connection_string(database="TsuventureAccounts"):
    return os.environ.get("TSU_SQL_CONNECTION", (
        "DRIVER={ODBC Driver 17 for SQL Server};SERVER=localhost;"
        f"DATABASE={database};Trusted_Connection=yes;Encrypt=yes;TrustServerCertificate=yes"
    ))


@contextmanager
def connect():
    connection = pyodbc.connect(connection_string(), timeout=8)
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def password_hash(password):
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=32768,
                            r=8, p=1, maxmem=64*1024*1024).hex()
    return f"scrypt$32768${salt}${digest}"


def verify_password(password, encoded):
    try:
        algorithm, cost, salt, expected = encoded.split("$")
        if algorithm != "scrypt" or cost != "32768":
            return False
        actual = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=32768,
                                r=8, p=1, maxmem=64*1024*1024).hex()
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False
