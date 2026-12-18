"""Configuracao centralizada via variaveis de ambiente."""

from __future__ import annotations

import math
import os
from dataclasses import dataclass


def _parse_origins(raw: str) -> tuple[str, ...]:
    origins = [item.strip() for item in raw.split(",") if item.strip()]
    return tuple(origins)


def _parse_positive_int(env_name: str, default: int) -> int:
    raw = os.getenv(env_name)
    if raw is None:
        return default
    value = int(raw)
    if value <= 0:
        msg = f"{env_name} deve ser maior que zero."
        raise ValueError(msg)
    return value


def _parse_positive_float(env_name: str, default: float) -> float:
    raw = os.getenv(env_name)
    if raw is None:
        return default
    value = float(raw)
    if not math.isfinite(value):
        msg = f"{env_name} deve ser um numero finito."
        raise ValueError(msg)
    if value <= 0:
        msg = f"{env_name} deve ser maior que zero."
        raise ValueError(msg)
    return value


@dataclass(frozen=True)
class Settings:
    env: str = "development"
    cors_origins: tuple[str, ...] = (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    )
    max_upload_bytes: int = 10 * 1024 * 1024
    max_pages: int = 100
    max_output_chars: int = 2_000_000
    convert_timeout_seconds: float = 20.0
    convert_memory_limit_bytes: int = 512 * 1024 * 1024
    convert_cpu_limit_seconds: int = 20

    @property
    def is_production(self) -> bool:
        return self.env.lower() == "production"


def get_settings() -> Settings:
    default_origins = "http://localhost:5173,http://127.0.0.1:5173"
    return Settings(
        env=os.getenv("ENV", "development").strip(),
        cors_origins=_parse_origins(os.getenv("CORS_ORIGINS", default_origins)),
        max_upload_bytes=_parse_positive_int("MAX_UPLOAD_BYTES", 10 * 1024 * 1024),
        max_pages=_parse_positive_int("MAX_PAGES", 100),
        max_output_chars=_parse_positive_int("MAX_OUTPUT_CHARS", 2_000_000),
        convert_timeout_seconds=_parse_positive_float("CONVERT_TIMEOUT_SECONDS", 20.0),
        convert_memory_limit_bytes=_parse_positive_int(
            "CONVERT_MEMORY_LIMIT_BYTES", 512 * 1024 * 1024
        ),
        convert_cpu_limit_seconds=_parse_positive_int("CONVERT_CPU_LIMIT_SECONDS", 20),
    )
