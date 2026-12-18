"""Testes do isolamento da conversao em subprocesso."""

from __future__ import annotations

import asyncio
import signal
import sys
import time
from typing import Any

import pymupdf
import pytest

from app import isolation
from app.converter import InvalidPdfError, PdfLimitError
from app.isolation import ConversionTimeoutError, convert_pdf_isolated
from app.worker import _is_resource_failure, apply_resource_limits


def _make_pdf_bytes() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Documento Isolado", fontsize=18)
    page.insert_text((72, 110), "Conteudo convertido em subprocesso.", fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


def test_convert_pdf_isolated_success() -> None:
    result = asyncio.run(convert_pdf_isolated(_make_pdf_bytes(), timeout_seconds=10))

    assert result.page_count == 1
    assert "# Documento Isolado" in result.markdown
    assert "Conteudo convertido em subprocesso." in result.markdown


def test_convert_pdf_isolated_maps_invalid_pdf() -> None:
    with pytest.raises(InvalidPdfError):
        asyncio.run(convert_pdf_isolated(b"%PDF-1.7 lixo-corrompido", timeout_seconds=10))


def test_convert_pdf_isolated_kills_child_on_timeout(monkeypatch) -> None:
    def slow_command(**_: Any) -> list[str]:
        return [sys.executable, "-c", "import time; time.sleep(30)"]

    monkeypatch.setattr(isolation, "_build_worker_command", slow_command)
    started = time.monotonic()

    with pytest.raises(ConversionTimeoutError):
        asyncio.run(convert_pdf_isolated(_make_pdf_bytes(), timeout_seconds=0.2))

    assert time.monotonic() - started < 5


def test_convert_pdf_isolated_reports_resource_kill(monkeypatch) -> None:
    sigkill = getattr(signal, "SIGKILL", None)
    if not isinstance(sigkill, int):
        pytest.skip("SIGKILL indisponivel nesta plataforma")

    def suicide_command(**_: Any) -> list[str]:
        code = f"import os, signal; os.kill(os.getpid(), {sigkill})"
        return [sys.executable, "-c", code]

    monkeypatch.setattr(isolation, "_build_worker_command", suicide_command)

    with pytest.raises(PdfLimitError):
        asyncio.run(convert_pdf_isolated(_make_pdf_bytes(), timeout_seconds=5))


def test_convert_pdf_isolated_works_from_other_cwd(tmp_path, monkeypatch) -> None:
    monkeypatch.chdir(tmp_path)

    result = asyncio.run(convert_pdf_isolated(_make_pdf_bytes(), timeout_seconds=10))

    assert result.page_count == 1
    assert "# Documento Isolado" in result.markdown


def test_convert_pdf_isolated_rejects_non_finite_timeout() -> None:
    with pytest.raises(ValueError, match="finito"):
        asyncio.run(convert_pdf_isolated(_make_pdf_bytes(), timeout_seconds=float("nan")))


class _FakeResource:
    RLIM_INFINITY = -1
    RLIMIT_AS = "AS"
    RLIMIT_CPU = "CPU"

    def __init__(self, limits: dict[str, tuple[int, int]]) -> None:
        self.limits = limits
        self.calls: list[tuple[str, tuple[int, int]]] = []

    def getrlimit(self, key: str) -> tuple[int, int]:
        return self.limits[key]

    def setrlimit(self, key: str, value: tuple[int, int]) -> None:
        self.calls.append((key, value))


def test_apply_resource_limits_clamps_to_hard_limit() -> None:
    fake = _FakeResource({"AS": (-1, 500), "CPU": (-1, 10)})

    apply_resource_limits(
        memory_limit_bytes=1000,
        cpu_limit_seconds=20,
        resource_module=fake,
    )

    assert fake.calls == [("AS", (500, 500)), ("CPU", (10, 10))]


def test_apply_resource_limits_ignores_missing_resources() -> None:
    class FakeSemResource:
        RLIM_INFINITY = -1

    fake = FakeSemResource()

    apply_resource_limits(
        memory_limit_bytes=1000,
        cpu_limit_seconds=20,
        resource_module=fake,
    )


def test_apply_resource_limits_skips_when_disabled() -> None:
    fake = _FakeResource({"AS": (-1, -1), "CPU": (-1, -1)})

    apply_resource_limits(0, 0, resource_module=fake)

    assert fake.calls == []


@pytest.mark.parametrize(
    "exc",
    [
        MemoryError(),
        RuntimeError("code=2: realloc (6144 bytes) failed"),
        ImportError("libmupdf.so: failed to map segment from shared object"),
        OSError(12, "Cannot allocate memory"),
        ValueError("erro qualquer"),
    ],
)
def test_is_resource_failure_detects_allocation_errors(exc: BaseException) -> None:
    esperado = not isinstance(exc, ValueError)
    assert _is_resource_failure(exc) is esperado


def test_is_resource_failure_checks_exception_cause() -> None:
    try:
        try:
            raise ImportError("failed to map segment from shared object")
        except ImportError as cause:
            raise ModuleNotFoundError("No module named 'mupdf'") from cause
    except ModuleNotFoundError as outer:
        assert _is_resource_failure(outer)
