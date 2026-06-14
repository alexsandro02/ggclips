## 004 - Infra/CI: Docker, Tests e Workers

Descrição
--
Preparar infraestrutura para execução confiável: Dockerfile(s), docker-compose para serviços (app, redis, worker), GitHub Actions para CI (lint, unit tests) e CD para builds de imagens.

Critérios de aceitação
--
- `Dockerfile` funcional para app e `docker-compose.yml` com Redis e worker.
- GitHub Actions que rodem testes e façam build de imagem.
- Documentação para deploy local e em staging.

Estimativa: 1–2 semanas
