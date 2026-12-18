"""Controles de validacao de upload, sanitizacao e headers HTTP de seguranca."""

from __future__ import annotations

import re
from pathlib import Path

from fastapi import UploadFile
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

PDF_MAGIC_PREFIX = b"%PDF-"
CHUNK_SIZE_BYTES = 64 * 1024
ALLOWED_CONTENT_TYPES = frozenset(
    {
        "application/pdf",
        "application/x-pdf",
        "application/octet-stream",
    }
)
SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._-]+")
DOCS_PATHS = ("/docs", "/redoc", "/openapi.json")


def _is_docs_path(path: str) -> bool:
    """Retorna True apenas para as rotas de documentacao e subrotas delas."""
    return any(path == docs or path.startswith(f"{docs}/") for docs in DOCS_PATHS)


class UploadValidationError(ValueError):
    """Erro de validacao de entrada no upload."""


class EmptyFileError(UploadValidationError):
    """Arquivo enviado esta vazio."""


class FileTooLargeError(UploadValidationError):
    """Arquivo excede o limite de bytes configurado."""


def validate_upload_metadata(filename: str | None, content_type: str | None) -> None:
    if not filename:
        raise UploadValidationError("Nome do arquivo ausente.")
    clean_name = filename.replace("\\", "/").split("/")[-1]
    if not clean_name.lower().endswith(".pdf"):
        raise UploadValidationError("Apenas arquivos com extensao .pdf sao aceitos.")
    normalized_type = (content_type or "").split(";")[0].strip().lower()
    if normalized_type and normalized_type not in ALLOWED_CONTENT_TYPES:
        raise UploadValidationError("Tipo de conteudo invalido. Envie um arquivo PDF.")


def validate_pdf_header(pdf_bytes: bytes) -> None:
    # Exigir %PDF- no byte 0 mitiga ataques com arquivos polyglot.
    if not pdf_bytes.startswith(PDF_MAGIC_PREFIX):
        raise UploadValidationError("Assinatura de arquivo invalida. O conteudo nao e um PDF.")


def sanitize_output_filename(filename: str | None) -> str:
    raw = (filename or "documento.pdf").replace("\\", "/").split("/")[-1]
    stem = Path(raw).stem
    safe_stem = SAFE_NAME_RE.sub("-", stem).strip(".-_")
    if not safe_stem:
        safe_stem = "documento"
    return f"{safe_stem[:80]}.md"


async def read_upload_limited(upload_file: UploadFile, max_bytes: int) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while True:
        remaining = max_bytes - total
        chunk = await upload_file.read(min(CHUNK_SIZE_BYTES, remaining + 1))
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise FileTooLargeError(f"Arquivo excede o limite maximo de {max_bytes} bytes.")
        chunks.append(chunk)
    if total == 0:
        raise EmptyFileError("O arquivo enviado esta vazio.")
    return b"".join(chunks)


class SecurityHeadersMiddleware:
    """Middleware ASGI externo que aplica headers de seguranca ate em respostas 413."""

    def __init__(self, app: ASGIApp, *, docs_enabled: bool) -> None:
        self.app = app
        self.docs_enabled = docs_enabled

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = str(scope.get("path", ""))
        is_docs_path = self.docs_enabled and _is_docs_path(path)

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers.setdefault("X-Content-Type-Options", "nosniff")
                headers.setdefault("X-Frame-Options", "DENY")
                headers.setdefault("Referrer-Policy", "no-referrer")
                headers.setdefault(
                    "Permissions-Policy",
                    "camera=(), microphone=(), geolocation=()",
                )
                headers.setdefault("Cache-Control", "no-store")
                if not is_docs_path:
                    headers.setdefault(
                        "Content-Security-Policy",
                        "default-src 'none'; frame-ancestors 'none'",
                    )
            await send(message)

        await self.app(scope, receive, send_with_headers)
