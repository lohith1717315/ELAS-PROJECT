import sqlite3

from werkzeug.security import check_password_hash, generate_password_hash

from database import get_connection


def _public_user(row) -> dict:
    user = dict(row)
    user.pop("password_hash", None)
    return user


def create_user(full_name: str, email: str, password: str) -> dict:
    full_name = full_name.strip()
    email = email.strip().lower()

    if len(full_name) < 2:
        raise ValueError("Enter your full name.")

    if "@" not in email or len(email) > 254:
        raise ValueError("Enter a valid email address.")

    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters.")

    password_hash = generate_password_hash(password, method="scrypt")

    try:
        with get_connection() as connection:
            cursor = connection.execute(
                """
                INSERT INTO users (full_name, email, password_hash, role)
                VALUES (?, ?, ?, 'applicant')
                """,
                (full_name, email, password_hash),
            )
            user_id = cursor.lastrowid
            row = connection.execute(
                "SELECT * FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
    except sqlite3.IntegrityError as exc:
        raise ValueError("An account with this email already exists.") from exc

    return _public_user(row)


def authenticate_user(email: str, password: str) -> dict | None:
    email = email.strip().lower()

    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE email = ?",
            (email,),
        ).fetchone()

    if row is None or not check_password_hash(row["password_hash"], password):
        return None

    return _public_user(row)


def get_user_by_id(user_id: int) -> dict | None:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

    return _public_user(row) if row else None


def is_admin_user(user_id: int | None) -> bool:
    if user_id is None:
        return False

    user = get_user_by_id(user_id)
    return user is not None and user.get("role") == "admin"