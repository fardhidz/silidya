import { Suspense, lazy, useEffect, useRef } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import Nav from "./components/Nav";
import { Loading } from "./components/State";
import { ROUTES, useRoute } from "./lib/router";
import ContentList from "./pages/ContentList";
import Home from "./pages/Home";
import Konsultasi from "./pages/Konsultasi";
import Tabel from "./pages/Tabel";
import Topik from "./pages/Topik";
import "./styles.css";
import bpsLogo from "../assets/logo-bps.png";

// Halaman peta (~4 MB, termasuk geometri SLS) hanya dimuat saat menu Peta dibuka -> beranda tetap ringan.
const StatMap = lazy(() => import("./features/map/StatMap"));

export default function App() {
  const route = useRoute();
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = `${ROUTES.find((r) => r.id === route)?.label} · Si Lidya 2.0`;
    main.current?.scrollTo(0, 0);
  }, [route]);

  return (
    <div className="app" data-route={route}>
      <header className="header">
        <a className="brand" href="#beranda" aria-label="Si Lidya 2.0 — Beranda">
          <img src={`${import.meta.env.BASE_URL}icons/brand-mark.png`} alt="" width={36} height={36} />
          <span><b>Si Lidya 2.0</b><small>BPS Kota Jakarta Timur</small></span>
        </a>
        <Nav current={route} variant="top" />
        <span className="header__agency"><img src={bpsLogo} alt="Logo BPS" /><span>BADAN PUSAT<br />STATISTIK</span></span>
      </header>

      <main ref={main} className={route === "peta" ? "main main--map" : "main"} id="main" tabIndex={-1}>
        <ErrorBoundary resetKey={route}>
          {route === "peta" ? <Suspense fallback={<div className="page"><Loading label="Memuat peta…" /></div>}><StatMap /></Suspense>
            : route === "tabel" ? <Tabel />
            : route === "konsultasi" ? <Konsultasi />
            : route === "topik" ? <Topik />
            : route === "berita" ? <ContentList file="news" title="Berita" />
            : route === "publikasi" ? <ContentList file="publications" title="Publikasi" />
            : <Home />}
        </ErrorBoundary>
      </main>

      <Nav current={route} variant="bottom" />
    </div>
  );
}
