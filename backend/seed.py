"""Idempotent seed script: loads .syntera/test-accounts.json into the users table.

Run from the repo root:  python3 -m backend.seed
Passwords are read only from the JSON file and are never printed or logged.
"""

import json
from pathlib import Path

from backend.auth import get_password_hash
from backend.database import Base, engine, SessionLocal
from backend.models import User

ACCOUNTS_PATH = Path(__file__).resolve().parent.parent / ".syntera" / "test-accounts.json"


def username_from_email(email: str) -> str:
    return email.split("@", 1)[0]


def main() -> None:
    accounts = json.loads(ACCOUNTS_PATH.read_text())
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        for account in accounts:
            email = account["email"]
            existing = db.query(User).filter(User.email == email).first()
            if existing is not None:
                # Idempotent: never duplicate or overwrite an existing user.
                continue
            db.add(
                User(
                    email=email,
                    username=username_from_email(email),
                    hashed_password=get_password_hash(account["password"]),
                    role=account.get("role", "customer"),
                )
            )
        db.commit()
    print(f"Seed complete: {len(accounts)} account(s) processed.")


if __name__ == "__main__":
    main()
