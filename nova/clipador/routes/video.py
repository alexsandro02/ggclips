"""
Rotas de análise de vídeo:
  POST /api/video/analyze   → baixa metadados + detecta melhores momentos
  GET  /api/video/status    → status do processamento
"""

import uuid
import asyncio
from urllib.parse import urlparse
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from services.downloader import download_video_info
from services.downloader import ffmpeg_available
from services.analyzer import detect_best_moments

router = APIRouter()

# Armazena status dos jobs (em produção, use Redis)
jobs: dict = {}


class AnalyzeRequest(BaseModel):
    url: str
    max_moments: int = 5


class AnalyzeResponse(BaseModel):
    job_id: str
    status: str
    message: str


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_video(req: AnalyzeRequest, bg: BackgroundTasks):
    """
    Recebe URL do vídeo, inicia análise em background.
    Suporta: YouTube, Twitch, Kick, TikTok, Instagram.
    """
    job_id = str(uuid.uuid4())
    jobs[job_id] = {"status": "pending", "progress": 0, "result": None}

    bg.add_task(_run_analysis, job_id, req.url, req.max_moments)

    return AnalyzeResponse(
        job_id=job_id,
        status="pending",
        message="Análise iniciada. Use /status/{job_id} para acompanhar.",
    )


@router.get("/status/{job_id}")
def get_status(job_id: str):
    """Retorna status e resultado da análise."""
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job não encontrado")
    return job


async def _run_analysis(job_id: str, url: str, max_moments: int):
    """Pipeline assíncrono de análise."""
    try:
        # Verify ffmpeg availability early to provide clearer error messages
        if not ffmpeg_available():
            jobs[job_id]["status"] = "error"
            jobs[job_id]["error"] = "FFmpeg/ffprobe not available on server PATH"
            return
        # 1. Baixar metadados e áudio
        jobs[job_id]["status"] = "downloading"
        jobs[job_id]["progress"] = 10
        video_info = await asyncio.to_thread(download_video_info, url)

        # 2. Detectar melhores momentos com IA
        jobs[job_id]["status"] = "analyzing"
        jobs[job_id]["progress"] = 50
        moments = await asyncio.to_thread(
            detect_best_moments,
            video_info["audio_path"],
            video_info["duration"],
            max_moments,
        )

        # 3. Finalizar
        jobs[job_id]["status"] = "done"
        jobs[job_id]["progress"] = 100
        # include source url and host
        parsed = urlparse(url)
        source_host = parsed.hostname or video_info.get('platform') or 'unknown'
        jobs[job_id]["result"] = {
            "title": video_info["title"],
            "duration": video_info["duration"],
            "thumbnail": video_info.get("thumbnail"),
            "platform": video_info.get("platform"),
            "source_url": url,
            "source_host": source_host,
            "moments": moments,
        }

    except Exception as e:
        jobs[job_id]["status"] = "error"
        jobs[job_id]["error"] = str(e)
