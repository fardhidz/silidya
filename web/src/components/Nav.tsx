import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "./Icon";
import { ROUTES, BOTTOM_ROUTES, type RouteId } from "../lib/router";

const MORE_ROUTES = [
  { id: "publikasi", label: "Publikasi", icon: "book" },
  { id: "topik", label: "Topik Statistik", icon: "layers" },
  { id: "berita", label: "Berita & Rilis", icon: "news" },
] as const;

export default function Nav({ current, variant }: { current: RouteId; variant: "top" | "bottom" }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const firstMoreLink = useRef<HTMLAnchorElement>(null);
  const items = variant === "bottom" ? BOTTOM_ROUTES : ROUTES;
  const moreActive = MORE_ROUTES.some((route) => route.id === current);

  useEffect(() => { setMoreOpen(false); }, [current]);
  useEffect(() => {
    if (!moreOpen) return;
    firstMoreLink.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  return <>
    {variant === "bottom" && <>
      <button type="button" className={`mobileMore__backdrop${moreOpen ? " is-open" : ""}`} aria-label="Tutup menu lainnya" tabIndex={moreOpen ? 0 : -1} onClick={() => setMoreOpen(false)} />
      <section className={`mobileMore${moreOpen ? " is-open" : ""}`} id="mobile-more-menu" role="dialog" aria-modal={moreOpen} aria-label="Menu lainnya" aria-hidden={!moreOpen}>
        <div className="mobileMore__handle" aria-hidden="true" />
        <div className="mobileMore__heading">Lainnya</div>
        <div className="mobileMore__links">
          {MORE_ROUTES.map((route, index) => <a key={route.id} ref={index === 0 ? firstMoreLink : undefined} tabIndex={moreOpen ? 0 : -1} className="mobileMore__link" data-route={route.id} href={`#${route.id}`} aria-current={current === route.id ? "page" : undefined} onClick={() => setMoreOpen(false)}>
            <Icon name={route.icon} size={21} /><span>{route.label}</span><Icon name="right" size={17} />
          </a>)}
        </div>
      </section>
    </>}
    <nav className={`nav nav--${variant}`} aria-label={variant === "top" ? "Menu utama" : "Navigasi bawah"}>
      {items.map((route) => <a key={route.id} href={`#${route.id}`} aria-current={current === route.id ? "page" : undefined} className="nav-item" onClick={() => setMoreOpen(false)}>
        <span className="nav-item__icon"><Icon name={route.icon as IconName} size={variant === "bottom" ? 22 : 20} /></span>
        <span className="nav-item__label">{route.label}</span>
      </a>)}
      {variant === "bottom" && <button ref={moreButton} type="button" className="nav-item nav-item--more" aria-current={moreActive ? "page" : undefined} aria-expanded={moreOpen} aria-controls="mobile-more-menu" onClick={() => setMoreOpen((open) => !open)}>
        <span className="nav-item__icon"><Icon name="more" size={22} /></span>
        <span className="nav-item__label">Lainnya</span>
      </button>}
    </nav>
  </>;
}
