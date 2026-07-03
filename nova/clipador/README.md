### Script opcional para Windows

Há um script PowerShell opcional que baixa um release estático do FFmpeg (essentials), extrai e copia `ffmpeg.exe` para `.venv\Scripts` para facilitar a ativação automática da variável `FFMPEG_LOCATION`:

```powershell
.\scripts\install-ffmpeg-windows.ps1
```

Use este script apenas se confiar na origem do release; você também pode baixar manualmente de https://www.gyan.dev/ffmpeg/builds/ ou do site oficial do FFmpeg.
# Clipador — Backend

Backend da plataforma de criação de clipes com IA.

## Stack

- **FastAPI** — API REST assíncrona
- **yt-dlp** — download de vídeos (YouTube, Twitch, Kick, TikTok, Instagram)
- **OpenAI Whisper** — transcrição de áudio para detecção de momentos
- **FFmpeg** — corte, recorte e queima de legendas

## Instalação

### 1. Pré-requisitos

```bash
# FFmpeg (obrigatório)
sudo apt install ffmpeg        # Ubuntu/Debian
brew install ffmpeg            # macOS

# Python 3.10+
python --version
```

### 2. Configurar o ambiente

```bash
cd clipador
python -m venv .venv
source .venv/bin/activate   # macOS / Linux
# ou
.venv\Scripts\Activate.ps1  # Windows PowerShell
```

### 3. Instalar dependências

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Rodar o servidor

```bash
uvicorn main:app --reload --port 8000
```

Acesse a API: http://localhost:8000/docs

Acesse o front-end: http://localhost:8000/

## Front-end

O front-end estático está servido diretamente por FastAPI a partir de `frontend/index.html`.

## FFmpeg e variável de ambiente `FFMPEG_LOCATION`

O backend depende do FFmpeg/ffprobe para cortar e processar vídeos. Por padrão o sistema espera que `ffmpeg` e `ffprobe` estejam disponíveis no `PATH`. Alternativamente você pode apontar explicitamente para o binário usando a variável de ambiente `FFMPEG_LOCATION`.

- Exemplo (Windows PowerShell):

```powershell
# Definir temporariamente
$env:FFMPEG_LOCATION = 'C:\Program Files\ffmpeg\bin\ffmpeg.exe'

# Iniciar servidor (na mesma sessão)
uvicorn main:app --reload --port 8000
```

- Exemplo (Windows CMD):

```cmd
set FFMPEG_LOCATION=C:\"Program Files"\ffmpeg\bin\ffmpeg.exe
uvicorn main:app --reload --port 8000
```

- Exemplo (macOS / Linux):

```bash
export FFMPEG_LOCATION=/usr/local/bin/ffmpeg
uvicorn main:app --reload --port 8000
```

Observação: os scripts de ativação da virtualenv foram atualizados para definir automaticamente `FFMPEG_LOCATION` quando um binário `ffmpeg`/`ffmpeg.exe` existir dentro de `.venv/Scripts`. Para garantir que a variável seja aplicada, reative a venv depois de instalar ou copiar o binário.

Se preferir instalar FFmpeg globalmente no sistema, siga a seção "Pré-requisitos" acima (Linux/macOS) ou baixe um release estático do site oficial para Windows e adicione o diretório `bin` ao `PATH`.

## Continuous Integration

A pipeline de CI está configurada em `.github/workflows/ci.yml` para:

- instalar dependências
- verificar imports e sintaxe com `python -m py_compile`
- validar o projeto em múltiplas versões do Python

---

## Endpoints

### `POST /api/video/analyze`
Analisa o vídeo e detecta os melhores momentos.

```json
{
  "url": "https://youtube.com/watch?v=XXXXX",
  "max_moments": 5
}
```

Resposta:
```json
{
  "job_id": "uuid",
  "status": "pending",
  "message": "..."
}
```

### `GET /api/video/status/{job_id}`
Acompanha o progresso da análise.

```json
{
  "status": "done",
  "progress": 100,
  "result": {
    "title": "Nome do vídeo",
    "duration": 3600,
    "moments": [
      {
        "start": "0:12",
        "end": "0:52",
        "label": "Momento épico detectado",
        "score": 97,
        "tag": "hype",
        "tag_label": "Hype"
      }
    ]
  }
}
```

### `POST /api/clip/create`
Cria o clipe final com legenda e exporta.

```json
{
  "video_url": "https://youtube.com/watch?v=XXXXX",
  "start_time": "0:12",
  "end_time": "0:52",
  "aspect_ratio": "9:16",
  "caption": {
    "text": "QUE CLUTCH ABSURDO!",
    "style": "tiktok",
    "position": "bottom",
    "color": "#ffffff",
    "font_size": 42
  },
  "output_quality": "high"
}
```

Retorna o arquivo `.mp4` para download direto.

---

## Estilos de legenda disponíveis

| Estilo     | Descrição                          |
|------------|------------------------------------|
| `tiktok`   | Maiúsculo com contorno preto       |
| `karaoke`  | Texto dourado                      |
| `neon`     | Verde ciano brilhante              |
| `shadow`   | Sombra suave                       |
| `outline`  | Contorno espesso                   |
| `box`      | Caixa preta semitransparente       |
| `gradient` | Vermelho/laranja (simula gradiente)|
| `minimal`  | Minúsculo, fino, discreto          |

## Aspect Ratios

| Valor       | Resolução   | Plataformas              |
|-------------|-------------|--------------------------|
| `9:16`      | 1080×1920   | TikTok, Reels, Shorts    |
| `16:9`      | 1920×1080   | YouTube, Twitch          |
| `1:1`       | 1080×1080   | Instagram, Twitter       |
| `original`  | original    | Sem alteração            |

## Modelo Whisper

Troque o modelo em `services/analyzer.py` conforme sua necessidade:

| Modelo   | Velocidade | Precisão |
|----------|-----------|---------|
| `tiny`   | Rápido    | Baixa   |
| `base`   | Médio     | Média   |
| `small`  | Lento     | Alta    |
| `medium` | Muito lento| Muito alta |

---

## Estrutura do projeto

```
clipador/
├── main.py                  # Entry point FastAPI
├── requirements.txt
├── routes/
│   ├── video.py             # Análise de vídeo
│   └── clip.py              # Exportação do clipe
└── services/
    ├── downloader.py        # yt-dlp (download)
    ├── analyzer.py          # Whisper + detecção de momentos
    └── editor.py            # FFmpeg (corte + legenda)
```
