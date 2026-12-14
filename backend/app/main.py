
import os
import logging
from pathlib import Path
from io import BytesIO
from uuid import uuid4, UUID
from typing import Literal

import httpx
from dotenv import load_dotenv
from PIL import Image, UnidentifiedImageError

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.concurrency import run_in_threadpool

from pydantic import BaseModel, Field
from google import genai
from google.genai import types


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

# Database modules live beside main.py. BASE_DIR remains backend/.venv
# in the current project layout, so the existing .env location is preserved.
from .database import engine, get_db
from .models import Product
from sqlalchemy import select, desc
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from fastapi import Depends, Query

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("hunarsetu")

MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000

UPLOAD_DIR = BASE_DIR / "uploads" / "products"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv(
    "GEMINI_MODEL", "gemini-3.8-flash"
).strip()

KAGGLE_INFERENCE_URL = os.getenv(
    "KAGGLE_INFERENCE_URL", ""
).strip()

KAGGLE_INFERENCE_TOKEN = os.getenv(
    "KAGGLE_INFERENCE_TOKEN", ""
).strip()

gemini_client = (
    genai.Client(
        api_key=GEMINI_API_KEY,
        http_options=types.HttpOptions(
            timeout=120000
        )
    )
    if GEMINI_API_KEY
    else None
)


# --------------------------------------------------
# PYDANTIC SCHEMAS
# --------------------------------------------------

class CorrectionItem(BaseModel):
    recognized_text: str = Field(
        description="Original speech recognition fragment."
    )
    corrected_text: str = Field(
        description="Corrected Hindi fragment."
    )
    reason: str = Field(
        description="Brief explanation of the correction."
    )


class CatalogCorrection(BaseModel):
    corrected_transcript_hi: str = Field(
        description="Corrected natural Hindi transcription."
    )

    product_title_hi: str = Field(
        description="Professional Hindi product title."
    )

    product_title_en: str = Field(
        description="Professional English product title."
    )

    category: str = Field(
        description="Most appropriate product category."
    )

    material: str | None = Field(
        description="Material only when explicitly supported; otherwise null."
    )

    shape: str | None = Field(
        description="Visually identifiable product shape."
    )

    visible_colors: list[str] = Field(
        description="Colours clearly visible in the photograph."
    )

    visible_design: str = Field(
        description="Description of visible patterns and artwork."
    )

    apparent_use: str | None = Field(
        description="Likely product use, if supported by image or transcript."
    )

    dimensions: str | None = Field(
        description="Dimensions only when provided by the artisan."
    )

    manufacturing_time: str | None = Field(
        description="Manufacturing time only when provided by the artisan."
    )

    description_hi: str = Field(
        description="Professional Hindi product description."
    )

    description_en: str = Field(
        description="Professional English product description."
    )

    tags: list[str] = Field(
        description="Relevant product search tags."
    )

    corrections: list[CorrectionItem] = Field(
        description="Meaningful speech recognition corrections made."
    )

    needs_confirmation: list[str] = Field(
        description="Important missing details the artisan should confirm."
    )


class CatalogCorrectionRequest(BaseModel):
    image_id: str
    transcript: str = Field(
        min_length=5,
        max_length=5000
    )


class ProductCreateRequest(BaseModel):
    """Reviewed catalogue data submitted by the artisan for persistence."""

    image_id: str = Field(min_length=36, max_length=36)
    product_title_hi: str = Field(min_length=1, max_length=250)
    product_title_en: str = Field(min_length=1, max_length=250)
    category: str = Field(min_length=1, max_length=150)

    material: str | None = None
    shape: str | None = None
    dimensions: str | None = None
    manufacturing_time: str | None = None
    apparent_use: str | None = None

    visible_colors: list[str] = Field(default_factory=list)
    visible_design: str | None = None
    description_hi: str | None = None
    description_en: str | None = None

    raw_transcript: str | None = None
    corrected_transcript_hi: str | None = None
    corrections: list[CorrectionItem] = Field(default_factory=list)
    needs_confirmation: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    status: Literal["draft", "published", "archived"] = "draft"


class ProductUpdateRequest(BaseModel):
    """Only fields supplied by the client are updated."""

    product_title_hi: str | None = Field(default=None, min_length=1, max_length=250)
    product_title_en: str | None = Field(default=None, min_length=1, max_length=250)
    category: str | None = Field(default=None, min_length=1, max_length=150)
    material: str | None = None
    shape: str | None = None
    dimensions: str | None = None
    manufacturing_time: str | None = None
    apparent_use: str | None = None
    visible_colors: list[str] | None = None
    visible_design: str | None = None
    description_hi: str | None = None
    description_en: str | None = None
    corrected_transcript_hi: str | None = None
    corrections: list[CorrectionItem] | None = None
    needs_confirmation: list[str] | None = None
    tags: list[str] | None = None
    status: Literal["draft", "published", "archived"] | None = None


