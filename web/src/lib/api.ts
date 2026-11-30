import { useCallback, useEffect, useState } from "react";

const BASE_URL = import.meta.env.BASE_URL; // "/" (web & Capacitor)
export const MAP_BASE: string = import.meta.env.VITE_MAP_DATA_BASE ?? `${BASE_URL}map`;
export const CONTENT_BASE = `${BASE_URL}content`;
export const DATA_BASE = `${BASE_URL}data`;
// Backend FastAPI (proxy Gemini & kontak layanan); override via VITE_API_BASE saat build APK/hosted.
// Dev: backend lokal. Produksi web (Vercel): "" => fungsi serverless di /api pada domain yang sama.
// Build APK (mode native) wajib mengisi VITE_API_BASE dengan URL absolut.
export const API_BASE: string =
  import.meta.env.VITE_API_BASE ?? (import.meta.env.DEV ? "http://127.0.0.1:8000" : "");

export class FetchError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

const memo = new Map<string, Promise<unknown>>();

/** Ambil JSON dengan pemeriksaan status HTTP, pesan galat berbahasa Indonesia, dan cache promise per sesi. */
export function getJson<T>(url: string, opts: { fresh?: boolean } = {}): Promise<T> {
  const hit = memo.get(url);
  if (hit && !opts.fresh) return hit as Promise<T>;
  const p = fetch(url)
    .then((r) => {
      if (!r.ok) throw new FetchError(`Server menjawab ${r.status}.`, r.status);
      return r.json() as Promise<T>;
    })
    .catch((e: unknown) => {
      memo.delete(url); // jangan menyimpan kegagalan
      if (e instanceof FetchError) throw e;
      throw new FetchError(navigator.onLine ? "Data tidak dapat dimuat." : "Perangkat sedang offline.");
    });
  memo.set(url, p);
  return p;
}

type Snap<T> = { url: string | null; data?: T; error?: Error; loading: boolean };

/** Hook pemuat JSON. `data` hanya terisi bila cocok dengan `url` saat ini (tidak ada data basi lintas-indikator). */
export function useJson<T>(url: string | null) {
  const [snap, setSnap] = useState<Snap<T>>({ url, loading: !!url });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!url) {
      setSnap({ url, loading: false });
      return;
    }
    let alive = true;
    setSnap((s) => ({ url, data: s.url === url ? s.data : undefined, loading: true }));
    getJson<T>(url, { fresh: tick > 0 }).then(
      (data) => alive && setSnap({ url, data, loading: false }),
      (error: Error) => alive && setSnap({ url, error, loading: false }),
    );
    return () => {
      alive = false;
    };
  }, [url, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = snap.url === url;
  return {
    data: current ? snap.data : undefined,
    error: current ? snap.error : undefined,
    loading: current ? snap.loading : !!url,
    reload,
  };
}
