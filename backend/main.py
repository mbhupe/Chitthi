
import os
import re
import sqlite3
import secrets
import hashlib

from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import (
    FastAPI,
    HTTPException,
    Depends,
    Request,
    Response,
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pwdlib import PasswordHash


# --------------------------------------------------
# 1. APPLICATION CONFIGURATION
# --------------------------------------------------

app = FastAPI(title="Chithi API")

BASE_DIR = Path(__file__).resolve().parent
DATABASE = Path(
    os.getenv("CHITHI_DATABASE", str(BASE_DIR / "chithi.db"))
)
FRONTEND_ORIGIN = os.getenv(
    "FRONTEND_ORIGIN",
    "http://localhost:3000"
)

APP_ENV = os.getenv("APP_ENV", "development")
COOKIE_SECURE = APP_ENV == "production"

SESSION_DURATION_DAYS = 7

password_hash = PasswordHash.recommended()


# --------------------------------------------------
# 2. CORS CONFIGURATION
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


# --------------------------------------------------
# 3. DATABASE CONNECTION
# --------------------------------------------------

def get_connection():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize_database():

    connection = get_connection()

    # User accounts
    connection.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Login sessions
    connection.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
                ON DELETE CASCADE
        )
    """)

    # Existing letters table is preserved.
    connection.execute("""
        CREATE TABLE IF NOT EXISTS letters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_name TEXT NOT NULL,
            recipient_name TEXT NOT NULL,
            relationship TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Add user_id to an existing letters table if necessary.
    columns = [
        row["name"]
        for row in connection.execute(
            "PRAGMA table_info(letters)"
        ).fetchall()
    ]

    if "user_id" not in columns:
        connection.execute("""
            ALTER TABLE letters
            ADD COLUMN user_id INTEGER REFERENCES users(id)
        """)

    connection.execute("""
        CREATE INDEX IF NOT EXISTS idx_letters_user_id
        ON letters(user_id)
    """)

    connection.execute("""
        CREATE INDEX IF NOT EXISTS idx_sessions_user_id
        ON sessions(user_id)
    """)

    connection.commit()
    connection.close()


initialize_database()


# --------------------------------------------------
# 4. REQUEST DATA MODELS
# --------------------------------------------------

class UserCreate(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=12, max_length=128)


class UserLogin(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class LetterCreate(BaseModel):
    sender_name: str = Field(min_length=1, max_length=100)
    recipient_name: str = Field(min_length=1, max_length=100)
    relationship: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1, max_length=20000)


# --------------------------------------------------
# 5. SECURITY HELPERS
# --------------------------------------------------

def hash_session_token(token: str) -> str:
    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def verify_origin(request: Request):
    """
    Allow browser requests only from the configured frontend.
    This is an additional CSRF defense.
    """

    origin = request.headers.get("origin")

    if origin != FRONTEND_ORIGIN:
        raise HTTPException(
            status_code=403,
            detail="Request origin not allowed"
        )


def create_session(user_id: int) -> str:

    # Generate a random secret for the browser cookie.
    token = secrets.token_urlsafe(32)

    # Store only its SHA-256 hash in the database.
    token_hash = hash_session_token(token)

    expires_at = (
        datetime.now(timezone.utc)
        + timedelta(days=SESSION_DURATION_DAYS)
    ).isoformat()

    connection = get_connection()

    connection.execute("""
        INSERT INTO sessions (token_hash, user_id, expires_at)
        VALUES (?, ?, ?)
    """, (token_hash, user_id, expires_at))

    connection.commit()
    connection.close()

    return token


def set_session_cookie(response: Response, token: str):

    response.set_cookie(
        key="chithi_session",
        value=token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=SESSION_DURATION_DAYS * 24 * 60 * 60,
        path="/",
    )


def get_current_user(request: Request):

    token = request.cookies.get("chithi_session")

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Please log in"
        )

    token_hash = hash_session_token(token)

    connection = get_connection()

    session = connection.execute("""
        SELECT users.id, users.email, sessions.expires_at
        FROM sessions
        JOIN users ON users.id = sessions.user_id
        WHERE sessions.token_hash = ?
    """, (token_hash,)).fetchone()

    if not session:
        connection.close()
        raise HTTPException(
            status_code=401,
            detail="Invalid session"
        )

    expiry = datetime.fromisoformat(session["expires_at"])

    if expiry <= datetime.now(timezone.utc):
        connection.execute(
            "DELETE FROM sessions WHERE token_hash = ?",
            (token_hash,)
        )
        connection.commit()
        connection.close()

        raise HTTPException(
            status_code=401,
            detail="Session expired. Please log in again."
        )

    connection.close()

    return {
        "id": session["id"],
        "email": session["email"],
    }


# --------------------------------------------------
# 6. BASIC HEALTH CHECK
# --------------------------------------------------

