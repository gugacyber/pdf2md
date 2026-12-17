"""Testes de integracao e seguranca da API HTTP."""

from __future__ import annotations

import pymupdf
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _make_pdf_bytes(text: str = "Titulo Principal") -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text, fontsize=22)
    page.insert_text((72, 110), "Corpo do documento.", fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


def test_health_sets_security_headers() -> None:
    client = TestClient(create_app())
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert response.headers["cache-control"] == "no-store"
    assert "default-src 'none'" in response.headers["content-security-policy"]


def test_convert_success_and_sanitizes_filename() -> None:
    client = TestClient(create_app())
    response = client.post(
        "/api/convert",
        files={"file": (r"..\..\meu arquivo!.pdf", _make_pdf_bytes(), "application/pdf")},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["filename"] == "meu-arquivo.md"
    assert payload["page_count"] == 1
    assert "# Titulo Principal" in payload["markdown"]


def test_convert_rejects_fake_pdf_magic_bytes() -> None:
    client = TestClient(create_app())
    response = client.post(
        "/api/convert",
        files={"file": ("falso.pdf", b"not-a-pdf-at-all", "application/pdf")},
    )

    assert response.status_code == 400
    assert "Assinatura" in response.json()["detail"]


def test_convert_rejects_wrong_extension() -> None:
    client = TestClient(create_app())
    response = client.post(
        "/api/convert",
        files={"file": ("script.sh", _make_pdf_bytes(), "application/pdf")},
    )

    assert response.status_code == 400


def test_convert_rejects_oversized_and_preserves_cors() -> None:
    tiny_settings = Settings(
        max_upload_bytes=512,
        cors_origins=("http://localhost:5173",),
    )
    client = TestClient(create_app(tiny_settings))
    response = client.post(
        "/api/convert",
        headers={"Origin": "http://localhost:5173"},
        files={"file": ("grande.pdf", _make_pdf_bytes("Texto " * 200), "application/pdf")},
    )

    assert response.status_code == 413
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert response.headers["x-content-type-options"] == "nosniff"


def test_convert_rejects_empty_file() -> None:
    client = TestClient(create_app())
    response = client.post(
        "/api/convert",
        files={"file": ("vazio.pdf", b"", "application/pdf")},
    )

    assert response.status_code == 400
