import { useEffect, useState } from "react";

export const ROUTES = [
  { id: "beranda", label: "Beranda", icon: "home" },
  { id: "publikasi", label: "Publikasi", icon: "book" },
  { id: "peta", label: "Peta", icon: "map" },
  { id: "tabel", label: "Tabel", icon: "table" },
  { id: "konsultasi", label: "Tanya AI", icon: "chat" },
  { id: "topik", label: "Topik", icon: "layers" },
  { id: "berita", label: "Berita", icon: "news" },
] as const;

/** 5 menu utama untuk navigasi bawah di layar ponsel (termasuk Publikasi) */
export const BOTTOM_ROUTES = [
  { id: "beranda", label: "Beranda", icon: "home" },
  { id: "publikasi", label: "Publikasi", icon: "book" },
  { id: "peta", label: "Peta", icon: "map" },
  { id: "tabel", label: "Tabel", icon: "table" },
  { id: "konsultasi", label: "Tanya AI", icon: "chat" },
] as const;

export type RouteId = (typeof ROUTES)[number]["id"];

const read = (): RouteId => {
  const id = location.hash.replace(/^#\/?/, "").split("?")[0];
  return (ROUTES.find((r) => r.id === id)?.id ?? "beranda") as RouteId;
};

/** Router berbasis hash: aman untuk hosting statis, PWA, maupun WebView Capacitor. */
export function useRoute(): RouteId {
  const [r, setR] = useState<RouteId>(read);
  useEffect(() => {
    const f = () => setR(read());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return r;
}
