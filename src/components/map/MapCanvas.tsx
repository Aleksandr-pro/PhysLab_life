"use client";

import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { geoConicEqualArea, geoDistance, geoNaturalEarth1 } from "d3-geo";
import type { Feature, LegendItem, LegendKind, MapTheme, Point } from "@/lib/map-types";
import { BaseMap, type Layers, type MapData } from "./BaseMap";
import { AreaPattern, lineStyle, PointSign } from "./symbols";

export type CanvasHandle = { zoom: (factor: number) => void; fit: () => void };

type View = { k: number; x: number; y: number };

type Props = {
  data: MapData;
  theme: MapTheme;
  relief: boolean;
  layers: Layers;
  showLabels: boolean;
  legend: LegendItem[];
  features: Feature[];
  draft: { kind: LegendKind | "measure"; points: Point[]; item?: LegendItem } | null;
  selectedId: string | null;
  draggable: boolean;
  cursor: string;
  onTap: (p: Point, featureId: string | null, k: number) => void;
  onDragStart: (featureId: string) => void;
  onDrag: (featureId: string, vertex: number | null, dx: number, dy: number) => void;
};

export function makeProjection(data: MapData) {
  const p = data.projection;
  const projection = p.parallels ? geoConicEqualArea().parallels(p.parallels) : geoNaturalEarth1();
  return projection.rotate(p.rotate).scale(p.scale).translate(p.translate);
}

