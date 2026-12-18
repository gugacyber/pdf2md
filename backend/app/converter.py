"""Conversao deterministica de bytes PDF para Markdown usando PyMuPDF."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass
from typing import Any

import pymupdf

BULLET_PREFIXES = ("•", "●", "▪", "◦", "■")
HEADING_LEADING_HASH_RE = re.compile(r"^#{1,6}\s+")
MULTISPACE_RE = re.compile(r"[ \t]{2,}")


class ConversionError(Exception):
    """Erro base durante a conversao do PDF."""


class InvalidPdfError(ConversionError):
    """Conteudo corrompido ou que nao e um PDF valido."""


class EncryptedPdfError(ConversionError):
    """PDF protegido por senha ou criptografado."""


class PdfLimitError(ConversionError):
    """PDF ultrapassa os limites operacionais definidos."""


@dataclass(frozen=True)
class ConversionResult:
    markdown: str
    page_count: int
    char_count: int
    warnings: list[str]


def _is_text_block(block: Any) -> bool:
    return (
        isinstance(block, dict) and block.get("type") == 0 and isinstance(block.get("lines"), list)
    )


def _get_page_blocks(page: Any) -> list[dict[str, Any]]:
    """Extrai os blocos de texto de uma pagina no formato de dicionario."""
    page_dict = page.get_text("dict", flags=pymupdf.TEXTFLAGS_TEXT)
    if not isinstance(page_dict, dict):
        return []
    blocks = page_dict.get("blocks", [])
    if not isinstance(blocks, list):
        return []
    return [block for block in blocks if isinstance(block, dict)]


def _detect_body_font_size(doc: pymupdf.Document) -> float:
    """Estima o tamanho de fonte dominante percorrendo as paginas do documento."""
    counter: Counter[float] = Counter()
    for page in doc:
        for block in _get_page_blocks(page):
            if not _is_text_block(block):
                continue
            for line in block["lines"]:
                for span in line.get("spans", []):
                    text = str(span.get("text", "")).strip()
                    if not text:
                        continue
                    size = round(float(span.get("size", 11.0)), 1)
                    counter[size] += len(text)
    if not counter:
        return 11.0
    most_common_size, _ = counter.most_common(1)[0]
    return most_common_size


def _apply_inline_style(text: str, flags: int) -> str:
    stripped = text.strip()
    if not stripped:
        return text

    leading_len = len(text) - len(text.lstrip())
    trailing_len = len(text) - len(text.rstrip())
    leading = text[:leading_len]
    trailing = text[len(text) - trailing_len :] if trailing_len > 0 else ""

    styled = stripped
    is_mono = bool(flags & pymupdf.TEXT_FONT_MONOSPACED)
    is_bold = bool(flags & pymupdf.TEXT_FONT_BOLD)
    is_italic = bool(flags & pymupdf.TEXT_FONT_ITALIC)

    if is_mono and "`" not in styled:
        styled = f"`{styled}`"
    elif is_bold and is_italic:
        styled = f"***{styled}***"
    elif is_bold:
        styled = f"**{styled}**"
    elif is_italic:
        styled = f"*{styled}*"

    return f"{leading}{styled}{trailing}"


def _format_line(line: dict[str, Any], body_size: float) -> str:
    raw_parts: list[str] = []
    styled_parts: list[str] = []
    weighted_sizes: Counter[float] = Counter()

    for span in line.get("spans", []):
        text = str(span.get("text", ""))
        if not text:
            continue
        size = float(span.get("size", body_size))
        flags = int(span.get("flags", 0))
        stripped_len = len(text.strip())
        if stripped_len > 0:
            weighted_sizes[round(size, 1)] += stripped_len
        raw_parts.append(text)
        styled_parts.append(_apply_inline_style(text, flags))

    plain_line = MULTISPACE_RE.sub(" ", "".join(raw_parts)).strip()
    if not plain_line:
        return ""

    dominant_size = weighted_sizes.most_common(1)[0][0] if weighted_sizes else body_size
    ratio = dominant_size / body_size if body_size > 0 else 1.0

    # Normaliza marcadores graficos comuns para lista Markdown.
    if plain_line[0] in BULLET_PREFIXES:
        body = plain_line[1:].strip()
        return f"- {body}" if body else ""

    if ratio >= 1.8 and len(plain_line) <= 120:
        clean_heading = HEADING_LEADING_HASH_RE.sub("", plain_line)
        return f"# {clean_heading}"
    if ratio >= 1.45 and len(plain_line) <= 140:
        clean_heading = HEADING_LEADING_HASH_RE.sub("", plain_line)
        return f"## {clean_heading}"
    if ratio >= 1.2 and len(plain_line) <= 160:
        clean_heading = HEADING_LEADING_HASH_RE.sub("", plain_line)
        return f"### {clean_heading}"

    return MULTISPACE_RE.sub(" ", "".join(styled_parts)).strip()


def convert_pdf_bytes(
    pdf_bytes: bytes,
    *,
    max_pages: int = 100,
    max_output_chars: int = 2_000_000,
) -> ConversionResult:
    try:
        doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise InvalidPdfError("Nao foi possivel abrir o arquivo como PDF valido.") from exc

    with doc:
        # O conteudo pode sobrescrever filetype="pdf" no PyMuPDF; revalidar explicitamente.
        if not doc.is_pdf:
            raise InvalidPdfError("O conteudo do arquivo nao corresponde ao formato PDF.")
        if doc.needs_pass or doc.is_encrypted:
            raise EncryptedPdfError("PDFs protegidos por senha ou criptografados nao sao aceitos.")
        if doc.page_count == 0:
            raise InvalidPdfError("O PDF nao possui paginas.")
        if doc.page_count > max_pages:
            raise PdfLimitError(f"O PDF excede o limite de {max_pages} paginas.")

        # Duas passagens: a primeira detecta o tamanho de fonte dominante sem
        # reter todos os blocos em memoria; a segunda extrai e formata cada pagina.
        body_size = _detect_body_font_size(doc)
        page_sections: list[str] = []
        total_chars = 0
        page_separator = "\n\n---\n\n"

        for page_index, page in enumerate(doc, start=1):
            rendered_blocks: list[str] = []
            for block in _get_page_blocks(page):
                if not _is_text_block(block):
                    continue
                lines_out: list[str] = []
                for line in block["lines"]:
                    formatted = _format_line(line, body_size)
                    if formatted:
                        lines_out.append(formatted)
                if not lines_out:
                    continue

                is_list_or_heading = any(item.startswith(("#", "- ")) for item in lines_out)
                block_text = "\n".join(lines_out) if is_list_or_heading else " ".join(lines_out)
                rendered_blocks.append(block_text)

            if not rendered_blocks:
                continue

            section_body = "\n\n".join(rendered_blocks)
            if doc.page_count > 1:
                section = f"<!-- Pagina {page_index} -->\n\n{section_body}"
            else:
                section = section_body

            # Inclui comentarios de pagina e separadores no limite de saida.
            total_chars += len(section) + (len(page_separator) if page_sections else 0)
            if total_chars > max_output_chars:
                raise PdfLimitError(
                    f"O texto extraido excede o limite de {max_output_chars} caracteres."
                )
            page_sections.append(section)

        markdown = page_separator.join(page_sections).strip()
        warnings: list[str] = []
        if not markdown:
            warnings.append(
                "Nenhum texto selecionavel foi encontrado. O PDF pode conter apenas imagens."
            )

        return ConversionResult(
            markdown=markdown,
            page_count=doc.page_count,
            char_count=len(markdown),
            warnings=warnings,
        )
