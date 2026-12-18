"""Testes da validacao de configuracao via variaveis de ambiente."""

from __future__ import annotations

import pytest

from app.config import get_settings


@pytest.mark.parametrize("raw", ["nan", "NaN", "inf", "-inf", "Infinity"])
def test_parse_positive_float_rejects_non_finite(monkeypatch, raw: str) -> None:
    monkeypatch.setenv("CONVERT_TIMEOUT_SECONDS", raw)

    with pytest.raises(ValueError, match="finito"):
        get_settings()


@pytest.mark.parametrize("raw", ["0", "-1", "-0.5"])
def test_parse_positive_float_rejects_non_positive(monkeypatch, raw: str) -> None:
    monkeypatch.setenv("CONVERT_TIMEOUT_SECONDS", raw)

    with pytest.raises(ValueError, match="maior que zero"):
        get_settings()


def test_parse_positive_float_accepts_finite_value(monkeypatch) -> None:
    monkeypatch.setenv("CONVERT_TIMEOUT_SECONDS", "12.5")

    settings = get_settings()

    assert settings.convert_timeout_seconds == 12.5
