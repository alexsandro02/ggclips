"""
Rotas de criação e exportação de clipes:
  POST /api/clip/create   → corta vídeo, adiciona legenda, exporta
"""

import os
import tempfile
import uuid
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional
from services.editor import create_clip

router = APIRouter()

EXPORT_DIR = os.path.join(tempfile.gettempdir(), "clipador_exports")
os.makedirs(EXPORT_DIR, exist_ok=True)


class CaptionOptions(BaseModel):
    text: str
    style: str = "tiktok"       # tiktok | karaoke | neon | shadow | outline | box | gradient | minimal
    position: str = "bottom"    # bottom | center | top
    color: str = "#ffffff"
    font_size: int = 42


class ClipRequest(BaseModel):
    video_url: str
    start_time: str             # formato "MM:SS" ou "HH:MM:SS"
    end_time: str
    aspect_ratio: str = "16:9"  # "16:9" | "9:16" | "1:1" | "original"
    caption: Optional[CaptionOptions] = None
    output_quality: str = "high"  # "high" | "medium" | "low"


@router.post("/create")
async def create_clip_endpoint(req: ClipRequest):
    """
    Cria o clipe final:
    1. Baixa o vídeo com yt-dlp
    2. Corta com FFmpeg
    3. Recorta para aspect ratio escolhido
    4. Queima legenda com FFmpeg drawtext
    5. Retorna arquivo para download
    """
    output_path = os.path.join(EXPORT_DIR, f"clip_{uuid.uuid4().hex[:8]}.mp4")

    try:
        result_path = await create_clip(
            url=req.video_url,
            start=req.start_time,
            end=req.end_time,
            aspect_ratio=req.aspect_ratio,
            caption=req.caption.dict() if req.caption else None,
            output_path=output_path,
            quality=req.output_quality,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao criar clipe: {str(e)}")

    return FileResponse(
        path=result_path,
        media_type="video/mp4",
        filename=os.path.basename(result_path),
    )
