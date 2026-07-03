"""
Clipador — Backend API
Stack: FastAPI + yt-dlp + FFmpeg + OpenAI Whisper
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from routes.video import router as video_router
from routes.clip import router as clip_router

app = FastAPI(
    title="Clipador API",
    description="Backend para criação de clipes com IA",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Em produção, especifique o domínio do frontend
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(video_router, prefix="/api/video", tags=["Video"])
app.include_router(clip_router, prefix="/api/clip", tags=["Clip"])

app.mount("/static", StaticFiles(directory="frontend"), name="static")


@app.get("/")
def root():
    return FileResponse("frontend/index.html")
