"""SQLAlchemy models matching the public Supabase schema."""

from uuid import UUID

from sqlalchemy import DateTime, Text, func, text
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


class Product(Base):
    __tablename__ = "products"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    artisan_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), nullable=True
    )

    product_title_hi: Mapped[str] = mapped_column(Text, nullable=False)
    product_title_en: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(Text, nullable=False)

    material: Mapped[str | None] = mapped_column(Text, nullable=True)
    shape: Mapped[str | None] = mapped_column(Text, nullable=True)
    dimensions: Mapped[str | None] = mapped_column(Text, nullable=True)
    manufacturing_time: Mapped[str | None] = mapped_column(Text, nullable=True)
    apparent_use: Mapped[str | None] = mapped_column(Text, nullable=True)

    visible_colors: Mapped[list[str]] = mapped_column(
        ARRAY(Text), nullable=False, server_default=text("'{}'")
    )
    visible_design: Mapped[str | None] = mapped_column(Text, nullable=True)

    description_hi: Mapped[str | None] = mapped_column(Text, nullable=True)
    description_en: Mapped[str | None] = mapped_column(Text, nullable=True)

    original_image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    processed_image_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    raw_transcript: Mapped[str | None] = mapped_column(Text, nullable=True)
    corrected_transcript_hi: Mapped[str | None] = mapped_column(Text, nullable=True)
    corrections: Mapped[list[dict]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    needs_confirmation: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    tags: Mapped[list[str]] = mapped_column(
        ARRAY(Text), nullable=False, server_default=text("'{}'")
    )

    status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'draft'")
    )
    created_at: Mapped[object] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[object] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
