"""Idempotent CLI helper to bootstrap or promote an Admin user on PostgreSQL/Neon."""

import os
import sys

from sqlalchemy import select

from app.core.database import SessionLocal, init_db
from app.core.security import hash_password
from app.models.user import User
from app.schemas.auth import validate_password_policy


def main() -> int:
    """Create or promote an admin account using ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD."""
    name = os.environ.get("ADMIN_NAME", "").strip()
    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    password = os.environ.get("ADMIN_PASSWORD", "")

    if not name or not email or "@" not in email or not password:
        print(
            "Error: Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables.",
            file=sys.stderr,
        )
        return 1

    try:
        validate_password_policy(password)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    init_db()
    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None:
            existing.role = "admin"
            existing.name = name
            existing.password_hash = hash_password(password)
            db.commit()
            print(f"Updated existing user '{email}' to role='admin'.")
            return 0

        admin = User(
            name=name,
            email=email,
            password_hash=hash_password(password),
            role="admin",
        )
        db.add(admin)
        db.commit()
        print(f"Created admin user '{email}'.")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
