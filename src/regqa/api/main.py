"""FastAPI application entrypoint and CORS setup.

Owner: Member C (Francisco Valentino; see docs/project_spec.md §12.1).
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from threading import Thread

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

from regqa.api.chat import router as chat_router
from regqa.api.pages import get_books
from regqa.api.pages import router as pages_router
from regqa.api.routes import router
from regqa.retrieval import live


def _warm_up() -> None:
    # Loading the search models takes several seconds. Do it before the first question arrives.
    import openai  # noqa: F401

    live.get_retriever()
    get_books()
    live.warm_up()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    Thread(target=_warm_up, daemon=True).start()
    yield


app = FastAPI(
    lifespan=lifespan,
    title="Academic Regulation QA API",
    description="Backend API for Grounded Academic Regulation QA across local and hosted models.",
    version="0.1.0",
)

# CORS setup for frontend development server
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(chat_router)
app.include_router(pages_router)