# --------------------------------------------------
# FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="HunarSetu API",
    description="AI-powered Artisan Commerce Platform",
    version="0.5.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount(
    "/uploads",
    StaticFiles(directory=str(UPLOAD_DIR.parent)),
    name="uploads"
)


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "HunarSetu API",
        "gemini": "configured" if gemini_client else "not_configured",
        "image_processing": (
            "kaggle_connected"
            if KAGGLE_INFERENCE_URL
            else "not_configured"
        ),
        "database": "configured" if engine is not None else "not_configured"
    }


# --------------------------------------------------
# IMAGE VALIDATION
# --------------------------------------------------

def validate_image(contents: bytes):

    try:
        image = Image.open(BytesIO(contents))

        allowed_formats = {
            "JPEG": "jpg",
            "PNG": "png",
            "WEBP": "webp"
        }

        image_format = image.format

        if image_format not in allowed_formats:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, PNG and WebP images are supported."
            )

        width, height = image.size

        if width * height > MAX_IMAGE_PIXELS:
            raise HTTPException(
                status_code=400,
                detail="Image dimensions are too large."
            )

        image.verify()

        return allowed_formats[image_format], width, height

    except HTTPException:
        raise

    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted image."
        )


def find_original_image(image_id: str) -> Path:

    try:
        UUID(image_id)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid image ID."
        )

    matches = [
        path for path in UPLOAD_DIR.glob(f"{image_id}.*")
        if path.is_file()
        and path.suffix.lower() in {
            ".jpg", ".jpeg", ".png", ".webp"
        }
    ]

    if not matches:
        raise HTTPException(
            status_code=404,
            detail="Original product image not found."
        )

    return matches[0]


# --------------------------------------------------
# IMAGE UPLOAD
# --------------------------------------------------

@app.post("/api/v1/images/upload")
async def upload_product_image(
    file: UploadFile = File(...)
):

    contents = await file.read(MAX_FILE_SIZE + 1)

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Please select an image."
        )

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image size must be less than 5 MB."
        )

    extension, width, height = validate_image(contents)

    image_id = str(uuid4())
    filename = f"{image_id}.{extension}"

    file_path = UPLOAD_DIR / filename
    file_path.write_bytes(contents)

    return {
        "status": "success",
        "message": "Product image uploaded successfully.",
        "image_id": image_id,
        "filename": filename,
        "width": width,
        "height": height,
        "file_size": len(contents),
        "image_url": f"/uploads/products/{filename}"
    }


# --------------------------------------------------
# KAGGLE BACKGROUND REMOVAL
# --------------------------------------------------

@app.post("/api/v1/images/{image_id}/remove-background")
async def remove_product_background(image_id: str):

    if not KAGGLE_INFERENCE_URL:
        raise HTTPException(
            status_code=503,
            detail="Kaggle inference service is not configured."
        )

    source_path = find_original_image(image_id)
    source_bytes = source_path.read_bytes()

    mime_types = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp"
    }

    headers = {}

    if KAGGLE_INFERENCE_TOKEN:
        headers["Authorization"] = (
            f"Bearer {KAGGLE_INFERENCE_TOKEN}"
        )

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(180.0, connect=20.0)
        ) as client:

            response = await client.post(
                KAGGLE_INFERENCE_URL,
                files={
                    "file": (
                        source_path.name,
                        source_bytes,
                        mime_types[source_path.suffix.lower()]
                    )
                },
                headers=headers
            )

            response.raise_for_status()

        content_type = response.headers.get(
            "content-type", ""
        ).split(";")[0].lower()

        if content_type not in {
            "image/png",
            "image/jpeg",
            "image/webp"
        }:
            raise HTTPException(
                status_code=502,
                detail="Kaggle returned an invalid image response."
            )

        processed_image = Image.open(
            BytesIO(response.content)
        )
        processed_image.load()

        if (
            processed_image.width * processed_image.height
            > MAX_IMAGE_PIXELS
        ):
            raise HTTPException(
                status_code=502,
                detail="Processed image dimensions are too large."
            )

        processed_image = processed_image.convert("RGBA")

        output_filename = f"{image_id}-no-bg.png"
        output_path = UPLOAD_DIR / output_filename

        processed_image.save(
            output_path,
            format="PNG",
            optimize=True
        )

        return {
            "status": "success",
            "message": "Background removed successfully.",
            "provider": "Kaggle",
            "image_id": image_id,
            "original_image": f"/uploads/products/{source_path.name}",
            "processed_image": f"/uploads/products/{output_filename}",
            "width": processed_image.width,
            "height": processed_image.height
        }

    except HTTPException:
        raise

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Kaggle inference service timed out."
        )

    except httpx.HTTPStatusError as exc:
        logger.error(
            "Kaggle returned HTTP %s",
            exc.response.status_code
        )
        raise HTTPException(
            status_code=502,
            detail="Kaggle inference service returned an error."
        )

    except httpx.RequestError:
        logger.exception("Kaggle connection failed")
        raise HTTPException(
            status_code=502,
            detail="Could not reach Kaggle inference service."
        )

    except Exception:
        logger.exception("Image processing failed")
        raise HTTPException(
            status_code=500,
            detail="Image processing failed."
        )


