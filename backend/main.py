from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import settings
from backend.database import Base, engine
import backend.models  # noqa: F401 - ensure models are registered

try:
    Base.metadata.create_all(bind=engine)
except Exception as exc:  # database not reachable yet (e.g. Postgres not running)
    print(f"Warning: could not create database tables: {exc}")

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
