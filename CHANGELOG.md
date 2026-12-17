# Changelog

Todas as mudanças relevantes deste projeto seguem [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [0.1.0] - 2026-12-16

### Adicionado
- API FastAPI para conversão de PDF para Markdown em memória com validações de segurança.
- Detecção heurística de títulos (por tamanho de fonte), listas, negrito, itálico e texto monoespaçado.
- Interface React + TypeScript estrito + Tailwind CSS v4 com preview Markdown seguro (anti-XSS).
- Testes automatizados de backend (`pytest`) e frontend (`vitest` + Testing Library).
- Pipeline de CI no GitHub Actions com lint, SAST, auditoria de dependências, testes e build.
