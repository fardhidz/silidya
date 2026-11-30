"""Model data inti (selaras Bab 9 rancangan). Geometri PostGIS & pgvector ditambahkan lewat migrasi Alembic berikutnya."""
import enum
from datetime import datetime, date
from sqlalchemy import (String, Integer, Boolean, Text, ForeignKey, DateTime, Date,
                        Numeric, Enum, UniqueConstraint, Index, func)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .db import Base

class PublishStatus(str, enum.Enum):
    draft = "draft"
    in_review = "in_review"
    approved = "approved"
    published = "published"
    withdrawn = "withdrawn"

class ObsStatus(str, enum.Enum):
    normal = "normal"
    provisional = "provisional"
    revised = "revised"
    suppressed = "suppressed"

class Indicator(Base):
    __tablename__ = "indicators"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(64), unique=True)
    name: Mapped[str] = mapped_column(String(255))
    definition: Mapped[str] = mapped_column(Text, default="")
    unit: Mapped[str] = mapped_column(String(64), default="")
    method: Mapped[str] = mapped_column(Text, default="")
    # True bila nilai = cacah (jumlah orang/usaha/RT) sehingga sel kecil harus ditekan
    is_count: Mapped[bool] = mapped_column(Boolean, default=False)

class Geography(Base):
    __tablename__ = "geographies"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(32), index=True)
    name: Mapped[str] = mapped_column(String(255))
    level: Mapped[str] = mapped_column(String(32))  # kota/kecamatan/kelurahan
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("geographies.id"))
    valid_from: Mapped[date | None] = mapped_column(Date)
    valid_to: Mapped[date | None] = mapped_column(Date)

class Dataset(Base):
    __tablename__ = "datasets"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(64), unique=True)
    title: Mapped[str] = mapped_column(String(255))
    subject: Mapped[str] = mapped_column(String(128), default="")
    source: Mapped[str] = mapped_column(String(255), default="")
    owner_unit: Mapped[str] = mapped_column(String(128), default="")
    versions: Mapped[list["DatasetVersion"]] = relationship(back_populates="dataset")

class DatasetVersion(Base):
    __tablename__ = "dataset_versions"
    __table_args__ = (UniqueConstraint("dataset_id", "version"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    dataset_id: Mapped[int] = mapped_column(ForeignKey("datasets.id"))
    version: Mapped[str] = mapped_column(String(32))
    status: Mapped[PublishStatus] = mapped_column(Enum(PublishStatus), default=PublishStatus.draft)
    changelog: Mapped[str] = mapped_column(Text, default="")
    supersedes_id: Mapped[int | None] = mapped_column(ForeignKey("dataset_versions.id"))
    approved_by: Mapped[str | None] = mapped_column(String(128))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    checksum: Mapped[str | None] = mapped_column(String(64))
    dataset: Mapped[Dataset] = relationship(back_populates="versions")

class Observation(Base):
    __tablename__ = "observations"
    __table_args__ = (
        # grain_key = hash terkanonisasi dari dimension_json -> mencegah duplikasi diam-diam
        UniqueConstraint("dataset_version_id", "indicator_id", "geography_id", "period_code", "grain_key",
                         name="uq_observation_grain"),
        Index("ix_obs_lookup", "dataset_version_id", "indicator_id", "period_code"),
        Index("ix_obs_dim", "dimension_json", postgresql_using="gin"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    dataset_version_id: Mapped[int] = mapped_column(ForeignKey("dataset_versions.id"))
    indicator_id: Mapped[int] = mapped_column(ForeignKey("indicators.id"))
    geography_id: Mapped[int | None] = mapped_column(ForeignKey("geographies.id"))
    period_code: Mapped[str] = mapped_column(String(16))
    grain_key: Mapped[str] = mapped_column(String(64), default="")
    dimension_json: Mapped[dict] = mapped_column(JSONB, default=dict)
    value_numeric: Mapped[float | None] = mapped_column(Numeric(20, 6))
    value_text: Mapped[str | None] = mapped_column(String(64))
    observation_status: Mapped[ObsStatus] = mapped_column(Enum(ObsStatus), default=ObsStatus.normal)
    quality_note: Mapped[str] = mapped_column(Text, default="")
