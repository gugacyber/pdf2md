# Política de Segurança

Para informações sobre tratamento de documentos, logs e ausência de rastreamento, consulte [PRIVACY.md](PRIVACY.md).

## Modelo de Ameaças e Controles Implementados

### Backend (FastAPI + PyMuPDF)
- **Processamento em memória:** nenhum PDF enviado é gravado em disco. O limiar do `SpooledTemporaryFile` do parser multipart é elevado para o tamanho máximo aceito no corpo da requisição, evitando que arquivos acima de 1 MiB sejam transferidos para arquivos temporários.
- **Limites de recurso (anti-DoS):** `max_body_size` no FastAPI, leitura em chunks com limite de 10 MiB, parsing multipart restrito a exatamente 1 arquivo e 0 campos extras, máximo de 100 páginas e limite de 2.000.000 caracteres aplicado ao Markdown final (incluindo separadores de página). A extração usa duas passagens para não manter todos os blocos do PDF em memória simultaneamente.
- **Validação de tipo real (anti-polyglot):** checagem de extensão `.pdf`, `Content-Type`, cabeçalho mágico `%PDF-` no byte 0 e confirmação de `doc.is_pdf` após abertura no PyMuPDF.
- **PDFs criptografados:** rejeitados antes da extração (`needs_pass` / `is_encrypted`).
- **Sanitização de nome:** remove separadores POSIX/Windows e aplica allowlist `[A-Za-z0-9._-]`.
- **Headers HTTP e CORS:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (exceto nas rotas exatas de docs em desenvolvimento) e CORS restrito via `CORSMiddleware` externo (preservado mesmo em respostas `413`).
- **Modo produção (`ENV=production`):** desativa `/docs`, `/redoc` e `/openapi.json`.

- **Isolamento de processo:** a conversão PyMuPDF roda em subprocesso dedicado (`python -m app.worker`), comunicando-se apenas por pipes stdin/stdout — sem arquivos temporários, mantendo o PDF integralmente em memória. Em timeout, cancelamento ou excesso de CPU, o processo filho é encerrado com `SIGKILL` e aguardado pelo pai. Em Linux/POSIX, o worker aplica `RLIMIT_AS` (padrão 512 MiB) e `RLIMIT_CPU` (padrão 20 s) via módulo `resource`; em plataformas sem esses recursos, o timeout por relógio no processo pai continua valendo.

### Frontend (React + TypeScript)
- **Anti-XSS:** renderização via `react-markdown` + `remark-gfm` **sem** `rehype-raw` e sem `dangerouslySetInnerHTML`.
- **Sanitização de URLs:** `safeUrlTransform` permite apenas `http:`, `https:`, `mailto:` e âncoras `#`.
- **Imagens no preview:** tags `<img>` não são renderizadas; imagens Markdown aparecem apenas como texto alternativo, evitando requisições externas de rastreamento mesmo se a CSP for removida.
- **Validação da resposta da API:** o cliente confere tipos, contadores inteiros não negativos e arquivo de saída não vazio antes de renderizar ou baixar o resultado.
- **CSP:** definida em `frontend/index.html` (para deploy em produção, mova para header HTTP e remova `'unsafe-inline'` de `style-src`).

### Automação de Segurança no Repositório
- **CI (`.github/workflows/ci.yml`):** Ruff (incluindo regras `S`), Bandit, `pip-audit`, pytest, `tsc --noEmit`, Oxlint, Vitest e `npm audit --audit-level=high`.
- **CodeQL (`.github/workflows/codeql.yml`):** análise estática de Python, JavaScript/TypeScript e GitHub Actions.
- **Dependabot (`.github/dependabot.yml`):** monitoramento semanal de atualizações para `pip`, `npm` e `github-actions`.

## Como reportar vulnerabilidades
Não abra issues públicas com detalhes exploráveis. Use o recurso **Security Advisories / Private vulnerability reporting** deste repositório no GitHub para reporte privado.
