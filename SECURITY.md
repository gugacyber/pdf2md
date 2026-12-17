# Política de Segurança

Para informações sobre tratamento de documentos, logs e ausência de rastreamento, consulte [PRIVACY.md](PRIVACY.md).

## Modelo de Ameaças e Controles Implementados

### Backend (FastAPI + PyMuPDF)
- **Processamento em memória:** nenhum PDF enviado é gravado em disco.
- **Limites de recurso (anti-DoS):** `max_body_size` no FastAPI, leitura em chunks com limite de 10 MiB, máximo de 100 páginas e 2.000.000 caracteres extraídos.
- **Validação de tipo real (anti-polyglot):** checagem de extensão `.pdf`, `Content-Type`, cabeçalho mágico `%PDF-` no byte 0 e confirmação de `doc.is_pdf` após abertura no PyMuPDF.
- **PDFs criptografados:** rejeitados antes da extração (`needs_pass` / `is_encrypted`).
- **Sanitização de nome:** remove separadores POSIX/Windows e aplica allowlist `[A-Za-z0-9._-]`.
- **Headers HTTP e CORS:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (exceto nas rotas de docs em desenvolvimento) e CORS restrito via `CORSMiddleware` externo (preservado mesmo em respostas `413`).
- **Modo produção (`ENV=production`):** desativa `/docs`, `/redoc` e `/openapi.json`.

### Limitação conhecida
A extração roda em threadpool protegida por `asyncio.wait_for`. Isso evita travar o event loop e garante timeout na resposta HTTP, mas não interrompe instantaneamente um travamento nativo dentro da biblioteca C (MuPDF). Em produção pública, recomenda-se isolar a conversão em worker/processo com limites de memória/CPU do SO ou container.

### Frontend (React + TypeScript)
- **Anti-XSS:** renderização via `react-markdown` + `remark-gfm` **sem** `rehype-raw` e sem `dangerouslySetInnerHTML`.
- **Sanitização de URLs:** `safeUrlTransform` permite apenas `http:`, `https:`, `mailto:` e âncoras `#`.
- **CSP:** definida em `frontend/index.html` (para deploy em produção, mova para header HTTP e remova `'unsafe-inline'` de `style-src`).

### Automação de Segurança no Repositório
- **CI (`.github/workflows/ci.yml`):** Ruff (incluindo regras `S`), Bandit, `pip-audit`, pytest, `tsc --noEmit`, Oxlint, Vitest e `npm audit --audit-level=high`.
- **CodeQL (`.github/workflows/codeql.yml`):** análise estática de Python, JavaScript/TypeScript e GitHub Actions.
- **Dependabot (`.github/dependabot.yml`):** monitoramento semanal de atualizações para `pip`, `npm` e `github-actions`.

## Como reportar vulnerabilidades
Não abra issues públicas com detalhes exploráveis. Use o recurso **Security Advisories / Private vulnerability reporting** deste repositório no GitHub para reporte privado.
