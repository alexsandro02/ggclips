**Clipador — Escopo Técnico & Funcional**

Visão geral
--------
Este documento descreve o escopo técnico e funcional para um aplicativo web e mobile equivalente ao OpusClip, focado em transformar vídeos longos em clipes verticais virais de forma totalmente automática. Destina-se a orientar equipes de produto, engenharia e IA na implementação de um MVP escalável.

**Objetivo:** Automação end-to-end para transformar conteúdo longo (podcasts, lives, vlogs) em clipes verticais (9:16) otimizados para retenção e engajamento.

MVP — escopo resumido
--------------------
- Upload/URL (YouTube/Twitch) → transcrição automática (Whisper/streaming)
- Extração automática dos 10 melhores trechos com Score de Viralização
- Edição: corte, recorte para 9:16 com centralização automática de rosto(s)
- Legendas palavra-a-palavra com destaque e emojis sugeridos
- Remoção automática de silêncios e fillers (jump-cuts)
- Interface web com fluxo em 1 clique e previews dos 10 clipes gerados

**Módulos de IA & UX**
----------------------

**1. Módulo de Transcrição e Análise de Contexto**

- Propósito: transcrever o áudio com timestamps precisos e extrair sinais de retenção (ganchos) para cada trecho, produzindo um "Score de Viralização".
- Entradas: arquivo de áudio/video, metadados (duração, fps), idioma (auto-detect).
- Saídas: segmentos transcritos com timestamps, features por segmento (palavras-chave, velocidade de fala, energia, tags) e score por trecho.

- Arquitetura e algoritmos:
  - ASR: Whisper (ou serviço de ASR) para word-level timestamps; streaming preferível para menor latência.
  - LLM post-processing: GPT-family para sumarização por janela, extração de hooks, classificação de sentimento e geração de tags.
  - Features para scoring: densidade de keywords, aumento de volume/pitch, palavras por segundo, novelty (TF-IDF), sinais sociais ("donate", "subscribe").
  - Score: combinação ponderada (0–100), calibrada via few-shot + dados rotulados.

- Pipeline:
  1. Extrair áudio e normalizar.
  2. Rodar ASR → palavras com timestamps.
  3. Agrupar em janelas (15–60s) → extrair features.
  4. LLM classifica/gera: hook label, resumo curto, tags e score.
  5. Ordenar → top N candidatos.

- Métricas: precisão de timestamps ±500ms; cobertura de hooks >=90% no top-10 em validação humana.

**2. Módulo de Visão Computacional (Layout Dinâmico)**

- Propósito: adaptar o frame ao formato 9:16 centralizando rostos e aplicar split-screen quando houver múltiplos interlocutores.
- Entradas: frames amostrados, timestamps do trecho, parâmetros de recorte.
- Saídas: plano de crop/transform por frame ou keyframe, tipo de layout (single, split, PiP).

- Lógica e algos:
  - Detecção de rosto: MediaPipe / MTCNN para bounding boxes.
  - Rastreamento: SORT/DeepSORT para persistência de identidade por frames.
  - Centralização 9:16: calcular crop box que contenha a face(s) primária(s), aplicar smoothing (lerp) entre keyframes.
  - Split-screen: ativado se duas faces estiverem ativas simultaneamente > X% do tempo; escolher side-by-side, PiP ou grid conforme contexto.
  - Constraints: limitar zoom (ex.: max 1.6×), respeitar safe-area (legendas/HUD).

- Implementação: amostrar 2–5 fps para análise; gerar filtros FFmpeg (`crop`, `scale`, `overlay`) para render offline.

**3. Módulo de Retenção Visual e Legendas**

- Propósito: gerar legendas palavra-por-palavra com destaque dinâmico, inserir emojis e B-rolls contextuais.
- Entradas: transcrição tokenizada, tags/contexto do LLM.
- Saídas: arquivo ASS/SRT enriquecido, timeline de overlays (emojis, B-roll), estilos por token.

- Componentes:
  - Word-level captions: converter token timestamps para ASS (ou WebVTT + CSS) para efeitos por-palavra.
  - Destaques: colorir/encaixar palavras-chave com animações (scale/fade) em picos de engajamento.
  - Emojis: LLM mapeia intents → emoji set; regra UX limita quantidade por frase.
  - B-roll: buscar assets por keywords (ou gerar via modelos de imagem) e inserir como overlays de 1–4s.

- Render: para produção, usar ASS/FFmpeg; para preview web usar WebVTT+CSS animado ou vídeo pré-renderizado de baixa resolução.

**4. Módulo de Edição Inteligente de Áudio (Jump Cuts)**

