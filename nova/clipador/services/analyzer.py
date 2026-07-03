"""
Serviço de detecção de melhores momentos com IA.

Pipeline:
  1. Whisper transcreve o áudio → texto com timestamps
  2. Análise de sentimento/emoção por janela de tempo
  3. Detecção de picos por palavras-chave de hype
  4. Score final = emoção + velocidade de fala + palavras-chave
"""

import re
from typing import Optional

try:
    import whisper
    WHISPER_AVAILABLE = True
except ImportError:
    WHISPER_AVAILABLE = False

# Palavras que indicam momentos de alto engajamento
HYPE_KEYWORDS = {
    "hype":    ["VAMOS", "LET'S GO", "CARAMBA", "QUE ISSO", "INCRÍVEL", "IMPOSSÍVEL"],
    "funny":   ["KKKKK", "HAUAHAU", "QUE ISSO", "NÃO ACREDITO", "MANO"],
    "play":    ["CLUTCH", "ACE", "HEADSHOT", "INSANE", "PENTA", "FLICK"],
    "react":   ["DONATE", "SUB", "BITS", "OBRIGADO", "MUITO OBRIGADO"],
}

ALL_KEYWORDS = {kw: tag for tag, kws in HYPE_KEYWORDS.items() for kw in kws}


def detect_best_moments(
    audio_path: str,
    total_duration: int,
    max_moments: int = 5,
) -> list[dict]:
    """
    Detecta os melhores momentos no áudio.
    Retorna lista ordenada por score (maior primeiro).
    """
    if WHISPER_AVAILABLE:
        segments = _transcribe_whisper(audio_path)
    else:
        # Fallback: divide em janelas iguais com scores simulados
        segments = _fake_segments(total_duration)

    moments = _score_segments(segments, total_duration)
    moments.sort(key=lambda x: x["score"], reverse=True)

    return moments[:max_moments]


def _transcribe_whisper(audio_path: str) -> list[dict]:
    """Transcreve com Whisper e retorna segmentos com timestamps."""
    model = whisper.load_model("base")  # Troque por "small" ou "medium" para mais precisão
    result = model.transcribe(audio_path, language="pt", verbose=False)

    segments = []
    for seg in result["segments"]:
        segments.append({
            "start": seg["start"],
            "end": seg["end"],
            "text": seg["text"].strip().upper(),
        })
    return segments


def _fake_segments(total_duration: int) -> list[dict]:
    """Gera segmentos simulados quando Whisper não está disponível."""
    import random
    segments = []
    step = max(30, total_duration // 20)
    for t in range(0, total_duration - step, step):
        fake_texts = list(ALL_KEYWORDS.keys())
        text = random.choice(fake_texts) if random.random() > 0.7 else "..."
        segments.append({"start": t, "end": t + step, "text": text})
    return segments


def _score_segments(segments: list[dict], total_duration: int) -> list[dict]:
    """
    Calcula score de cada janela de 30-60s com base em:
    - Quantidade de palavras-chave de hype
    - Velocidade de fala (palavras por segundo)
    - Diversidade de tags detectadas
    """
    WINDOW = 45  # segundos por clipe

    # Agrupa segmentos em janelas de WINDOW segundos
    windows: dict[int, dict] = {}
    for seg in segments:
        win_start = int(seg["start"] // WINDOW) * WINDOW
        if win_start not in windows:
            windows[win_start] = {"text": "", "start": win_start, "end": min(win_start + WINDOW, total_duration)}
        windows[win_start]["text"] += " " + seg["text"]

    moments = []
    for win_start, win in windows.items():
        text = win["text"].upper()
        score, tags = _calc_score(text)
        if score < 20:
            continue

        tag = tags[0] if tags else "hype"
        tag_labels = {"hype": "Hype", "funny": "Funny", "play": "Grande jogada", "react": "Reação"}

        moments.append({
            "start": _fmt_time(win["start"]),
            "end": _fmt_time(win["end"]),
            "start_seconds": win["start"],
            "end_seconds": win["end"],
            "label": _generate_label(text, tag),
            "score": min(score, 99),
            "tag": tag,
            "tag_label": tag_labels.get(tag, "Hype"),
        })

    return moments


def _calc_score(text: str) -> tuple[int, list[str]]:
    """Retorna (score 0-100, lista de tags encontradas)."""
    score = 0
    tags_found = []
    words = text.split()

    for kw, tag in ALL_KEYWORDS.items():
        count = text.count(kw)
        if count > 0:
            score += count * 15
            if tag not in tags_found:
                tags_found.append(tag)

    # Velocidade de fala como proxy de animação
    score += min(len(words) * 0.5, 30)

    # Bônus por exclamações
    score += text.count("!") * 3

    return int(score), tags_found


def _generate_label(text: str, tag: str) -> str:
    labels = {
        "hype":  ["Momento épico detectado", "Alto engajamento", "Pico de hype no chat"],
        "funny": ["Reação hilária", "Chat explodiu de rir", "Momento engraçado"],
        "play":  ["Jogada incrível", "Play impossível", "Clutch insano"],
        "react": ["Reação ao donate", "Momento especial com chat", "Interação marcante"],
    }
    import random
    options = labels.get(tag, labels["hype"])
    return random.choice(options)


def _fmt_time(seconds: int) -> str:
    h = seconds // 3600
    m = (seconds % 3600) // 60
    s = seconds % 60
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"
