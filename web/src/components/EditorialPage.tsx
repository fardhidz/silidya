import { useSyncExternalStore, type ReactNode } from "react";

const desktopQuery = "(min-width: 1024px)";
const subscribe = (callback: () => void) => {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getSnapshot = () => window.matchMedia(desktopQuery).matches;

export function useEditorialDesktop() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

export default function EditorialPage({ kind, title, description, children }: {
  kind: "publications" | "topics" | "news";
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className={`page editorialPage editorialPage--${kind}`}>
      <div className="editorialPage__head">
        <h1 className="page-title">{title}</h1>
        {description && <p className="editorialPage__description">{description}</p>}
      </div>
      {children}
    </div>
  );
}
