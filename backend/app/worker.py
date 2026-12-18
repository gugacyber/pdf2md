"""Processo filho isolado para conversao de PDF em Markdown.

Recebe o PDF bruto via stdin (sem arquivos temporarios), aplica limites de
memoria/CPU quando suportados pelo sistema operacional e devolve um JSON pelo
descritor de stdout original.
"""

from __future__ import annotations

import argparse
import contextlib
import errno
import json
import os
import sys
from collections.abc import Iterator
from typing import Any, TextIO

MEMORY_ERROR_DETAIL = "O PDF excede o limite de memoria disponivel para conversao."
INTERNAL_ERROR_DETAIL = "Erro interno ao processar o documento."
RESOURCE_ERROR_MARKERS = (
    "malloc",
    "realloc",
    "calloc",
    "failed to map segment",
    "cannot allocate memory",
    "out of memory",
    "memory",
)


def _error_payload(code: str, detail: str) -> dict[str, Any]:
    return {"ok": False, "error": code, "detail": detail}


def _exception_chain(exc: BaseException) -> Iterator[BaseException]:
    seen: set[int] = set()
    current: BaseException | None = exc
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        yield current
        current = current.__cause__ or current.__context__


def _is_resource_failure(exc: BaseException) -> bool:
    """Identifica falhas de alocacao causadas por RLIMIT_AS/MemoryError."""
    for item in _exception_chain(exc):
        if isinstance(item, MemoryError):
            return True
        if getattr(item, "errno", None) == errno.ENOMEM:
            return True
        mensagem = str(item).lower()
        if any(marker in mensagem for marker in RESOURCE_ERROR_MARKERS):
            return True
    return False


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Converte um PDF recebido via stdin.")
    parser.add_argument("--max-pages", type=int, required=True)
    parser.add_argument("--max-output-chars", type=int, required=True)
    parser.add_argument("--memory-limit-bytes", type=int, default=0)
    parser.add_argument("--cpu-limit-seconds", type=int, default=0)
    return parser.parse_args(argv)


def apply_resource_limits(
    memory_limit_bytes: int = 0,
    cpu_limit_seconds: int = 0,
    *,
    resource_module: Any = None,
) -> None:
    """Aplica limites de memoria virtual e CPU quando o SO oferece suporte.

    Em Linux/POSIX usa o modulo `resource` (`RLIMIT_AS` e `RLIMIT_CPU`). Em
    plataformas sem esses recursos (ex.: Windows) retorna sem erro; o timeout
    por relogio no processo pai continua valendo.
    """
    if memory_limit_bytes <= 0 and cpu_limit_seconds <= 0:
        return

    if resource_module is None:
        try:
            import resource
        except ImportError:
            return
        resource_module = resource

    infinito = getattr(resource_module, "RLIM_INFINITY", -1)
    limites = (
        ("RLIMIT_AS", memory_limit_bytes),
        ("RLIMIT_CPU", cpu_limit_seconds),
    )
    for nome, valor in limites:
        if valor <= 0:
            continue
        limite = getattr(resource_module, nome, None)
        if limite is None:
            continue
        try:
            _, hard = resource_module.getrlimit(limite)
            alvo = int(valor)
            if hard != infinito:
                alvo = min(alvo, int(hard))
            if alvo > 0:
                resource_module.setrlimit(limite, (alvo, alvo))
        except (OSError, ValueError):
            continue


def _run_conversion(pdf_bytes: bytes, args: argparse.Namespace) -> dict[str, Any]:
    try:
        from app import converter as conv
    except Exception as exc:
        if _is_resource_failure(exc):
            return _error_payload("resource_limit", MEMORY_ERROR_DETAIL)
        return _error_payload("internal", INTERNAL_ERROR_DETAIL)

    # Evita que mensagens nativas do MuPDF sejam escritas durante a conversao.
    with contextlib.suppress(Exception):
        conv.pymupdf.TOOLS.mupdf_display_errors(False)
        conv.pymupdf.TOOLS.mupdf_display_warnings(False)

    try:
        result = conv.convert_pdf_bytes(
            pdf_bytes,
            max_pages=args.max_pages,
            max_output_chars=args.max_output_chars,
        )
    except conv.EncryptedPdfError as exc:
        return _error_payload("encrypted_pdf", str(exc))
    except conv.PdfLimitError as exc:
        return _error_payload("limit_exceeded", str(exc))
    except conv.InvalidPdfError as exc:
        return _error_payload("invalid_pdf", str(exc))
    except conv.ConversionError:
        return _error_payload("conversion_error", "Nao foi possivel converter o arquivo enviado.")
    except Exception as exc:
        # Falhas de alocacao reportadas pelo MuPDF tambem sao tratadas como limite.
        if _is_resource_failure(exc):
            return _error_payload("resource_limit", MEMORY_ERROR_DETAIL)
        return _error_payload("internal", INTERNAL_ERROR_DETAIL)

    return {
        "ok": True,
        "markdown": result.markdown,
        "page_count": result.page_count,
        "char_count": result.char_count,
        "warnings": result.warnings,
    }


def main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv)

    # Preserva o stdout original para o protocolo JSON e desvia escritas
    # nativas em stdout para /dev/null, evitando corromper a resposta.
    protocol_fd = os.dup(1)
    with contextlib.suppress(OSError):
        devnull_fd = os.open(os.devnull, os.O_WRONLY)
        try:
            os.dup2(devnull_fd, 1)
        finally:
            os.close(devnull_fd)

    protocol: TextIO = os.fdopen(protocol_fd, "w", encoding="utf-8")
    try:
        apply_resource_limits(args.memory_limit_bytes, args.cpu_limit_seconds)
        pdf_bytes = sys.stdin.buffer.read()
        payload = _run_conversion(pdf_bytes, args)
    except Exception as exc:
        if _is_resource_failure(exc):
            payload = _error_payload("resource_limit", MEMORY_ERROR_DETAIL)
        else:
            payload = _error_payload("internal", INTERNAL_ERROR_DETAIL)

    try:
        json.dump(payload, protocol, ensure_ascii=False)
        protocol.flush()
    except (OSError, ValueError):
        return 1
    finally:
        protocol.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
