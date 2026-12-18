# Changelog

Todas as mudanças relevantes deste projeto seguem [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [0.2.0] - 2026-12-18

### Segurança
- Uploads aceitos permanecem em memória: o limiar do `SpooledTemporaryFile` do parser multipart acompanha o limite máximo do corpo da requisição, e o parser é restrito via `form_limits` a exatamente 1 arquivo e 0 campos extras.
- Conversão PyMuPDF isolada em subprocesso dedicado com tráfego exclusivamente em memória por `stdin`/`stdout` (sem arquivos temporários), timeout com `SIGKILL` real e limites de memória/CPU via `resource` (`RLIMIT_AS`/`RLIMIT_CPU`, com fallback em outros sistemas). Falhas de alocação e excesso de limites retornam HTTP 413; timeout retorna HTTP 504.
- Preview Markdown não renderiza tags `<img>`; imagens aparecem apenas como texto alternativo, evitando requisições externas de rastreamento.
- Validação mais estrita da resposta da API no frontend (tipos, contadores inteiros não negativos e nome de arquivo não vazio).
- Rotas de documentação identificadas por correspondência exata (ou subrota) para aplicar a exceção de CSP apenas em desenvolvimento.

### Adicionado
- Tabelas GFM no preview recebem estilos e rolagem horizontal em telas estreitas.
- Configuração de limites do subprocesso via `CONVERT_MEMORY_LIMIT_BYTES` e `CONVERT_CPU_LIMIT_SECONDS`.

### Corrigido
- Limite de caracteres de saída considera o Markdown final, incluindo comentários de página e separadores.
- Conversão em duas passagens reduz o pico de memória ao não reter todos os blocos do PDF simultaneamente.
- Nome do arquivo e estado de cópia no frontend tratam falhas e timers corretamente; download não revoga a URL antes do clique ser processado.
- PDFs com MIME `application/octet-stream` voltam a ser aceitos no frontend, alinhados ao backend.
- `CONVERT_TIMEOUT_SECONDS` rejeita valores não finitos (`nan`/`inf`) além de zero e negativos, e falhas de alocação do worker (`MemoryError`, `malloc`/`realloc`, mapeamento de bibliotecas) são classificadas como limite de recursos.
- Unidades de tamanho padronizadas como `KiB`/`MiB` na interface, validação e testes (limite de 10 MiB).

### Dependências
- Piso do FastAPI elevado para `fastapi>=0.165.0,<1.0.0` (requerido por `form_limits`).
- Adotado `httpx2>=2.18.0,<3.0.0` em dependências de desenvolvimento, alinhado ao `TestClient` do Starlette e sem `StarletteDeprecationWarning`.

### CI e documentação
- Adicionado `.github/release.yml` com categorização automática de release notes.
- Workflows `ci.yml` e `codeql.yml` endurecidos com `concurrency` (cancelamento apenas em PRs), `timeout-minutes` e `persist-credentials: false` no checkout.
- README com comandos de testes e verificações; políticas de segurança e privacidade atualizadas com o isolamento em subprocesso, limites de recurso e limitação de concorrência.

## [0.1.0] - 2026-12-16

### Adicionado
- API FastAPI para conversão de PDF para Markdown em memória com validações de segurança.
- Detecção heurística de títulos (por tamanho de fonte), listas, negrito, itálico e texto monoespaçado.
- Interface React + TypeScript estrito + Tailwind CSS v4 com preview Markdown seguro (anti-XSS).
- Testes automatizados de backend (`pytest`) e frontend (`vitest` + Testing Library).
- Pipeline de CI no GitHub Actions com lint, SAST, auditoria de dependências, testes e build.
