from fastapi import FastAPI
from pathlib import Path

from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.config import settings
from backend.database import Base, engine
import backend.models  # noqa: F401 - ensure models are registered

try:
    Base.metadata.create_all(bind=engine)
except Exception as exc:  # database not reachable yet (e.g. Postgres not running)
    print(f"Warning: could not create database tables: {exc}")

try:
    from backend.seed import main as seed_test_accounts

    seed_test_accounts()
except Exception as exc:  # seeding must never prevent the app from starting
    print(f"Warning: could not seed test accounts: {exc}")

from backend.routers.auth import auth_router
from backend.routers.chats import chats_router

app = FastAPI(title="AgriChat API")

app.include_router(auth_router)
app.include_router(chats_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}

# Serve the static frontend (login.html, register.html, index.html, ./assets)
# from the SAME uvicorn process. Mounted AFTER the API routers so /api routes
# take precedence; html=True makes "/" serve index.html.
FRONTEND_DIR = Path(__file__).resolve().parent.parent
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