@app.get("/health")
def health_check():
    return {"status": "healthy"}
@app.get("/")
def home():
    return {
        "message": "Welcome to Chithi API",
        "status": "running"
    }


# --------------------------------------------------
# 7. USER REGISTRATION
# --------------------------------------------------

@app.post("/register")
def register(
    user: UserCreate,
    request: Request
):

    verify_origin(request)

    email = user.email.strip().lower()

    # Basic email syntax check.
    if not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        email
    ):
        raise HTTPException(
            status_code=400,
            detail="Please provide a valid email address."
        )

    # Hash the password before storing it.
    hashed_password = password_hash.hash(user.password)

    connection = get_connection()

    try:
        cursor = connection.execute("""
            INSERT INTO users (email, password_hash)
            VALUES (?, ?)
        """, (email, hashed_password))

        user_id = cursor.lastrowid

        connection.commit()

    except sqlite3.IntegrityError:
        connection.close()

        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists."
        )

    connection.close()

    return {
        "message": "Account created successfully",
        "user_id": user_id
    }


# --------------------------------------------------
# 8. USER LOGIN
# --------------------------------------------------

@app.post("/login")
def login(
    credentials: UserLogin,
    request: Request,
    response: Response
):

    verify_origin(request)

    email = credentials.email.strip().lower()

    connection = get_connection()

    user = connection.execute("""
        SELECT id, email, password_hash
        FROM users
        WHERE email = ?
    """, (email,)).fetchone()

    connection.close()

    # Use the same error for an unknown email or bad password.
    if not user or not password_hash.verify(
        credentials.password,
        user["password_hash"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password."
        )

    token = create_session(user["id"])

    set_session_cookie(response, token)

    return {
        "message": "Login successful",
        "email": user["email"]
    }


# --------------------------------------------------
# 9. CHECK CURRENT LOGIN
# --------------------------------------------------

@app.get("/me")
def me(user: dict = Depends(get_current_user)):

    return {
        "id": user["id"],
        "email": user["email"]
    }


# --------------------------------------------------
# 10. LOGOUT
# --------------------------------------------------

@app.post("/logout")
def logout(
    request: Request,
    response: Response
):

    verify_origin(request)

    token = request.cookies.get("chithi_session")

    if token:

        token_hash = hash_session_token(token)

        connection = get_connection()

        connection.execute(
            "DELETE FROM sessions WHERE token_hash = ?",
            (token_hash,)
        )

        connection.commit()
        connection.close()

    response.delete_cookie(
        key="chithi_session",
        path="/",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
    )

    return {"message": "Logged out successfully"}


# --------------------------------------------------
# 11. CREATE A PRIVATE LETTER
# --------------------------------------------------

@app.post("/letters")
def create_letter(
    letter: LetterCreate,
    request: Request,
    user: dict = Depends(get_current_user)
):

    verify_origin(request)

    values = [
        letter.sender_name.strip(),
        letter.recipient_name.strip(),
        letter.relationship.strip(),
        letter.content.strip(),
    ]

    if not all(values):
        raise HTTPException(
            status_code=400,
            detail="All fields are required."
        )

    connection = get_connection()

    cursor = connection.execute("""
        INSERT INTO letters (
            user_id,
            sender_name,
            recipient_name,
            relationship,
            content
        )
        VALUES (?, ?, ?, ?, ?)
    """, (
        user["id"],
        *values
    ))

    letter_id = cursor.lastrowid

    connection.commit()
    connection.close()

    return {
        "message": "Letter saved successfully",
        "id": letter_id
    }


# --------------------------------------------------
# 12. GET ONLY THE CURRENT USER'S LETTERS
# --------------------------------------------------

@app.get("/letters")
def get_letters(
    user: dict = Depends(get_current_user)
):

    connection = get_connection()

    rows = connection.execute("""
        SELECT *
        FROM letters
        WHERE user_id = ?
        ORDER BY created_at DESC
    """, (user["id"],)).fetchall()

    letters = [dict(row) for row in rows]

    connection.close()

    return letters


# --------------------------------------------------
# 13. DELETE ONLY THE CURRENT USER'S LETTERS
# --------------------------------------------------

@app.delete("/letters/{letter_id}")
def delete_letter(
    letter_id: int,
    request: Request,
    user: dict = Depends(get_current_user)
):

    verify_origin(request)

    connection = get_connection()

    cursor = connection.execute("""
        DELETE FROM letters
        WHERE id = ? AND user_id = ?
    """, (letter_id, user["id"]))

    connection.commit()

    deleted = cursor.rowcount

    connection.close()

    if deleted == 0:
        raise HTTPException(
            status_code=404,
            detail="Letter not found"
        )

    return {
        "message": "Letter deleted successfully"
    }
