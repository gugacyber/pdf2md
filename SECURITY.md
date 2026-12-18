# Política de Segurança

Para informações sobre tratamento de documentos, logs e ausência de rastreamento, consulte [PRIVACY.md](PRIVACY.md).

## Modelo de Ameaças e Controles Implementados

### Backend (FastAPI + PyMuPDF)
- **Processamento em memória:** nenhum PDF enviado é gravado em disco. O limiar do `SpooledTemporaryFile` do parser multipart é elevado para o tamanho máximo aceito no corpo da requisição, evitando que arquivos acima de 1 MiB sejam transferidos para arquivos temporários.
- **Limites de recurso (anti-DoS):** `max_body_size` no FastAPI, leitura em chunks com limite de 10 MiB, parsing multipart restrito a exatamente 1 arquivo e 0 campos extras, máximo de 100 páginas e limite de 2.000.000 caracteres aplicado ao Markdown final (incluindo separadores de página). A extração usa duas passagens para não manter todos os blocos do PDF em memória simultaneamente.
- **Isolamento de processo:** a conversão PyMuPDF roda em subprocesso dedicado (`python -m app.worker`), comunicando-se apenas por pipes `stdin`/`stdout` — sem arquivos temporários, mantendo o PDF integralmente em memória. O PDF é enviado ao worker via `stdin` e o resultado retorna em JSON via `stdout`; falhas de alocação (incluindo `MemoryError`, `malloc`/`realloc` e falha de mapeamento de bibliotecas) e o encerramento por sinal de recurso são mapeados para `PdfLimitError` na API.
- **Variáveis de limite do subprocesso:** `CONVERT_TIMEOUT_SECONDS` (padrão 20 s, timeout por relógio no processo pai; ao expirar ou em cancelamento, o filho recebe `SIGKILL` e é aguardado, retornando HTTP 504), `CONVERT_MEMORY_LIMIT_BYTES` (padrão 512 MiB, aplicado como `RLIMIT_AS`, que limita o espaço de endereçamento virtual do processo — memória mapeada, heap e bibliotecas compartilhadas — e não apenas o RSS) e `CONVERT_CPU_LIMIT_SECONDS` (padrão 20 s, aplicado como `RLIMIT_CPU`). Em Linux/POSIX os limites usam o módulo `resource`; em plataformas sem esses recursos, o timeout por relógio no processo pai continua valendo. Excesso de `RLIMIT_AS`/`RLIMIT_CPU`/manuseio de sinal resultam em HTTP 413 com mensagem de limite de recursos/memória; timeout por relógio resulta em HTTP 504.
- **Limitação conhecida de concorrência:** cada requisição em conversão cria seu próprio subprocesso; não existe fila, pool global ou semáforo no backend. Com N conversões simultâneas, até N workers podem ser executados em paralelo, cada um sujeito ao seu próprio `RLIMIT_AS`/`RLIMIT_CPU` e timeout. Esses limites são por processo e não limitam o consumo agregado do servidor; para exposição pública, restrinja a concorrência no proxy reverso/servidor ou em limites de container (CPU/memória agregados).
- **Validação de tipo real (anti-polyglot):** checagem de extensão `.pdf`, `Content-Type`, cabeçalho mágico `%PDF-` no byte 0 e confirmação de `doc.is_pdf` após abertura no PyMuPDF.
- **PDFs criptografados:** rejeitados antes da extração (`needs_pass` / `is_encrypted`).
- **Sanitização de nome:** remove separadores POSIX/Windows e aplica allowlist `[A-Za-z0-9._-]`.
- **Headers HTTP e CORS:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (exceto nas rotas exatas de docs em desenvolvimento) e CORS restrito via `CORSMiddleware` externo (preservado mesmo em respostas `413`).
- **Modo produção (`ENV=production`):** desativa `/docs`, `/redoc` e `/openapi.json`.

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
