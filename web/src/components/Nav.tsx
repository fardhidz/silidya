import Icon, { type IconName } from "./Icon";
import { ROUTES, BOTTOM_ROUTES, type RouteId } from "../lib/router";

export default function Nav({ current, variant }: { current: RouteId; variant: "top" | "bottom" }) {
  const items = variant === "bottom" ? BOTTOM_ROUTES : ROUTES;

  return (
    <nav className={`nav nav--${variant}`} aria-label={variant === "top" ? "Menu utama" : "Navigasi bawah"}>
      {items.map((r) => {
        const isActive = current === r.id;
        return (
          <a key={r.id} href={`#${r.id}`} aria-current={isActive ? "page" : undefined} className="nav-item">
            <span className="nav-item__icon">
              <Icon name={r.icon as IconName} size={variant === "bottom" ? 22 : 18} />
            </span>
            <span className="nav-item__label">{r.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
