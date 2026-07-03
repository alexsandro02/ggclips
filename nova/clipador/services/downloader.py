"""
Serviço de download usando yt-dlp.
Suporta: YouTube, Twitch VODs, Kick, TikTok, Instagram Reels.
"""

import os
import re
import tempfile
import shutil
import yt_dlp

DOWNLOAD_DIR = os.path.join(tempfile.gettempdir(), "clipador_downloads")
os.makedirs(DOWNLOAD_DIR, exist_ok=True)


def ffmpeg_available() -> bool:
    """Return True if ffmpeg and ffprobe are available in PATH."""
    # Check explicit env var first (can be full path or directory)
    ffmpeg_loc = os.environ.get("FFMPEG_LOCATION")
    if ffmpeg_loc:
        # If a file was provided, check that file and its sibling ffprobe exist
        if os.path.isfile(ffmpeg_loc):
            ffprobe_path = os.path.join(os.path.dirname(ffmpeg_loc), "ffprobe.exe" if os.name == 'nt' else 'ffprobe')
            return os.path.exists(ffmpeg_loc) and os.path.exists(ffprobe_path)
        # If a directory was provided, check for executables inside
        if os.path.isdir(ffmpeg_loc):
            ff_path = os.path.join(ffmpeg_loc, "ffmpeg.exe" if os.name == 'nt' else 'ffmpeg')
            ffprobe_path = os.path.join(ffmpeg_loc, "ffprobe.exe" if os.name == 'nt' else 'ffprobe')
            return os.path.exists(ff_path) and os.path.exists(ffprobe_path)
    # Fallback to PATH
    return bool(shutil.which("ffmpeg")) and bool(shutil.which("ffprobe"))


def download_video_info(url: str) -> dict:
    """
    Baixa apenas o áudio (para análise) + metadados.
    O vídeo completo só é baixado na hora de criar o clipe.
    """
    platform = _detect_platform(url)

    ydl_opts = {
        "format": "bestaudio/best",
        "outtmpl": os.path.join(DOWNLOAD_DIR, "%(id)s.%(ext)s"),
        "postprocessors": [{
            "key": "FFmpegExtractAudio",
            "preferredcodec": "mp3",
            "preferredquality": "128",
        }],
        "quiet": True,
        "no_warnings": True,
    }

    # Allow overriding ffmpeg location via env var
    ffmpeg_loc = os.environ.get("FFMPEG_LOCATION")
    if ffmpeg_loc:
        # yt-dlp expects a directory for ffmpeg_location; accept full exe path too
        if os.path.isfile(ffmpeg_loc):
            ffmpeg_loc = os.path.dirname(ffmpeg_loc)
        ydl_opts["ffmpeg_location"] = ffmpeg_loc

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=True)

    audio_path = os.path.join(DOWNLOAD_DIR, f"{info['id']}.mp3")

    return {
        "id": info["id"],
        "title": info.get("title", "Sem título"),
        "duration": info.get("duration", 0),
        "thumbnail": info.get("thumbnail"),
        "platform": platform,
        "audio_path": audio_path,
        "url": url,
    }


def download_video_segment(url: str, start: str, end: str, output_path: str) -> str:
    """
    Baixa apenas o segmento necessário usando --download-sections.
    Muito mais rápido que baixar o vídeo inteiro.
    """
    section = f"*{start}-{end}"

    ydl_opts = {
        "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]",
        "outtmpl": output_path,
        "download_sections": [{"section": section}],
        "quiet": True,
        "no_warnings": True,
    }

    ffmpeg_loc = os.environ.get("FFMPEG_LOCATION")
    if ffmpeg_loc:
        if os.path.isfile(ffmpeg_loc):
            ffmpeg_loc = os.path.dirname(ffmpeg_loc)
        ydl_opts["ffmpeg_location"] = ffmpeg_loc

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        ydl.download([url])

    return output_path


def _detect_platform(url: str) -> str:
    patterns = {
        "youtube": r"(youtube\.com|youtu\.be)",
        "twitch": r"twitch\.tv",
        "kick": r"kick\.com",
        "tiktok": r"tiktok\.com",
        "instagram": r"instagram\.com",
    }
    for name, pattern in patterns.items():
        if re.search(pattern, url, re.IGNORECASE):
            return name
    return "unknown"
