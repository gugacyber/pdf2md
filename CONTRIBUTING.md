# Como Contribuir

## Fluxo de Trabalho
1. Crie uma branch a partir da `main`: `feat/nome`, `fix/nome`, `docs/nome` ou `test/nome`.
2. Siga **Conventional Commits** (`feat(backend): ...`, `fix(frontend): ...`, `docs: ...`, `test: ...`, `ci: ...`).
3. Garanta que todos os checks passem antes do Pull Request:
   - Backend: `ruff check app tests`, `ruff format --check app tests`, `bandit -c pyproject.toml -r app`, `pip-audit`, `pytest -v`
   - Frontend: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm audit --audit-level=high`
