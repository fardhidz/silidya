import { useEffect, useState } from "react";
import type { SeriesPoint } from "../lib/types";
import { fmtAxis } from "../lib/series";

/** Menghasilkan kurva bezier kubik halus (Catmull-Rom spline) melalui titik-titik data */
function getSmoothSpline(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? i : i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;

    const cp1x = p1.x + (p2.x - p0.x) / 5.5;
    const cp1y = p1.y + (p2.y - p0.y) / 5.5;
    const cp2x = p2.x - (p3.x - p1.x) / 5.5;
    const cp2y = p2.y - (p3.y - p1.y) / 5.5;

    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

export default function TrendChart({
  points,
  unit,
  selectedYear,
  onSelect,
}: {
  points: SeriesPoint[];
  unit: string;
  selectedYear?: number;
  onSelect?: (year: number) => void;
}) {
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = matchMedia("(max-width: 899px)");
    const f = () => setNarrow(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);

  if (points.length < 2) return null;

  // Resolusi kanvas viewBox
  const W = narrow ? 360 : 640;
  const H = narrow ? 210 : 205;
  const L = narrow ? 48 : 56;
  const R = narrow ? 16 : 20;
  const T = narrow ? 36 : 24;
  const B = 28;

  const vs = points.map((p) => p.value);
  let lo = Math.min(...vs);
  let hi = Math.max(...vs);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.15;
  lo -= pad;
  hi += pad;

  const firstYear = points[0].year;
  const lastYear = points[points.length - 1].year;
  const getX = (i: number) => L + ((narrow ? i / (points.length - 1) : (points[i].year - firstYear) / (lastYear - firstYear || 1)) * (W - L - R));
  const getY = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);

  const coords = points.map((p, i) => ({ x: getX(i), y: getY(p.value) }));
  const smoothCurve = getSmoothSpline(coords);
  const desktopSegments = points.slice(1).flatMap((point, i) => point.year - points[i].year === 1 ? [`M ${coords[i].x.toFixed(1)},${coords[i].y.toFixed(1)} L ${coords[i + 1].x.toFixed(1)},${coords[i + 1].y.toFixed(1)}`] : []);
  const areaPath = `${smoothCurve} L ${coords[coords.length - 1].x.toFixed(1)},${H - B} L ${coords[0].x.toFixed(1)},${H - B} Z`;

  // Ticks grid vertikal
  const ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3);

  // Titik aktif (default ke titik terakhir jika tidak ada yang dipilih)
  const activeIndex = selectedYear ? points.findIndex((p) => p.year === selectedYear) : points.length - 1;
  const activePt = points[activeIndex >= 0 ? activeIndex : points.length - 1];
  const activeCoord = coords[activeIndex >= 0 ? activeIndex : coords.length - 1];

  const pick = (year: number) => onSelect?.(year);

  // Perhitungan posisi tooltip pill agar tidak keluar kanvas
  const tooltipText = `${activePt.year}: ${activePt.value.toLocaleString("id-ID")} ${unit}`;
  const pillW = Math.max(88, tooltipText.length * 6.5);
  const pillX = Math.max(L + pillW / 2, Math.min(W - R - pillW / 2, activeCoord.x));
  const pillY = Math.max(16, activeCoord.y - 14);

  return (
    <svg
      className="trend"
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label={`Grafik Tren Statistik ${points[0].year} sampai ${points[points.length - 1].year}, satuan ${unit}.`}
      style={{ overflow: "visible" }}
    >
      <defs>
        {/* Soft Modern Gradient Fill */}
        <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={narrow ? "#1d4ed8" : "#0e7490"} stopOpacity="0.22" />
          <stop offset="85%" stopColor={narrow ? "#1d4ed8" : "#0e7490"} stopOpacity="0.02" />
          <stop offset="100%" stopColor={narrow ? "#1d4ed8" : "#0e7490"} stopOpacity="0.00" />
        </linearGradient>

        {/* Drop shadow untuk tooltip */}
        <filter id="pillShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* Grid horizontal bergaris putus-putus rapi */}
      {ticks.map((t, i) => (
        <g key={i}>
          <line
            x1={L}
            x2={W - R}
            y1={getY(t)}
            y2={getY(t)}
            stroke="var(--line)"
            strokeWidth="1"
            strokeDasharray={i === 0 ? "none" : "3,3"}
          />
          <text
            x={L - 8}
            y={getY(t) + 3.5}
            fill="var(--muted)"
            fontSize="10.5"
            fontFamily="system-ui, sans-serif"
            textAnchor="end"
          >
            {fmtAxis(t)}
          </text>
        </g>
      ))}

      {/* Garis vertikal indikator di titik aktif */}
      <line
        x1={activeCoord.x}
        x2={activeCoord.x}
        y1={activeCoord.y}
        y2={H - B}
        stroke={narrow ? "#1d4ed8" : "#0e7490"}
        strokeWidth="1.5"
        strokeDasharray="2,2"
        opacity="0.6"
      />

      {/* Area Kurva Terisi */}
      {narrow && <path d={areaPath} fill="url(#trendGradient)" />}

      {/* Garis Kurva Halus */}
      <path
        d={narrow ? smoothCurve : desktopSegments.join(" ")}
        fill="none"
        stroke={narrow ? "#1d4ed8" : "#0e7490"}
        strokeWidth={narrow ? 2.4 : 2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Titik-Titik Data */}
      {points.map((p, i) => {
        const c = coords[i];
        const isActive = p.year === activePt.year;
        return (
          <g key={p.year}>
            {/* Halo ring pada titik aktif */}
            {isActive && (
              <>
                <circle cx={c.x} cy={c.y} r="9" fill={narrow ? "#1d4ed8" : "#0e7490"} opacity="0.18" />
                <circle cx={c.x} cy={c.y} r="6" fill="none" stroke={narrow ? "#1d4ed8" : "#0e7490"} strokeWidth="2" />
              </>
            )}

            {/* Titik Inti */}
            <circle
              cx={c.x}
              cy={c.y}
              r={isActive ? 4.5 : 3.5}
              fill={isActive ? (narrow ? "#1d4ed8" : "#0e7490") : "#ffffff"}
              stroke={narrow ? "#1d4ed8" : "#0e7490"}
              strokeWidth="2"
            />

            {/* Target sentuh yang ramah jari */}
            <circle
              cx={c.x}
              cy={c.y}
              r="18"
              fill="transparent"
              style={{ cursor: "pointer" }}
              tabIndex={0}
              role="button"
              aria-label={`${p.year}: ${p.value.toLocaleString("id-ID")} ${unit}`}
              onClick={() => pick(p.year)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  pick(p.year);
                }
              }}
            />

            {/* Label Tahun pada Sumbu X */}
            {(narrow || points.length <= 9 || i === 0 || i === points.length - 1 || isActive || i % 3 === 0) && <text
              x={c.x}
              y={H - 8}
              fill={isActive ? "var(--brand-ink)" : "var(--muted)"}
              fontWeight={isActive ? "700" : "500"}
              fontSize="11"
              fontFamily="system-ui, sans-serif"
              textAnchor="middle"
            >
              {p.year}
            </text>}
          </g>
        );
      })}

      {/* Floating Data Pill / Executive Tooltip di Titik Aktif */}
      <g filter="url(#pillShadow)">
        <rect
          x={pillX - pillW / 2}
          y={pillY - 14}
          width={pillW}
          height="22"
          rx="6"
          fill="var(--ink)"
        />
        <polygon
          points={`${activeCoord.x - 4},${pillY + 8} ${activeCoord.x + 4},${pillY + 8} ${activeCoord.x},${pillY + 12}`}
          fill="var(--ink)"
        />
        <text
          x={pillX}
          y={pillY + 1}
          fill="#ffffff"
          fontSize="10.5"
          fontWeight="600"
          fontFamily="system-ui, sans-serif"
          textAnchor="middle"
        >
          {tooltipText}
        </text>
      </g>
    </svg>
  );
}