- Propósito: remover silêncios longos, hesitações e fillers mantendo coerência.
- Entradas: áudio, transcrição com confidences.
- Saídas: timeline editada com cortes aplicados (e.g., json diff) e áudio final com crossfades.

- Algoritmo:
  - VAD para pauses > threshold.
  - Identificação de fillers por tokens ("tipo", "hã", "né") + prosódia (pitch/energia).
  - Remoção/compactação: reduzir pausas grandes para 200–300ms; remover fillers isolados; aplicar micro crossfades (5–40ms).
  - Coerência: opcional LLM quick-check para frases sensíveis.

- Meta qualidade: remover 70–90% dos fillers detectados com <3% de remoções incorretas em validação humana.

**5. Interface do Usuário (Fluxo em 1 Clique)**n
- Objetivo: permitir que com um único clique o usuário gere 10 clipes prontos com títulos e thumbnails gerados automaticamente.

- Jornada do usuário:
  1. Tela inicial: botão para colar URL (YouTube/Twitch) ou upload; botão `Analisar (1-Click)`.
  2. Enfileirar job: feedback imediato (job id, notificações push/email opcional).
  3. Página de progresso: etapas (Transcrição → Análise → Edição → Render) com barra e logs.
  4. Resultado: galeria com 10 clipes (preview mute loop), cada um com: play, download, editar, re-gerar; 3 títulos gerados pela IA; miniatura automática.
  5. Edição rápida: ajuste de in/out, legenda, troca de B-roll, re-render rápido.

- Títulos e thumbnails:
  - LLM gera 3 opções por clipe (curto/chamativo; explicativo; pergunta).
  - Miniatura: frame do pico + overlay texto curto; gerar 2 variantes.

- Mobile: previews em baixa resolução e download do arquivo final do servidor; UI touch-first.

Integrações & Infraestrutura
---------------------------
- Arquitetura de microsserviços: `api` (FastAPI), `transcription` worker, `analysis` (LLM), `vision` worker, `editor` (FFmpeg workers), `jobs` (Redis + Celery/RQ), `storage` (S3/MinIO).
- Requisitos HW: GPUs (inferência LLM e Whisper-large), workers CPU para FFmpeg; escalonamento via Kubernetes.
- Armazenamento: S3 para assets; expiração automática (configurável) para limpar dados de usuários.

Privacidade & compliance
------------------------
- Permitir exclusão de dados por usuário e TTL configurável para arquivos temporários.
- Tratamento de conteúdo protegido por direitos autorais: políticas de uso e disclaimer; apenas processar conteúdo enviado/provisto pelo usuário.

Observabilidade & métricas
--------------------------
- Métricas: job latency, throughput, error rate por etapa, storage usage.
- Qualidade: avaliações humanas sobre top-N, taxas de clique em títulos gerados.

Roadmap & entregáveis
---------------------
- Fase 0 (PoC, 2–4 semanas): pipeline básico com Whisper + FFmpeg crop + heurística de scoring.
- Fase 1 (MVP, 6–10 semanas): LLM scoring, captions ASS, split-screen básico, UI 1-click.
- Fase 2 (Escala, 3+ meses): auto-B-roll, modelos customizados, mobile parity, A/B testing.

Estimativa de time (alto nível)
-------------------------------
- Equipe sugerida para MVP: 2–4 engenheiros backend, 1–2 engenheiros ML, 1 frontend, 1 PM/Designer — 6–10 semanas.

Exemplos de endpoints (MVP)
---------------------------
- `POST /api/video/analyze` — corpo: `{ url, max_moments }`
- `GET /api/video/status/{job_id}`
- `POST /api/clip/create` — corpo: `{ video_url, start_time, end_time, caption, aspect_ratio }`

Conclusão
---------
Documento pronto para divisão em tickets e estimativas mais finas. Recomenda-se iniciar PoC focado em qualidade de transcrição + scoring e render 9:16 antes de investir em B-roll/auto-creative assets.

### Implementação atual do Clipador

O projeto atual já inclui um MVP funcional com:

- FastAPI backend que expõe `POST /api/video/analyze`, `GET /api/video/status/{job_id}` e `POST /api/clip/create`
- front-end estático em `frontend/index.html` servido por FastAPI
- análise de vídeo com `yt-dlp` e detecção de momentos via Whisper ou fallback heurístico
- geração de clipes com FFmpeg, recorte de aspecto e legendas estilizadas
- UI de sugestão de momentos, preenchimento automático de intervalos e download do MP4

### Próximos passos recomendados

- validar o fluxo full stack com URLs reais de vídeo
- adicionar testes unitários básicos para rotas e serviços
- dockerizar o backend e criar um container de desenvolvimento
- configurar CI/CD completo com build, lint e testes