# --------------------------------------------------
# GEMINI CATALOGUE CORRECTION
# --------------------------------------------------

def generate_catalog_correction(
    image_bytes: bytes,
    mime_type: str,
    transcript: str
) -> CatalogCorrection:

    if not gemini_client:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in backend/.env"
        )

    prompt = f"""
You are HunarSetu's multilingual artisan catalogue assistant.

Your task is to correct speech-recognition errors and create
a factual product catalogue using BOTH the provided photograph
and the artisan's original Hindi transcription.

ORIGINAL HINDI SPEECH TRANSCRIPTION:
{transcript}

IMPORTANT INSTRUCTIONS:

1. Correct likely speech recognition mistakes, spelling,
   grammar and sentence structure in Hindi.

2. Use the photograph as context to understand the product
   and resolve obvious phonetic mistakes.

3. Preserve the artisan's intended meaning. Do not unnecessarily
   rewrite or add marketing claims.

4. Distinguish between visually observed information and
   information explicitly supplied by the artisan.

5. You may describe visible shape, colours, patterns,
   artwork and apparent product use.

6. NEVER invent the product's material, exact dimensions,
   weight, origin, manufacturing time or certifications.

7. If material, dimensions or manufacturing time are missing,
   return null for those fields and add the missing information
   to needs_confirmation.

8. If the original transcript says that a detail must be
   confirmed with the artisan, treat that detail as unknown.
   Do not interpret that sentence as an actual product value.

9. Do not claim that a product is handmade merely because
   it appears handcrafted. Only use that claim when supported
   by the artisan's transcription.

10. Generate natural Hindi and professional English
    product descriptions.

11. Corrections should contain only meaningful changes to
    the original transcript. Do not report every punctuation edit.

12. Keep the descriptions suitable for an e-commerce catalogue.
    Avoid exaggerated claims and unsupported superlatives.

13. Return every field in the required JSON structure.

The artisan must be able to review and approve all corrections.
"""

    response = gemini_client.models.generate_content(
        model=GEMINI_MODEL,
        contents=[
            prompt,
            types.Part.from_bytes(
                data=image_bytes,
                mime_type=mime_type
            )
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=CatalogCorrection,
            temperature=0.2
        )
    )

    # Parse and validate structured output
    if response.parsed is not None:
        result = CatalogCorrection.model_validate(
            response.parsed
        )
    elif response.text:
        result = CatalogCorrection.model_validate_json(
            response.text
        )
    else:
        raise ValueError(
            "Gemini returned an empty response."
        )

    return result


