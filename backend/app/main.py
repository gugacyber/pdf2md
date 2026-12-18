"""Entrada da aplicacao FastAPI com controles de seguranca e timeout."""

from __future__ import annotations

import logging
from typing import Annotated

from fastapi import FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from starlette.formparsers import MultiPartParser
from starlette.types import ASGIApp

from app import __version__
from app.config import Settings, get_settings
from app.converter import (
    ConversionError,
    EncryptedPdfError,
    InvalidPdfError,
    PdfLimitError,
)
from app.isolation import (
    ConversionProcessError,
    ConversionTimeoutError,
    convert_pdf_isolated,
)
from app.security import (
    EmptyFileError,
    FileTooLargeError,
    SecurityHeadersMiddleware,
    UploadValidationError,
    read_upload_limited,
    sanitize_output_filename,
    validate_pdf_header,
    validate_upload_metadata,
)

logger = logging.getLogger("pdf2md")
MULTIPART_OVERHEAD_BYTES = 1024 * 1024


class HealthResponse(BaseModel):
    status: str
    version: str


class ConvertResponse(BaseModel):
    markdown: str
    filename: str
    page_count: int
    char_count: int
    warnings: list[str]


def create_app(settings: Settings | None = None) -> ASGIApp:
    cfg = settings or get_settings()
    docs_enabled = not cfg.is_production
    max_body_bytes = cfg.max_upload_bytes + MULTIPART_OVERHEAD_BYTES

    # O parser multipart do Starlette usa SpooledTemporaryFile e, por padrao,
    # grava em disco arquivos acima de 1 MiB. Elevamos o limiar para o tamanho
    # maximo aceito no corpo da requisicao para manter o PDF apenas em memoria.
    MultiPartParser.spool_max_size = max(MultiPartParser.spool_max_size, max_body_bytes)

    fastapi_app = FastAPI(
        title="pdf2md API",
        version=__version__,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url="/openapi.json" if docs_enabled else None,
        max_body_size=max_body_bytes,
        # A rota aceita exatamente um arquivo e nenhum campo de texto extra.
        form_limits={"max_files": 1, "max_fields": 0, "max_part_size": 0},
    )

    @fastapi_app.get("/api/health", response_model=HealthResponse)
    async def health_check() -> HealthResponse:
        return HealthResponse(status="ok", version=__version__)

    @fastapi_app.post("/api/convert", response_model=ConvertResponse)
    async def convert_pdf(
        file: Annotated[UploadFile, File(description="Arquivo PDF para conversao")],
    ) -> ConvertResponse:
        try:
            validate_upload_metadata(file.filename, file.content_type)
            pdf_bytes = await read_upload_limited(file, cfg.max_upload_bytes)
            validate_pdf_header(pdf_bytes)
        except FileTooLargeError as exc:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=str(exc),
            ) from exc
        except (EmptyFileError, UploadValidationError) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc
        finally:
            await file.close()

        try:
            result = await convert_pdf_isolated(
                pdf_bytes,
                max_pages=cfg.max_pages,
                max_output_chars=cfg.max_output_chars,
                timeout_seconds=cfg.convert_timeout_seconds,
                memory_limit_bytes=cfg.convert_memory_limit_bytes,
                cpu_limit_seconds=cfg.convert_cpu_limit_seconds,
            )
        except ConversionTimeoutError as exc:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail=str(exc),
            ) from exc
        except ConversionProcessError as exc:
            logger.error("Falha no processo de conversao: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Erro interno ao processar o documento.",
            ) from exc
        except EncryptedPdfError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=str(exc),
            ) from exc
        except PdfLimitError as exc:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=str(exc),
            ) from exc
        except InvalidPdfError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc
        except ConversionError as exc:
            logger.warning("Erro controlado na conversao: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Nao foi possivel converter o arquivo enviado.",
            ) from exc
        except Exception as exc:
            logger.exception("Erro inesperado na conversao")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Erro interno ao processar o documento.",
            ) from exc

        safe_name = sanitize_output_filename(file.filename)
        logger.info(
            "Conversao concluida bytes=%d pages=%d chars=%d",
            len(pdf_bytes),
            result.page_count,
            result.char_count,
        )
        return ConvertResponse(
            markdown=result.markdown,
            filename=safe_name,
            page_count=result.page_count,
            char_count=result.char_count,
            warnings=result.warnings,
        )

    # CORSMiddleware envolve o FastAPI por fora para preservar CORS em erros 413.
    cors_app = CORSMiddleware(
        fastapi_app,
        allow_origins=list(cfg.cors_origins),
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
        allow_credentials=False,
        max_age=600,
    )
    return SecurityHeadersMiddleware(cors_app, docs_enabled=docs_enabled)


app = create_app()
