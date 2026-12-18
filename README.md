# pdf2md

Conversor de PDF para Markdown (`.md`) com foco em **segurança**, **processamento em memória** e **rigor de engenharia**.

## Stack
- **Backend:** Python 3.11+, FastAPI, PyMuPDF, Pydantic, Ruff (`S`), Bandit, pip-audit, pytest
- **Frontend:** React, TypeScript (estrito), Vite, Tailwind CSS v4, Oxlint, react-markdown, Vitest

## Como rodar localmente

### 1. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:5173`. O Vite redireciona `/api` para `http://127.0.0.1:8000` automaticamente.

## Testes e verificações

### Backend
```bash
cd backend
source .venv/bin/activate
ruff check app tests
ruff format --check app tests
bandit -c pyproject.toml -r app
pip-audit
pytest -v
```

### Frontend
```bash
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
npm audit --audit-level=high
```

## Variáveis de ambiente (Backend)
| Variável | Padrão | Descrição |
|---|---|---|
| `ENV` | `development` | Use `production` para desativar `/docs`, `/redoc` e `/openapi.json` |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Origens permitidas (separadas por vírgula) |
| `MAX_UPLOAD_BYTES` | `10485760` | Tamanho máximo do PDF em bytes (10 MiB) |
| `MAX_PAGES` | `100` | Máximo de páginas permitidas |
| `MAX_OUTPUT_CHARS` | `2000000` | Máximo de caracteres gerados |
| `CONVERT_TIMEOUT_SECONDS` | `20` | Timeout da conversão em segundos (mata o subprocesso) |
| `CONVERT_MEMORY_LIMIT_BYTES` | `536870912` | Limite de memória virtual do subprocesso (512 MiB; `resource` em POSIX) |
| `CONVERT_CPU_LIMIT_SECONDS` | `20` | Limite de CPU do subprocesso em segundos (`resource` em POSIX) |

## Segurança
Consulte [SECURITY.md](SECURITY.md) para detalhes do modelo de ameaças e controles aplicados.
