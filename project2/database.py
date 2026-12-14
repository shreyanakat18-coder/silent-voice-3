import os
import sqlite3
from contextlib import contextmanager
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "silent_voice.db")


def get_db_path() -> str:
    return os.environ.get("SILENT_VOICE_DB", DEFAULT_DB_PATH)


@contextmanager
def get_connection():
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT DEFAULT 'learner',
                preferred_voice TEXT DEFAULT '',
                speech_rate REAL DEFAULT 1.0,
                speech_pitch REAL DEFAULT 1.0,
                auto_speak INTEGER DEFAULT 1,
                high_contrast INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS translation_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                direction TEXT NOT NULL,
                source_text TEXT NOT NULL,
                translated_text TEXT NOT NULL,
                confidence REAL DEFAULT 1.0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS learning_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                sign_key TEXT NOT NULL,
                category TEXT NOT NULL,
                attempts INTEGER DEFAULT 0,
                successes INTEGER DEFAULT 0,
                mastery_score INTEGER DEFAULT 0,
                completed INTEGER DEFAULT 0,
                last_practiced TEXT DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, sign_key),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS favorite_signs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                sign_key TEXT NOT NULL,
                category TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, sign_key),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS contact_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )


def serialize_user(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "role": row["role"],
        "preferred_voice": row["preferred_voice"] or "",
        "speech_rate": row["speech_rate"] if row["speech_rate"] is not None else 1.0,
        "speech_pitch": row["speech_pitch"] if row["speech_pitch"] is not None else 1.0,
        "auto_speak": bool(row["auto_speak"]),
        "high_contrast": bool(row["high_contrast"]),
        "created_at": row["created_at"],
    }


def create_user(full_name: str, email: str, password: str, role: str = "learner") -> dict:
    pw_hash = generate_password_hash(password)
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, role)
            VALUES (?, ?, ?, ?)
            """,
            (full_name.strip(), email.strip().lower(), pw_hash, role.strip() or "learner"),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (cursor.lastrowid,)).fetchone()
        return serialize_user(row)


def authenticate_user(email: str, password: str):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE email = ?", (email.strip().lower(),)
        ).fetchone()
        if not row or not check_password_hash(row["password_hash"], password):
            return None
        return serialize_user(row)


def get_user_by_id(user_id: int):
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return serialize_user(row) if row else None


def update_user_profile(user_id: int, updates: dict):
    allowed = {
        "full_name": str,
        "role": str,
        "preferred_voice": str,
        "speech_rate": float,
        "speech_pitch": float,
        "auto_speak": int,
        "high_contrast": int,
    }
    fields = []
    values = []
    for key, caster in allowed.items():
        if key in updates:
            val = updates[key]
            if key in ("auto_speak", "high_contrast"):
                val = 1 if bool(val) else 0
            else:
                val = caster(val)
            fields.append(f"{key} = ?")
            values.append(val)
    if not fields:
        return get_user_by_id(user_id)
    values.append(user_id)
    with get_connection() as conn:
        conn.execute(f"UPDATE users SET {', '.join(fields)} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return serialize_user(row) if row else None


def add_translation_history(
    user_id: int, direction: str, source_text: str, translated_text: str, confidence: float = 1.0
) -> dict:
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO translation_history (user_id, direction, source_text, translated_text, confidence)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user_id, direction, source_text, translated_text, float(confidence)),
        )
        row = conn.execute(
            "SELECT * FROM translation_history WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()
        return dict(row)


def get_translation_history(user_id: int, limit: int = 50) -> list:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT * FROM translation_history
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ?
            """,
            (user_id, limit),
        ).fetchall()
        return [dict(r) for r in rows]


def delete_translation_history_item(user_id: int, item_id: int) -> bool:
    with get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM translation_history WHERE id = ? AND user_id = ?", (item_id, user_id)
        )
        return cursor.rowcount > 0


def clear_translation_history(user_id: int) -> None:
    with get_connection() as conn:
        conn.execute("DELETE FROM translation_history WHERE user_id = ?", (user_id,))


def record_learning_attempt(user_id: int, sign_key: str, category: str, success: bool) -> dict:
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM learning_progress WHERE user_id = ? AND sign_key = ?",
            (user_id, sign_key),
        ).fetchone()
        if existing:
            attempts = existing["attempts"] + 1
            successes = existing["successes"] + (1 if success else 0)
            mastery = min(100, round((successes / max(attempts, 1)) * 100))
            if success and existing["mastery_score"] >= 70:
                mastery = min(100, max(mastery, existing["mastery_score"] + 10))
            completed = 1 if (successes >= 2 or existing["completed"]) else 0
            conn.execute(
                """
                UPDATE learning_progress
                SET attempts = ?, successes = ?, mastery_score = ?, completed = ?, last_practiced = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (attempts, successes, mastery, completed, existing["id"]),
            )
        else:
            attempts = 1
            successes = 1 if success else 0
            mastery = 85 if success else 20
            completed = 1 if success else 0
            conn.execute(
                """
                INSERT INTO learning_progress (user_id, sign_key, category, attempts, successes, mastery_score, completed)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, sign_key, category, attempts, successes, mastery, completed),
            )
        row = conn.execute(
            "SELECT * FROM learning_progress WHERE user_id = ? AND sign_key = ?",
            (user_id, sign_key),
        ).fetchone()
        return dict(row)


def get_learning_progress(user_id: int) -> list:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT * FROM learning_progress
            WHERE user_id = ?
            ORDER BY last_practiced DESC, id DESC
            """,
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def toggle_favorite_sign(user_id: int, sign_key: str, category: str) -> dict:
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT id FROM favorite_signs WHERE user_id = ? AND sign_key = ?",
            (user_id, sign_key),
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM favorite_signs WHERE id = ?", (existing["id"],))
            return {"sign_key": sign_key, "favorited": False}
        conn.execute(
            "INSERT INTO favorite_signs (user_id, sign_key, category) VALUES (?, ?, ?)",
            (user_id, sign_key, category),
        )
        return {"sign_key": sign_key, "favorited": True}


def get_favorite_signs(user_id: int) -> list:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM favorite_signs WHERE user_id = ? ORDER BY id DESC", (user_id,)
        ).fetchall()
        return [dict(r) for r in rows]


def save_contact_message(name: str, email: str, subject: str, message: str) -> dict:
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO contact_messages (name, email, subject, message)
            VALUES (?, ?, ?, ?)
            """,
            (name.strip(), email.strip(), subject.strip(), message.strip()),
        )
        row = conn.execute(
            "SELECT * FROM contact_messages WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()
        return dict(row)
