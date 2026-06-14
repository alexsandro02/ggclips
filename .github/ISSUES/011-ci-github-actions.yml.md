## 011 - GitHub Actions: CI Workflow (example)

Adicionar workflow de CI básico em `.github/workflows/ci.yml` para lint, testes e build.

Exemplo mínimo
--
```yaml
name: CI

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Set up Python
        uses: actions/setup-python@v4
        with:
          python-version: '3.11'
      - name: Install dependencies
        run: pip install -r requirements.txt
      - name: Run tests
        run: pytest -q
```

Critérios de aceitação
--
- Workflow que passe em push/PR.
- Documentar como adicionar checks obrigatórios para PRs.
