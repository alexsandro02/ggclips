"""
Serviço de edição de clipes com FFmpeg.

Funcionalidades:
  - Corte preciso de trechos (sem re-encode para cortes simples)
  - Recorte para aspect ratio (9:16, 16:9, 1:1)
  - Queima de legenda com 8 estilos diferentes
  - Qualidade configurável
"""

import os
import asyncio
from typing import Optional

FONT_PATH_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "C:\\Windows\\Fonts\\arialbd.ttf",
    "C:\\Windows\\Fonts\\segoeui.ttf",
    "/Library/Fonts/Arial Bold.ttf",
]
FONT_PATH = next((path for path in FONT_PATH_CANDIDATES if os.path.exists(path)), None)


def _fontfile():
    return f":fontfile={FONT_PATH}" if FONT_PATH else ""

# Filtros FFmpeg por estilo de legenda
CAPTION_STYLES = {
    "tiktok": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text)}':fontsize={size}:fontcolor={color}{_fontfile()}:x=(w-text_w)/2:y={y}:"
        f"borderw=3:bordercolor=black"
    ),
    "karaoke": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text)}':fontsize={size}:fontcolor=gold{_fontfile()}:x=(w-text_w)/2:y={y}:"
        f"borderw=3:bordercolor=black"
    ),
    "neon": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text)}':fontsize={size}:fontcolor=0x00ffcc{_fontfile()}:x=(w-text_w)/2:y={y}:"
        f"borderw=2:bordercolor=0x00ffcc"
    ),
    "shadow": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text)}':fontsize={size}:fontcolor={color}{_fontfile()}:x=(w-text_w)/2:y={y}:"
        f"shadowx=3:shadowy=3:shadowcolor=black@0.8"
    ),
    "outline": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text)}':fontsize={size}:fontcolor={color}{_fontfile()}:x=(w-text_w)/2:y={y}:"
        f"borderw=4:bordercolor=black"
    ),
    "box": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text)}':fontsize={int(size*0.8)}:fontcolor={color}{_fontfile()}:x=(w-text_w)/2:y={y}:"
        f"box=1:boxcolor=black@0.7:boxborderw=8"
    ),
    "gradient": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text)}':fontsize={size}:fontcolor=0xff6b6b{_fontfile()}:x=(w-text_w)/2:y={y}:"
        f"borderw=2:bordercolor=black"
    ),
    "minimal": lambda text, color, size, y: (
        f"drawtext=text='{_esc(text).lower()}':fontsize={int(size*0.7)}:fontcolor={color}@0.9{_fontfile()}:x=(w-text_w)/2:y={y}"
    ),
}

ASPECT_RATIOS = {
    "9:16":     "crop=ih*9/16:ih:(iw-ih*9/16)/2:0,scale=1080:1920",
    "16:9":     "scale=1920:1080",
    "1:1":      "crop=min(iw\\,ih):min(iw\\,ih):(iw-min(iw\\,ih))/2:(ih-min(iw\\,ih))/2,scale=1080:1080",
    "original": "copy",
}

QUALITY_PRESETS = {
    "high":   {"crf": "18", "preset": "slow"},
    "medium": {"crf": "23", "preset": "medium"},
    "low":    {"crf": "28", "preset": "fast"},
}


async def create_clip(
    url: str,
    start: str,
    end: str,
    aspect_ratio: str,
    caption: Optional[dict],
    output_path: str,
    quality: str = "high",
) -> str:
    """Pipeline completo: download → corte → efeito → legenda → exportação."""

    from services.downloader import download_video_segment

    # 1. Baixar segmento
    raw_path = output_path.replace(".mp4", "_raw.mp4")
    await asyncio.to_thread(download_video_segment, url, start, end, raw_path)

    # 2. Montar filtros de vídeo
    vf_parts = []

    ar_filter = ASPECT_RATIOS.get(aspect_ratio, "copy")
    if ar_filter != "copy":
        vf_parts.append(ar_filter)

    if caption and caption.get("text"):
        y = _caption_y(caption.get("position", "bottom"), aspect_ratio)
        style_fn = CAPTION_STYLES.get(caption["style"], CAPTION_STYLES["tiktok"])
        cap_filter = style_fn(
            caption["text"],
            caption.get("color", "#ffffff").replace("#", "0x"),
            caption.get("font_size", 42),
            y,
        )
        vf_parts.append(cap_filter)

    vf = ",".join(vf_parts) if vf_parts else None
    q = QUALITY_PRESETS.get(quality, QUALITY_PRESETS["medium"])

    # 3. Montar comando FFmpeg
    ffmpeg_bin = os.environ.get("FFMPEG_LOCATION", "ffmpeg")
    # Allow FFMPEG_LOCATION to be either full path to binary or a directory
    if ffmpeg_bin and os.path.isdir(ffmpeg_bin):
        ffmpeg_bin = os.path.join(ffmpeg_bin, "ffmpeg.exe" if os.name == 'nt' else 'ffmpeg')
    cmd = [ffmpeg_bin, "-y", "-i", raw_path]
    if vf:
        cmd += ["-vf", vf]
    cmd += [
        "-c:v", "libx264",
        "-crf", q["crf"],
        "-preset", q["preset"],
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        output_path,
    ]

    # 4. Executar FFmpeg
    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    _, stderr = await proc.communicate()

    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg falhou: {stderr.decode()[-500:]}")

    # 5. Limpar arquivo temporário
    if os.path.exists(raw_path):
        os.remove(raw_path)

    return output_path


def _caption_y(position: str, aspect_ratio: str) -> str:
    if aspect_ratio == "9:16":
        positions = {"bottom": "h*0.85", "center": "(h-text_h)/2", "top": "h*0.08"}
    else:
        positions = {"bottom": "h*0.88", "center": "(h-text_h)/2", "top": "h*0.06"}
    return positions.get(position, "h*0.88")


def _esc(text: str) -> str:
    """Escapa caracteres especiais para o filtro drawtext do FFmpeg."""
    return text.replace("'", "\\'").replace(":", "\\:").replace(",", "\\,")
