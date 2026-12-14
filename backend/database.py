from collections.abc import Iterator
from contextlib import contextmanager
import json
from pathlib import Path
import sqlite3
from uuid import uuid4


DATABASE_PATH = Path(__file__).resolve().parent / "elas.sqlite3"

APPLICATION_STATUSES = ("Pending", "In Review", "Approved", "Rejected")


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database() -> None:
    with get_connection() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'applicant'
                    CHECK (role IN ('applicant', 'admin')),
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS applications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                reference TEXT NOT NULL UNIQUE,
                user_id INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pending'
                    CHECK (status IN ('Pending', 'In Review', 'Approved', 'Rejected')),
                applicant_data TEXT NOT NULL,
                prediction_data TEXT,
                admin_note TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
                    ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                application_id INTEGER NOT NULL,
                original_name TEXT NOT NULL,
                stored_name TEXT NOT NULL UNIQUE,
                mime_type TEXT NOT NULL,
                uploaded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (application_id) REFERENCES applications(id)
                    ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_applications_user
                ON applications(user_id);

            CREATE INDEX IF NOT EXISTS idx_applications_status
                ON applications(status);
            """
        )


def _application_record(row: sqlite3.Row) -> dict:
    record = dict(row)
    record["applicant_data"] = json.loads(record["applicant_data"])

    if record.get("prediction_data"):
        record["prediction_data"] = json.loads(record["prediction_data"])
    else:
        record["prediction_data"] = None

    return record


def create_application(user_id: int, applicant_data: dict) -> dict:
    reference = f"ELAS-{uuid4().hex[:12].upper()}"
    applicant_json = json.dumps(
        applicant_data,
        ensure_ascii=False,
        allow_nan=False,
    )

    with get_connection() as connection:
        connection.execute(
            """
            INSERT INTO applications (reference, user_id, applicant_data)
            VALUES (?, ?, ?)
            """,
            (reference, user_id, applicant_json),
        )
        row = connection.execute(
            "SELECT * FROM applications WHERE reference = ?",
            (reference,),
        ).fetchone()

    return _application_record(row)


def get_user_applications(user_id: int) -> list[dict]:
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT * FROM applications
            WHERE user_id = ?
            ORDER BY created_at DESC
            """,
            (user_id,),
        ).fetchall()

    return [_application_record(row) for row in rows]


def get_user_application(user_id: int, reference: str) -> dict | None:
    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT * FROM applications
            WHERE user_id = ? AND reference = ?
            """,
            (user_id, reference),
        ).fetchone()

    return _application_record(row) if row else None


def get_admin_dashboard_stats() -> dict:
    stats = {
        "total_applications": 0,
        "pending": 0,
        "in_review": 0,
        "approved": 0,
        "rejected": 0,
        "total_applicants": 0,
    }

    status_keys = {
        "Pending": "pending",
        "In Review": "in_review",
        "Approved": "approved",
        "Rejected": "rejected",
    }

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT status, COUNT(*) AS count
            FROM applications
            GROUP BY status
            """
        ).fetchall()

        applicant_row = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM users
            WHERE role = 'applicant'
            """
        ).fetchone()

    for row in rows:
        count = int(row["count"])
        stats["total_applications"] += count
        key = status_keys.get(row["status"])
        if key:
            stats[key] = count

    stats["total_applicants"] = int(applicant_row["count"])
    return stats


def get_admin_applications(limit: int = 50, offset: int = 0) -> list[dict]:
    safe_limit = max(1, min(int(limit), 200))
    safe_offset = max(0, int(offset))

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                applications.*,
                users.full_name AS applicant_name,
                users.email AS applicant_email
            FROM applications
            JOIN users ON users.id = applications.user_id
            ORDER BY applications.created_at DESC
            LIMIT ? OFFSET ?
            """,
            (safe_limit, safe_offset),
        ).fetchall()

    return [_application_record(row) for row in rows]


def review_application(
    reference: str,
    status: str,
    admin_note: str | None = None,
) -> dict | None:
    if status not in APPLICATION_STATUSES:
        raise ValueError("Invalid application status.")

    cleaned_note = (admin_note or "").strip() or None

    with get_connection() as connection:
        result = connection.execute(
            """
            UPDATE applications
            SET status = ?,
                admin_note = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE reference = ?
            """,
            (status, cleaned_note, reference),
        )

        if result.rowcount == 0:
            return None

        row = connection.execute(
            """
            SELECT
                applications.*,
                users.full_name AS applicant_name,
                users.email AS applicant_email
            FROM applications
            JOIN users ON users.id = applications.user_id
            WHERE applications.reference = ?
            """,
            (reference,),
        ).fetchone()

    return _application_record(row) if row else None
def save_application_prediction(
    user_id: int,
    reference: str,
    prediction_data: dict,
) -> dict | None:
    prediction_json = json.dumps(
        prediction_data,
        ensure_ascii=False,
        allow_nan=False,
    )

    with get_connection() as connection:
        result = connection.execute(
            """
            UPDATE applications
            SET prediction_data = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ? AND reference = ?
            """,
            (prediction_json, user_id, reference),
        )

        if result.rowcount == 0:
            return None

        row = connection.execute(
            """
            SELECT *
            FROM applications
            WHERE user_id = ? AND reference = ?
            """,
            (user_id, reference),
        ).fetchone()

    return _application_record(row) if row else None
def save_document_record(
    application_id: int,
    original_name: str,
    stored_name: str,
    mime_type: str,
) -> dict:
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO documents (
                application_id,
                original_name,
                stored_name,
                mime_type
            )
            VALUES (?, ?, ?, ?)
            """,
            (
                application_id,
                original_name,
                stored_name,
                mime_type,
            ),
        )

        document_id = cursor.lastrowid
        row = connection.execute(
            """
            SELECT id, application_id, original_name, mime_type, uploaded_at
            FROM documents
            WHERE id = ?
            """,
            (document_id,),
        ).fetchone()

    if row is None:
        raise RuntimeError("Could not save the document record.")

    return dict(row)