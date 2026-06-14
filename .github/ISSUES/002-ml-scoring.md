## 002 - Módulo ML: Scoring e LLM Post-processing

Descrição
--
Implementar o módulo responsável por gerar o Score de Viralização por trecho, utilizando features extraídas da transcrição (velocidade de fala, energia, palavras-chave) e um LLM para refinar rótulos e sumarizações.

Critérios de aceitação
--
- Pipeline que consome transcrição e retorna `moments` com `score`, `label` e `summary`.
- Scripts de treino/ajuste para calibrar pesos do score.
- Endpoints ou workers documentados para integração com o pipeline principal.

Estimativa: 3–6 semanas
