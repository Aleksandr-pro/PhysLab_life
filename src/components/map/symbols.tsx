import { useId } from "react";
import type { LegendItem } from "@/lib/map-types";

/** Точечный условный знак с центром в (0,0), габарит 16×16 */
export function PointSign({ sign, color }: { sign: string; color: string }) {
  const halo = { stroke: "#fff", strokeWidth: 3.5, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const solid = { ...halo, fill: color };
  const open = { fill: "#fff", stroke: color, strokeWidth: 2 };
  switch (sign) {
    case "city":
      return (
        <g>
          <circle r="6" {...open} />
          <circle r="2.4" fill={color} />
        </g>
      );
    case "star":
      return <path d="M0-8.5 2.1-2.9 8.1-2.6 3.4 1.1 5 6.9 0 3.6-5 6.9-3.4 1.1-8.1-2.6-2.1-2.9Z" {...solid} />;
    case "peak":
      return <path d="M0-7.5 8 6.5H-8Z" {...solid} />;
    case "volcano":
      return (
        <g>
          <path d="M-8 7-3-3h6l5 10Z" {...solid} />
          <path d="M0-4V-9M-3-4.5-5-8M3-4.5 5-8" stroke={color} strokeWidth="1.6" fill="none" />
        </g>
      );
    case "depression":
      return (
        <g>
          <circle r="7" {...open} />
          <path d="M-4 0H4" stroke={color} strokeWidth="2.2" />
        </g>
      );
    case "high":
    case "low":
      return (
        <g>
          <circle r="9" {...open} />
          <text textAnchor="middle" dy="4" fontSize="11.5" fontWeight="700" fill={color}>
            {sign === "high" ? "В" : "Н"}
          </text>
        </g>
      );
    case "square":
      return <rect x="-6" y="-6" width="12" height="12" {...solid} />;
    case "square-open":
      return <rect x="-5.5" y="-5.5" width="11" height="11" {...open} strokeWidth="2.6" />;
    case "triangle":
      return <path d="M0-7 7 5.5H-7Z" {...open} strokeWidth="2.4" />;
    case "triangle-down":
      return <path d="M0 7 8-6.5H-8Z" {...solid} />;
    case "diamond":
      return <path d="M0-8 7 0 0 8-7 0Z" {...solid} />;
    case "ring":
      return (
        <g>
          <circle r="6.5" {...open} />
          <circle r="3" fill="none" stroke={color} strokeWidth="1.2" />
        </g>
      );
    case "half":
      return (
        <g>
          <circle r="6.5" {...open} />
          <path d="M0-6.5A6.5 6.5 0 0 0 0 6.5Z" fill={color} />
        </g>
      );
    case "cross":
      return (
        <g>
          <circle r="7" {...open} />
          <path d="M-4.5-4.5 4.5 4.5M4.5-4.5-4.5 4.5" stroke={color} strokeWidth="1.8" />
        </g>
      );
    default:
      return <circle r="5" {...solid} />;
  }
}

export function AreaPattern({ id, sign, color }: { id: string; sign: string; color: string }) {
  return (
    <pattern id={id} width="9" height="9" patternUnits="userSpaceOnUse">
      <rect width="9" height="9" fill={color} fillOpacity="0.14" />
      {sign === "hatch" && <path d="M-2 2 2-2M0 9 9 0M7 11 11 7" stroke={color} strokeWidth="1.5" />}
      {sign === "cross" && <path d="M0 0 9 9M9 0 0 9" stroke={color} strokeWidth="1.1" />}
      {sign === "dots" && <circle cx="4.5" cy="4.5" r="1.7" fill={color} />}
    </pattern>
  );
}

export function lineStyle(sign: string, arrow = false) {
  if (arrow) {
    return { width: sign === "bold" ? 6.5 : 3, dash: sign === "dash" ? "9 6" : undefined };
  }
  const styles: Record<string, { width: number; dash?: string; ticks?: boolean }> = {
    solid: { width: 2.5 },
    bold: { width: 4.5 },
    dash: { width: 2.5, dash: "9 6" },
    dot: { width: 4, dash: "0.1 8" },
    ridge: { width: 4, ticks: true },
    border: { width: 2.5, dash: "14 5 2 5" },
  };
  return styles[sign] ?? styles.solid;
}

export function Swatch({ item }: { item: Pick<LegendItem, "kind" | "sign" | "color"> }) {
  const id = useId();
  const style = lineStyle(item.sign, item.kind === "arrow");
  return (
    <svg width="34" height="22" viewBox="0 0 34 22" className="light-surface shrink-0 rounded-[2px] border border-line" style={{ background: "#fff" }} aria-hidden="true">
      {item.kind === "point" && (
        <g transform="translate(17 11)">
          <PointSign sign={item.sign} color={item.color} />
        </g>
      )}
      {(item.kind === "line" || item.kind === "arrow") && (
        <g stroke={item.color} fill="none">
          <path d={item.kind === "arrow" ? "M4 11H23" : "M3 11H31"} strokeWidth={style.width} strokeDasharray={style.dash} strokeLinecap={item.sign === "dot" ? "round" : "butt"} />
          {"ticks" in style && style.ticks && <path d="M3 11H31" strokeWidth="11" strokeDasharray="1.6 5" />}
          {item.kind === "arrow" && <path d="M31 11 21 5.5v11Z" fill={item.color} stroke="none" />}
        </g>
      )}
      {item.kind === "area" && (
        <>
          {item.sign !== "fill" && (
            <defs>
              <AreaPattern id={id} sign={item.sign} color={item.color} />
            </defs>
          )}
          <rect x="4" y="4" width="26" height="14" fill={item.sign === "fill" ? item.color : `url(#${id})`} fillOpacity={item.sign === "fill" ? 0.75 : 1} stroke={item.color} strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}
