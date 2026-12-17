# Política de Segurança

## Modelo de Ameaças e Controles Implementados

### Backend (FastAPI + PyMuPDF)
- **Processamento em memória:** nenhum PDF enviado é gravado em disco.
- **Limites de recurso (anti-DoS):** `max_body_size` no FastAPI, leitura em chunks com limite de 10 MB, máximo de 100 páginas e 2.000.000 caracteres extraídos.
- **Validação de tipo real (anti-polyglot):** checagem de extensão `.pdf`, `Content-Type`, cabeçalho mágico `%PDF-` no início do arquivo e confirmação de `doc.is_pdf` após abertura no PyMuPDF.
- **PDFs criptografados:** rejeitados antes da extração (`needs_pass` / `is_encrypted`).
- **Sanitização de nome:** remove separadores POSIX/Windows e aplica allowlist `[A-Za-z0-9._-]`.
- **Headers HTTP e CORS:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cache-Control: no-store` e CORS restrito via `CORSMiddleware` externo (preservado mesmo em respostas `413`).
- **Modo produção (`ENV=production`):** desativa `/docs`, `/redoc` e `/openapi.json`.

### Limitação conhecida
A extração roda em threadpool protegida por `asyncio.wait_for`. Isso evita travar o event loop e garante timeout na resposta HTTP, mas não interrompe instantaneamente um travamento nativo dentro da biblioteca C (MuPDF). Em produção pública, recomenda-se isolar a conversão em worker/processo com limites de memória/CPU do SO ou container.

### Frontend (React + TypeScript)
- **Anti-XSS:** renderização via `react-markdown` + `remark-gfm` **sem** `rehype-raw` e sem `dangerouslySetInnerHTML`.
- **Sanitização de URLs:** `urlTransform` permite apenas `http:`, `https:`, `mailto:` e âncoras `#`.
- **CSP:** definida em `index.html` (para deploy em produção, mova para header HTTP e remova `'unsafe-inline'` de `style-src`).

## Como reportar vulnerabilidades
Não abra issues públicas com detalhes exploráveis. Use o recurso **Security Advisories** do repositório no GitHub para reporte privado.
