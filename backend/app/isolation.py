"""Isolamento da conversao PyMuPDF em subprocesso com timeout e kill reais."""

from __future__ import annotations

import asyncio
import contextlib
import json
import math
import os
import signal
import sys
from pathlib import Path
from typing import Any

from app.converter import (
    ConversionError,
    ConversionResult,
    EncryptedPdfError,
    InvalidPdfError,
    PdfLimitError,
)

DEFAULT_MEMORY_LIMIT_BYTES = 512 * 1024 * 1024
DEFAULT_CPU_LIMIT_SECONDS = 20


class ConversionTimeoutError(ConversionError):
    """Tempo limite excedido; o subprocesso de conversao foi encerrado."""


class ConversionProcessError(ConversionError):
    """Falha inesperada no subprocesso de conversao."""


def _build_worker_command(
    *,
    max_pages: int,
    max_output_chars: int,
    memory_limit_bytes: int,
    cpu_limit_seconds: int,
) -> list[str]:
    return [
        sys.executable,
        "-m",
        "app.worker",
        "--max-pages",
        str(max_pages),
        "--max-output-chars",
        str(max_output_chars),
        "--memory-limit-bytes",
        str(memory_limit_bytes),
        "--cpu-limit-seconds",
        str(cpu_limit_seconds),
    ]


def _worker_env() -> dict[str, str]:
    env = os.environ.copy()
    backend_dir = str(Path(__file__).resolve().parent.parent)
    existing = env.get("PYTHONPATH", "")
    entries = [entry for entry in existing.split(os.pathsep) if entry]
    if backend_dir not in entries:
        env["PYTHONPATH"] = os.pathsep.join([backend_dir, *entries])
    return env


def _resource_exit_codes() -> set[int]:
    codes: set[int] = set()
    for nome in ("SIGXCPU", "SIGKILL"):
        signum = getattr(signal, nome, None)
        if isinstance(signum, int):
            codes.add(-signum)
    return codes


async def _kill_process(process: asyncio.subprocess.Process) -> None:
    if process.returncode is not None:
        return
    with contextlib.suppress(ProcessLookupError):
        process.kill()
    with contextlib.suppress(TimeoutError):
        await asyncio.wait_for(process.wait(), timeout=5.0)


def _parse_payload(raw_stdout: bytes) -> dict[str, Any]:
    try:
        payload = json.loads(raw_stdout.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ConversionProcessError("Resposta invalida do processo de conversao.") from exc
    if not isinstance(payload, dict):
        raise ConversionProcessError("Resposta invalida do processo de conversao.")
    return payload


def _raise_for_error_payload(payload: dict[str, Any]) -> None:
    code = payload.get("error")
    detail = payload.get("detail")
    mensagem = detail if isinstance(detail, str) and detail else "Falha na conversao do PDF."

    if code == "invalid_pdf":
        raise InvalidPdfError(mensagem)
    if code == "encrypted_pdf":
        raise EncryptedPdfError(mensagem)
    if code in {"limit_exceeded", "resource_limit"}:
        raise PdfLimitError(mensagem)
    if code == "conversion_error":
        raise ConversionError(mensagem)
    raise ConversionProcessError("Erro interno no processo de conversao.")


def _result_from_payload(payload: dict[str, Any]) -> ConversionResult:
    markdown = payload.get("markdown")
    page_count = payload.get("page_count")
    char_count = payload.get("char_count")
    warnings = payload.get("warnings")

    valido = (
        isinstance(markdown, str)
        and isinstance(page_count, int)
        and not isinstance(page_count, bool)
        and page_count >= 0
        and isinstance(char_count, int)
        and not isinstance(char_count, bool)
        and char_count >= 0
        and isinstance(warnings, list)
        and all(isinstance(item, str) for item in warnings)
    )
    if not valido:
        raise ConversionProcessError("Resposta invalida do processo de conversao.")

    return ConversionResult(
        markdown=markdown,
        page_count=page_count,
        char_count=char_count,
        warnings=list(warnings),
    )


async def convert_pdf_isolated(
    pdf_bytes: bytes,
    *,
    max_pages: int = 100,
    max_output_chars: int = 2_000_000,
    timeout_seconds: float = 20.0,
    memory_limit_bytes: int = DEFAULT_MEMORY_LIMIT_BYTES,
    cpu_limit_seconds: int = DEFAULT_CPU_LIMIT_SECONDS,
) -> ConversionResult:
    """Converte o PDF em subprocesso separado e mata o filho em caso de timeout.

    O PDF e o resultado trafegam apenas por pipes (stdin/stdout), sem gravacao
    em disco. Em timeout, cancelamento da tarefa ou limite de CPU excedido, o
    processo filho e encerrado com SIGKILL e aguardado para evitar zumbis.
    """
    if timeout_seconds <= 0 or not math.isfinite(timeout_seconds):
        raise ValueError("timeout_seconds deve ser um numero finito maior que zero.")

    command = _build_worker_command(
        max_pages=max_pages,
        max_output_chars=max_output_chars,
        memory_limit_bytes=memory_limit_bytes,
        cpu_limit_seconds=cpu_limit_seconds,
    )
    try:
        process = await asyncio.create_subprocess_exec(
            *command,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
            env=_worker_env(),
        )
    except OSError as exc:
        raise ConversionProcessError("Nao foi possivel iniciar o processo de conversao.") from exc

    try:
        stdout, _ = await asyncio.wait_for(
            process.communicate(pdf_bytes),
            timeout=timeout_seconds,
        )
    except TimeoutError as exc:
        await _kill_process(process)
        raise ConversionTimeoutError("Tempo limite excedido ao processar o PDF.") from exc
    except asyncio.CancelledError:
        await _kill_process(process)
        raise

    if process.returncode != 0:
        if process.returncode in _resource_exit_codes():
            raise PdfLimitError("O processamento excedeu os limites de recursos.")
        raise ConversionProcessError(
            f"Processo de conversao encerrado com codigo {process.returncode}."
        )

    payload = _parse_payload(stdout)
    if payload.get("ok") is not True:
        _raise_for_error_payload(payload)
    return _result_from_payload(payload)