/** Гладкая кривая Катмулла — Рома через все точки */
function curve(pts: Point[], closed: boolean) {
  const n = pts.length;
  if (!n) return "";
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  if (n < 3) return d + pts.slice(1).map((p) => `L${f(p[0])},${f(p[1])}`).join("") + (closed ? "Z" : "");
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

function arrowHead(pts: Point[], size: number) {
  const b = pts[pts.length - 1];
  const a = pts[pts.length - 2];
  if (!a) return "";
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const at = (off: number) => `${(b[0] - size * Math.cos(angle + off)).toFixed(1)},${(b[1] - size * Math.sin(angle + off)).toFixed(1)}`;
  const tip = `${(b[0] + 4 * Math.cos(angle)).toFixed(1)},${(b[1] + 4 * Math.sin(angle)).toFixed(1)}`;
  return `M${tip}L${at(0.48)}L${at(-0.48)}Z`;
}

const textStyle = {
  paintOrder: "stroke" as const,
  stroke: "#fff",
  strokeWidth: 3.5,
  strokeLinejoin: "round" as const,
  style: { userSelect: "none" as const },
};

export const MapCanvas = forwardRef<CanvasHandle, Props>(function MapCanvas(props, ref) {
  const { data, theme, layers, showLabels, legend, features, draft, selectedId } = props;
  const uid = useId().replace(/:/g, "");
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null);
  const [geo, setGeo] = useState<[number, number] | null>(null);
  const projection = useMemo(() => makeProjection(data), [data]);

  const fitView = useCallback(
    (w: number, h: number): View => {
      const whole = Math.min(w / data.width, h / data.height);
      // На узком экране карта сразу занимает заметную часть высоты
      const k = h > w ? Math.max(whole, Math.min(whole * 1.8, h / data.height)) : whole;
      return { k, x: (w - data.width * k) / 2, y: (h - data.height * k) / 2 };
    },
    [data],
  );

  const clamp = useCallback(
    (v: View, w: number, h: number): View => {
      const min = Math.min(w / data.width, h / data.height);
      const k = Math.max(min * 0.9, Math.min(min * 16, v.k));
      const ratio = k / v.k;
      const x = w / 2 - (w / 2 - v.x) * ratio;
      const y = h / 2 - (h / 2 - v.y) * ratio;
      return {
        k,
        x: Math.max(w / 2 - data.width * k, Math.min(w / 2, x)),
        y: Math.max(h / 2 - data.height * k, Math.min(h / 2, y)),
      };
    },
    [data],
  );

  useEffect(() => {
    const el = box.current!;
    let last = { w: 0, h: 0 };
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const prev = last;
      last = { w, h };
      setSize({ w, h });
      setView((v) => (v && prev.w ? clamp({ ...v, x: v.x + (w - prev.w) / 2, y: v.y + (h - prev.h) / 2 }, w, h) : fitView(w, h)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [clamp, fitView]);

  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) => {
      setView((v) => {
        if (!v) return v;
        const { w, h } = { w: box.current!.clientWidth, h: box.current!.clientHeight };
        const min = Math.min(w / data.width, h / data.height);
        const k = Math.max(min * 0.9, Math.min(min * 16, v.k * factor));
        const r = k / v.k;
        return clamp({ k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }, w, h);
      });
    },
    [clamp, data],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoom: (f) => zoomAt(f, size.w / 2, size.h / 2),
      fit: () => setView(fitView(size.w, size.h)),
    }),
    [zoomAt, fitView, size],
  );

  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomAt]);

  /* ——— Жесты: касание, перетаскивание, щипок ——— */
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{ start: Point; view: View; moved: boolean; fid: string | null; vertex: number | null; dist: number; pinched: boolean } | null>(null);

  const local = (e: React.PointerEvent): Point => {
    const r = box.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const toMap = (s: Point, v: View): Point => [(s[0] - v.x) / v.k, (s[1] - v.y) / v.k];

  const down = (e: React.PointerEvent) => {
    if (!view || e.button > 0) return;
    box.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    const target = (e.target as Element).closest("[data-fid]");
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        start: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        view,
        moved: true,
        fid: null,
        vertex: null,
        dist: Math.hypot(a[0] - b[0], a[1] - b[1]),
        pinched: true,
      };
    } else if (pointers.current.size === 1) {
      const vertex = target?.getAttribute("data-vertex");
      gesture.current = {
        start: local(e),
        view,
        moved: false,
        fid: target?.getAttribute("data-fid") ?? null,
        vertex: vertex == null ? null : Number(vertex),
        dist: 0,
        pinched: false,
      };
    }
  };

  const move = (e: React.PointerEvent) => {
    const p = local(e);
    if (view && e.pointerType === "mouse") {
      const ll = projection.invert?.(toMap(p, view));
      setGeo(ll && Math.abs(ll[0]) <= 180 && Math.abs(ll[1]) <= 90 ? (ll as [number, number]) : null);
    }
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, p);

    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const k = g.view.k * (Math.hypot(a[0] - b[0], a[1] - b[1]) / (g.dist || 1));
      const r = k / g.view.k;
      setView(clamp({ k, x: mid[0] - (g.start[0] - g.view.x) * r, y: mid[1] - (g.start[1] - g.view.y) * r }, size.w, size.h));
      return;
    }
    if (g.pinched) return;
    const dx = p[0] - g.start[0];
    const dy = p[1] - g.start[1];
    const dragging = props.draggable && g.fid && g.fid === selectedId;
    if (!g.moved) {
      if (Math.hypot(dx, dy) < (e.pointerType === "mouse" ? 4 : 9)) return;
      g.moved = true;
      if (dragging) props.onDragStart(g.fid!);
    }
    if (dragging) props.onDrag(g.fid!, g.vertex, dx / g.view.k, dy / g.view.k);
    else setView(clamp({ k: g.view.k, x: g.view.x + dx, y: g.view.y + dy }, size.w, size.h));
  };

  const up = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!pointers.current.delete(e.pointerId) || !g) return;
    if (pointers.current.size === 0) {
      if (!g.moved && !g.pinched && view && e.type === "pointerup") {
        const pt = toMap(g.start, view);
        if (pt[0] >= 0 && pt[1] >= 0 && pt[0] <= data.width && pt[1] <= data.height) props.onTap(pt, g.fid, view.k);
      }
      gesture.current = null;
    }
  };

  /* ——— Масштабная линейка ——— */
  let scaleBar: { px: number; label: string } | null = null;
  if (view && size.w) {
    const a = projection.invert?.(toMap([size.w / 2 - 50, size.h / 2], view));
    const b = projection.invert?.(toMap([size.w / 2 + 50, size.h / 2], view));
    if (a && b) {
      const per100 = geoDistance(a as [number, number], b as [number, number]) * 6371;
      if (per100 > 0 && Number.isFinite(per100)) {
        const pow = 10 ** Math.floor(Math.log10(per100));
        const nice = [5, 2, 1].map((m) => m * pow).find((v) => v <= per100) ?? pow;
        scaleBar = { px: (nice / per100) * 100, label: `${nice.toLocaleString("ru-RU")} км` };
      }
    }
  }

  const legendById = new Map(legend.map((l) => [l.id, l]));
  const S = (p: Point): Point => (view ? [p[0] * view.k + view.x, p[1] * view.k + view.y] : p);
  const zoomLevel = view && size.w ? view.k / Math.min(size.w / data.width, size.h / data.height) : 1;
  const maxRank = (data.region === "kz" ? 6 : 2) + Math.log2(Math.max(1, zoomLevel)) * 1.6;
  const order = { area: 0, line: 1, arrow: 2, point: 3, text: 4 };
  const sorted = [...features].sort((a, b) => order[a.type] - order[b.type]);

  // Названия стран: сначала крупные, налезающие друг на друга пропускаются
  const names: { name: string; x: number; y: number; home: boolean }[] = [];
  if (showLabels && view) {
    const boxes: [number, number, number, number][] = [];
    for (const c of [...data.countries].sort((a, b) => a.rank - b.rank)) {
      if (!c.label || c.rank > maxRank) continue;
      const [x, y] = S(c.label);
      const home = c.color === -1;
      const half = (c.name.length * (home ? 14 : 11) * 0.62) / 2 + 3;
      const box: [number, number, number, number] = [x - half, y - 11, x + half, y + 5];
      if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box);
      names.push({ name: c.name, x, y, home });
    }
  }

  const renderFeature = (f: Feature) => {
    const item = f.legendId ? legendById.get(f.legendId) : undefined;
    const pts = f.points.map(S);
    const color = item?.color ?? "#1c1c1c";
    const sign = item?.sign ?? "solid";
    const selected = f.id === selectedId;
    let body: React.ReactNode = null;
    let labelAt: Point = pts[0];
    let anchor: "start" | "middle" = "middle";

    if (f.type === "point") {
      body = (
        <g transform={`translate(${pts[0][0]},${pts[0][1]})`}>
          <circle r="15" fill="transparent" />
          {selected && <circle r="13" fill="none" stroke="#1f4f5c" strokeWidth="1.5" strokeDasharray="3 3" />}
          <PointSign sign={sign} color={color} />
        </g>
      );
      labelAt = [pts[0][0] + 11, pts[0][1] + 4];
      anchor = "start";
    } else if (f.type === "line" || f.type === "arrow") {
      const d = curve(pts, false);
      const style = lineStyle(sign, f.type === "arrow");
      body = (
        <g fill="none">
          <path d={d} stroke="transparent" strokeWidth="22" />
          {selected && <path d={d} stroke="#1f4f5c" strokeOpacity="0.25" strokeWidth={style.width + 9} />}
          <path d={d} stroke={color} strokeWidth={style.width} strokeDasharray={style.dash} strokeLinecap={sign === "dot" || sign === "solid" ? "round" : "butt"} strokeLinejoin="round" />
          {"ticks" in style && style.ticks && <path d={d} stroke={color} strokeWidth="12" strokeDasharray="1.8 6" />}
          {f.type === "arrow" && <path d={arrowHead(pts, sign === "bold" ? 22 : 14)} fill={color} />}
        </g>
      );
      const mid = Math.floor((pts.length - 1) / 2);
      const next = pts[mid + 1] ?? pts[mid];
      labelAt = pts.length % 2 ? [pts[mid][0], pts[mid][1] - 8] : [(pts[mid][0] + next[0]) / 2, (pts[mid][1] + next[1]) / 2 - 8];
    } else if (f.type === "area") {
      const fill = sign === "fill" ? color : `url(#${uid}-${f.legendId})`;
      body = <path d={curve(pts, true)} fill={fill} fillOpacity={sign === "fill" ? 0.48 : 1} stroke={selected ? "#1f4f5c" : color} strokeWidth={selected ? 2.5 : 1.3} strokeDasharray={selected ? "6 4" : undefined} />;
      labelAt = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length + 4];
    } else {
      labelAt = [pts[0][0], pts[0][1] + 5];
      const w = Math.max(30, f.label.length * 7.6 + 12);
      body = <rect x={pts[0][0] - w / 2} y={pts[0][1] - 12} width={w} height="24" fill="transparent" stroke={selected ? "#1f4f5c" : "none"} strokeDasharray="3 3" />;
    }

    return (
      <g key={f.id} data-fid={f.id}>
        {body}
        {f.label && (
          <text x={labelAt[0]} y={labelAt[1]} textAnchor={anchor} fontSize={f.type === "text" ? 14 : 12.5} fontWeight={f.type === "text" ? 600 : 500} fill="#161616" {...textStyle}>
            {f.label}
          </text>
        )}
        {selected && props.draggable && f.type !== "point" && f.type !== "text" &&
          pts.map((p, i) => (
            <g key={i} data-fid={f.id} data-vertex={i}>
              <circle cx={p[0]} cy={p[1]} r="12" fill="transparent" />
              <circle cx={p[0]} cy={p[1]} r="4.5" fill="#fff" stroke="#1f4f5c" strokeWidth="2" />
            </g>
          ))}
      </g>
    );
  };

  const draftPts = draft?.points.map(S) ?? [];
  let measure = 0;
  if (draft?.kind === "measure") {
    for (let i = 1; i < draft.points.length; i++) {
      const a = projection.invert?.(draft.points[i - 1]);
      const b = projection.invert?.(draft.points[i]);
      if (a && b) measure += geoDistance(a as [number, number], b as [number, number]) * 6371;
    }
  }
  const draftColor = draft?.item?.color ?? "#1c1c1c";

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-none select-none overflow-hidden bg-[#eceeeb]"
      style={{ cursor: props.cursor }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => setGeo(null)}
    >
      {view && (
        <svg width={size.w} height={size.h} role="img" aria-label="Рабочая карта" className="block">
          <defs>
            {legend
              .filter((l) => l.kind === "area" && l.sign !== "fill")
              .map((l) => (
                <AreaPattern key={l.id} id={`${uid}-${l.id}`} sign={l.sign} color={l.color} />
              ))}
          </defs>
          <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
            <BaseMap data={data} theme={theme} layers={layers} relief={props.relief} />
          </g>

          <g pointerEvents="none" fill="#55605f" fontSize="10.5">
            {layers.grid &&
              data.gratLabels.filter((g) => g.y > 16).map((g) => {
                const p = S([g.x, g.y]);
                return (
                  <text key={g.text} x={p[0]} y={p[1]} {...textStyle} strokeWidth={2.5}>
                    {g.text}
                  </text>
                );
              })}
            {layers.grid &&
              (theme === "climate" || theme === "zones") &&
              data.special.map((s) => {
                const p = S([s.x, s.y]);
                return (
                  <text key={s.name} x={p[0]} y={p[1]} fill="#8c3b2a" {...textStyle} strokeWidth={2.5}>
                    {s.name}
                  </text>
                );
              })}
            {names.map((c) => (
              <text key={c.name} x={c.x} y={c.y} textAnchor="middle" fill={c.home ? "#333" : "#5f5b53"} fontSize={c.home ? 14 : 11} letterSpacing="0.3" {...textStyle} strokeWidth={2.5}>
                {c.name}
              </text>
            ))}
          </g>

          {sorted.map(renderFeature)}

          {draft && draftPts.length > 0 && (
            <g pointerEvents="none">
              {draft.kind === "area" && draftPts.length > 2 && <path d={curve(draftPts, true)} fill={draftColor} fillOpacity="0.18" />}
              <path
                d={draft.kind === "measure" ? `M${draftPts.map((p) => p.join(",")).join("L")}` : curve(draftPts, draft.kind === "area" && draftPts.length > 2)}
                fill="none"
                stroke={draft.kind === "measure" ? "#161616" : draftColor}
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
              {draft.kind === "arrow" && draftPts.length > 1 && <path d={arrowHead(draftPts, 14)} fill={draftColor} />}
              {draftPts.map((p, i) => (
                <circle key={i} cx={p[0]} cy={p[1]} r="4.5" fill="#fff" stroke="#161616" strokeWidth="1.5" />
              ))}
              {draft.kind === "measure" && draftPts.length > 1 && (
                <text x={draftPts[draftPts.length - 1][0] + 10} y={draftPts[draftPts.length - 1][1] - 8} fontSize="13" fontWeight="600" fill="#161616" {...textStyle}>
                  ≈ {Math.round(measure).toLocaleString("ru-RU")} км
                </text>
              )}
            </g>
          )}
        </svg>
      )}

      <div className="pointer-events-none absolute bottom-2 right-2 flex flex-col items-end gap-1.5 text-[11px] tabular-nums text-[#2b2f2e]">
        {geo && (
          <span className="border border-[#d5d7d2] bg-white px-2 py-1">
            {Math.abs(geo[1]).toFixed(1)}° {geo[1] >= 0 ? "с.ш." : "ю.ш."}, {Math.abs(geo[0]).toFixed(1)}° {geo[0] >= 0 ? "в.д." : "з.д."}
          </span>
        )}
        {scaleBar && (
          <span className="border border-[#d5d7d2] bg-white px-2 pb-1.5 pt-0.5 text-center">
            {scaleBar.label}
            <span className="mt-0.5 block h-1.5 border-x border-b border-[#2b2f2e]" style={{ width: scaleBar.px }} />
          </span>
        )}
      </div>
    </div>
  );
});
