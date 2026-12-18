# Changelog

Todas as mudanças relevantes deste projeto seguem [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Segurança
- Uploads aceitos permanecem em memória: o limiar do `SpooledTemporaryFile` do parser multipart agora acompanha o limite máximo do corpo da requisição.
- Parsing multipart restrito a exatamente 1 arquivo e 0 campos extras.
- Preview Markdown não renderiza mais tags `<img>`; imagens aparecem apenas como texto alternativo.
- Validação mais estrita da resposta da API no frontend (tipos, contadores inteiros não negativos e nome de arquivo não vazio).
- Rotas de documentação agora são identificadas por correspondência exata (ou subrota) ao aplicar a exceção de CSP em desenvolvimento.
- Conversão PyMuPDF isolada em subprocesso com timeout com `SIGKILL` real, limites de memória/CPU via `resource` (com fallback em outros sistemas) e tráfego exclusivamente em memória por pipes; falhas de alocação e excesso de limites retornam HTTP 413 e timeout retorna HTTP 504.

### Corrigido
- Limite de caracteres de saída agora considera o Markdown final, incluindo comentários de página e separadores.
- Conversão em duas passagens reduz o pico de memória ao não reter todos os blocos do PDF simultaneamente.
- Nome do arquivo e estado de cópia no frontend tratam falhas e timers corretamente; download não revoga a URL antes do clique ser processado.
- PDFs com MIME `application/octet-stream` voltam a ser aceitos no frontend, alinhados ao backend.
- `CONVERT_TIMEOUT_SECONDS` rejeita valores não finitos (`nan`/`inf`) além de zero e negativos.
- Unidades de tamanho padronizadas como `KiB`/`MiB` na interface, validação e testes (limite de 10 MiB).
- Tabelas GFM no preview recebem estilos e rolagem horizontal em telas estreitas.

### Documentação
- README com comandos de testes e verificações; políticas de segurança e privacidade atualizadas.

## [0.1.0] - 2026-12-16

### Adicionado
- API FastAPI para conversão de PDF para Markdown em memória com validações de segurança.
- Detecção heurística de títulos (por tamanho de fonte), listas, negrito, itálico e texto monoespaçado.
- Interface React + TypeScript estrito + Tailwind CSS v4 com preview Markdown seguro (anti-XSS).
- Testes automatizados de backend (`pytest`) e frontend (`vitest` + Testing Library).
- Pipeline de CI no GitHub Actions com lint, SAST, auditoria de dependências, testes e build.