@app.post("/api/v1/catalog/correct")
async def correct_product_catalogue(
    request: CatalogCorrectionRequest
):

    if not gemini_client:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured."
        )

    if not request.transcript.strip():
        raise HTTPException(
            status_code=400,
            detail="Please provide a product description."
        )

    source_path = find_original_image(request.image_id)

    mime_types = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp"
    }

    image_bytes = source_path.read_bytes()
    mime_type = mime_types[source_path.suffix.lower()]

    try:
        result = await run_in_threadpool(
            generate_catalog_correction,
            image_bytes,
            mime_type,
            request.transcript
        )

        logger.info(
            "Catalogue generated successfully for image %s",
            request.image_id
        )

        return {
            "status": "success",
            "message": "AI catalogue generated successfully.",
            "image_id": request.image_id,
            "catalogue": result.model_dump()
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("Gemini catalogue generation failed")

        raise HTTPException(
            status_code=502,
            detail=(
                "AI catalogue generation failed. "
                "Check Gemini API configuration and model availability."
            )
        )

# --------------------------------------------------
# PRODUCT PERSISTENCE (SUPABASE POSTGRESQL)
# --------------------------------------------------

def serialize_product(product: Product) -> dict:
    """Convert a SQLAlchemy Product row into JSON-safe data."""
    return {
        "id": str(product.id),
        "artisan_id": str(product.artisan_id) if product.artisan_id else None,
        "product_title_hi": product.product_title_hi,
        "product_title_en": product.product_title_en,
        "category": product.category,
        "material": product.material,
        "shape": product.shape,
        "dimensions": product.dimensions,
        "manufacturing_time": product.manufacturing_time,
        "apparent_use": product.apparent_use,
        "visible_colors": product.visible_colors or [],
        "visible_design": product.visible_design,
        "description_hi": product.description_hi,
        "description_en": product.description_en,
        "original_image_url": product.original_image_url,
        "processed_image_url": product.processed_image_url,
        "raw_transcript": product.raw_transcript,
        "corrected_transcript_hi": product.corrected_transcript_hi,
        "corrections": product.corrections or [],
        "needs_confirmation": product.needs_confirmation or [],
        "tags": product.tags or [],
        "status": product.status,
        "created_at": product.created_at.isoformat() if product.created_at else None,
        "updated_at": product.updated_at.isoformat() if product.updated_at else None,
    }


def get_product_or_404(product_id: str, db: Session) -> Product:
    try:
        parsed_id = UUID(product_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid product ID.")

    product = db.get(Product, parsed_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    return product


@app.post("/api/v1/products", status_code=201)
def create_product(
    request: ProductCreateRequest,
    db: Session = Depends(get_db),
):
    """Save an artisan-reviewed catalogue as a draft or published product."""
    source_path = find_original_image(request.image_id)
    processed_path = UPLOAD_DIR / f"{request.image_id}-no-bg.png"

    product = Product(
        product_title_hi=request.product_title_hi.strip(),
        product_title_en=request.product_title_en.strip(),
        category=request.category.strip(),
        material=request.material,
        shape=request.shape,
        dimensions=request.dimensions,
        manufacturing_time=request.manufacturing_time,
        apparent_use=request.apparent_use,
        visible_colors=request.visible_colors,
        visible_design=request.visible_design,
        description_hi=request.description_hi,
        description_en=request.description_en,
        original_image_url=f"/uploads/products/{source_path.name}",
        processed_image_url=(
            f"/uploads/products/{processed_path.name}"
            if processed_path.is_file() else None
        ),
        raw_transcript=request.raw_transcript,
        corrected_transcript_hi=request.corrected_transcript_hi,
        corrections=[item.model_dump() for item in request.corrections],
        needs_confirmation=request.needs_confirmation,
        tags=request.tags,
        status=request.status,
    )

    try:
        db.add(product)
        db.commit()
        db.refresh(product)
        logger.info("Saved product %s", product.id)
        return {
            "status": "success",
            "message": "Product saved successfully.",
            "product": serialize_product(product),
        }
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error while saving product")
        raise HTTPException(
            status_code=500,
            detail="Could not save product. Check the backend database logs.",
        )


@app.get("/api/v1/products")
def list_products(
    status: Literal["draft", "published", "archived"] | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """List products for the current prototype (authentication is not wired yet)."""
    try:
        statement = select(Product).order_by(desc(Product.created_at)).limit(limit)
        if status:
            statement = statement.where(Product.status == status)
        products = db.execute(statement).scalars().all()
        return {
            "status": "success",
            "count": len(products),
            "products": [serialize_product(item) for item in products],
        }
    except SQLAlchemyError:
        logger.exception("Database error while listing products")
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve products. Check the backend database logs.",
        )


@app.get("/api/v1/products/{product_id}")
def get_product(product_id: str, db: Session = Depends(get_db)):
    try:
        product = get_product_or_404(product_id, db)
        return {"status": "success", "product": serialize_product(product)}
    except SQLAlchemyError:
        logger.exception("Database error while retrieving product")
        raise HTTPException(status_code=500, detail="Could not retrieve product.")


@app.put("/api/v1/products/{product_id}")
def update_product(
    product_id: str,
    request: ProductUpdateRequest,
    db: Session = Depends(get_db),
):
    updates = request.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No product fields were supplied.")

    try:
        product = get_product_or_404(product_id, db)
        non_nullable_collections = {
            "visible_colors", "corrections", "needs_confirmation", "tags"
        }
        if any(updates.get(field, []) is None for field in non_nullable_collections if field in updates):
            raise HTTPException(
                status_code=422,
                detail="Collection fields cannot be null. Send an empty list to clear them.",
            )
        if "status" in updates and updates["status"] is None:
            raise HTTPException(status_code=422, detail="Product status cannot be null.")

        for field, value in updates.items():
            if field == "corrections" and value is not None:
                value = [item.model_dump() for item in request.corrections]
            setattr(product, field, value)
        db.commit()
        db.refresh(product)
        return {
            "status": "success",
            "message": "Product updated successfully.",
            "product": serialize_product(product),
        }
    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error while updating product %s", product_id)
        raise HTTPException(status_code=500, detail="Could not update product.")


@app.delete("/api/v1/products/{product_id}")
def delete_product(product_id: str, db: Session = Depends(get_db)):
    try:
        product = get_product_or_404(product_id, db)
        db.delete(product)
        db.commit()
        return {"status": "success", "message": "Product deleted successfully."}
    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error while deleting product %s", product_id)
        raise HTTPException(status_code=500, detail="Could not delete product.")

