"""Testes de integracao e seguranca da API HTTP."""

from __future__ import annotations

import tempfile

import pymupdf
import starlette.formparsers as formparsers
from fastapi.testclient import TestClient

from app.config import Settings
from app.isolation import ConversionTimeoutError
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


def test_convert_rejects_output_over_limit() -> None:
    client = TestClient(create_app(Settings(max_output_chars=10)))
    response = client.post(
        "/api/convert",
        files={"file": ("doc.pdf", _make_pdf_bytes(), "application/pdf")},
    )

    assert response.status_code == 413
    assert "limite" in response.json()["detail"]


def test_convert_timeout_isolado_retorna_504(monkeypatch) -> None:
    async def fake_isolated(*args, **kwargs):
        raise ConversionTimeoutError("Tempo limite excedido ao processar o PDF.")

    monkeypatch.setattr("app.main.convert_pdf_isolated", fake_isolated)
    client = TestClient(create_app())
    response = client.post(
        "/api/convert",
        files={"file": ("doc.pdf", _make_pdf_bytes(), "application/pdf")},
    )

    assert response.status_code == 504
    assert "Tempo limite" in response.json()["detail"]


def test_upload_acima_de_1mib_permanece_em_memoria(monkeypatch) -> None:
    rollovers: list[int] = []

    class SpooledEspiao(tempfile.SpooledTemporaryFile):
        def rollover(self) -> None:
            rollovers.append(1)
            super().rollover()

    monkeypatch.setattr(formparsers.MultiPartParser, "spool_max_size", 1024 * 1024)
    monkeypatch.setattr(formparsers, "SpooledTemporaryFile", SpooledEspiao)

    settings = Settings(max_upload_bytes=2 * 1024 * 1024)
    app = create_app(settings)
    assert formparsers.MultiPartParser.spool_max_size >= (settings.max_upload_bytes + 1024 * 1024)

    # Passa da validação de cabecalho, mas falha na conversao apos o parsing.
    payload = b"%PDF-1.7\n" + b"0" * 1_500_000
    response = TestClient(app).post(
        "/api/convert",
        files={"file": ("grande.pdf", payload, "application/pdf")},
    )

    assert response.status_code == 400
    assert rollovers == []


def test_convert_rejects_extra_fields_and_files() -> None:
    client = TestClient(create_app())
    pdf = _make_pdf_bytes()

    extra_field = client.post(
        "/api/convert",
        files={"file": ("doc.pdf", pdf, "application/pdf")},
        data={"extra": "valor"},
    )
    extra_file = client.post(
        "/api/convert",
        files=[
            ("file", ("doc.pdf", pdf, "application/pdf")),
            ("extra", ("outro.pdf", pdf, "application/pdf")),
        ],
    )

    assert extra_field.status_code == 400
    assert extra_file.status_code == 400


def test_producao_desativa_documentacao_com_csp() -> None:
    client = TestClient(create_app(Settings(env="production")))

    for path in ("/docs", "/redoc", "/openapi.json"):
        response = client.get(path)
        assert response.status_code == 404
        assert "default-src 'none'" in response.headers["content-security-policy"]


def test_apenas_rotas_de_docs_ficam_sem_csp_em_desenvolvimento() -> None:
    client = TestClient(create_app(Settings(env="development")))

    docs = client.get("/docs")
    assert docs.status_code == 200
    assert "content-security-policy" not in docs.headers

    other = client.get("/docs-inexistente")
    assert other.status_code == 404
    assert "default-src 'none'" in other.headers["content-security-policy"]
