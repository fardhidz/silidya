/**
 * Menu Peta menampilkan halaman mandiri "Peta SLS Jakarta Timur — Indeks Ekologi Satelit (RSEI)"
 * (canvas 2D + panel analisis spasial) yang ditanam sebagai aset statis di /peta/index.html.
 * Halaman itu mengatur tema, filter, dan statusnya sendiri, jadi cukup dibungkus iframe.
 */
export default function StatMap() {
  return (
    <iframe
      className="mapFrame"
      src={`${import.meta.env.BASE_URL}peta/index.html`}
      title="Peta SLS Jakarta Timur — Indeks Ekologi Satelit (RSEI)"
    />
  );
}
