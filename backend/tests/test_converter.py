"""Testes unitarios do conversor PDF -> Markdown."""

from __future__ import annotations

import pymupdf
import pytest

from app.converter import (
    EncryptedPdfError,
    InvalidPdfError,
    PdfLimitError,
    convert_pdf_bytes,
)


def _make_sample_pdf() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Relatorio Trimestral", fontsize=22)
    page.insert_text((72, 110), "Resumo executivo do projeto.", fontsize=11)
    page.insert_text((72, 140), "Item importante para revisar", fontsize=11)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def test_convert_extracts_heading_and_body() -> None:
    result = convert_pdf_bytes(_make_sample_pdf())
    assert result.page_count == 1
    assert "# Relatorio Trimestral" in result.markdown
    assert "Resumo executivo do projeto." in result.markdown
    assert result.warnings == []


def test_convert_rejects_corrupted_bytes() -> None:
    with pytest.raises(InvalidPdfError):
        convert_pdf_bytes(b"%PDF-1.7 lixo-corrompido")


def test_convert_rejects_encrypted_pdf() -> None:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Confidencial", fontsize=12)
    encrypted = doc.tobytes(
        encryption=pymupdf.PDF_ENCRYPT_AES_256,
        owner_pw="owner-test-pw",
        user_pw="user-test-pw",
    )
    doc.close()

    with pytest.raises(EncryptedPdfError):
        convert_pdf_bytes(encrypted)


def test_convert_enforces_max_pages() -> None:
    doc = pymupdf.open()
    for _ in range(3):
        doc.new_page()
    data = doc.tobytes()
    doc.close()

    with pytest.raises(PdfLimitError):
        convert_pdf_bytes(data, max_pages=2)


def test_convert_warns_when_no_text_layer() -> None:
    doc = pymupdf.open()
    doc.new_page()
    data = doc.tobytes()
    doc.close()

    result = convert_pdf_bytes(data)
    assert result.markdown == ""
    assert len(result.warnings) == 1


def test_convert_enforces_max_output_chars_including_page_separators() -> None:
    doc = pymupdf.open()
    for text in ("Primeira pagina", "Segunda pagina"):
        page = doc.new_page()
        page.insert_text((72, 72), text, fontsize=11)
    data = doc.tobytes()
    doc.close()

    result = convert_pdf_bytes(data)
    assert "<!-- Pagina 1 -->" in result.markdown
    assert "<!-- Pagina 2 -->" in result.markdown
    exato = convert_pdf_bytes(data, max_output_chars=len(result.markdown))
    assert exato.markdown == result.markdown

    with pytest.raises(PdfLimitError):
        convert_pdf_bytes(data, max_output_chars=len(result.markdown) - 1)
