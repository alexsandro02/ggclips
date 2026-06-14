## 001 - PoC: Pipeline Básico (Whisper + FFmpeg)

Descrição
--
Criar um proof-of-concept que realiza: 1) extração de áudio de uma URL ou upload; 2) transcrição com Whisper (local ou API); 3) detecção heurística dos melhores trechos; 4) render de um clipe 9:16 via FFmpeg.

Critérios de aceitação
--
- Endpoint `POST /api/video/analyze` que retorna `job_id` e inicia processamento em background.
- Endpoint `GET /api/video/status/{job_id}` retorna status e top-N trechos detectados.
- `POST /api/clip/create` deve gerar um MP4 recortado em 9:16 com legenda simples.
- Documentação mínima com comandos para rodar localmente e dependências (FFmpeg, Python libs).

Estimativa: 2–4 semanas
