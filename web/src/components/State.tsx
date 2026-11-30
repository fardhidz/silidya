import Icon from "./Icon";

export function Loading({ label = "Memuat…", rows = 0 }: { label?: string; rows?: number }) {
  return (
    <div className="state" role="status" aria-live="polite">
      {rows > 0 ? (
        <div className="skeletons" aria-hidden="true">
          {Array.from({ length: rows }, (_, i) => <div className="skeleton" key={i} />)}
        </div>
      ) : <span className="spinner" aria-hidden="true" />}
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error?: Error | null; onRetry?: () => void }) {
  return (
    <div className="state state--error" role="alert">
      <Icon name="alert" size={28} />
      <p><b>Gagal memuat</b><br />{error?.message ?? "Terjadi kesalahan."}</p>
      {onRetry && <button className="btn btn--primary" onClick={onRetry}><Icon name="refresh" size={18} /> Coba lagi</button>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="state"><Icon name="info" size={26} /><p>{children}</p></div>;
}
