"""Disclosure control terpusat. Satu-satunya tempat aturan sel kecil diterapkan.
Dipanggil saat QUERY (defense-in-depth) dan harus dipanggil juga di pipeline PUBLISH.
Ambang ditetapkan data steward BPS - bukan developer."""
from dataclasses import dataclass
from .config import settings

@dataclass
class Cell:
    value: float | None
    status: str
    is_count: bool

def apply_cell_rule(cell: Cell, min_cell: int | None = None) -> Cell:
    threshold = settings.disclosure_min_cell if min_cell is None else min_cell
    if cell.status == "suppressed":
        return Cell(None, "suppressed", cell.is_count)
    if cell.is_count and cell.value is not None and cell.value < threshold:
        return Cell(None, "suppressed", cell.is_count)
    return cell

def check_query_shape(n_periods: int, n_geos: int, n_dims: int) -> str | None:
    """Batasi kombinasi untuk mempersulit serangan selisih (differencing)."""
    if n_periods > settings.query_max_periods:
        return "Terlalu banyak periode."
    if n_geos > settings.query_max_geographies:
        return "Terlalu banyak wilayah."
    if n_dims > 3:
        return "Terlalu banyak dimensi."
    return None
