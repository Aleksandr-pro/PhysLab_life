import { memo } from "react";
import type { MapRegion, MapTheme } from "@/lib/map-types";

export type MapData = {
  region: MapRegion;
  width: number;
  height: number;
  projection: { scale: number; translate: [number, number]; rotate: [number, number, number]; parallels: [number, number] | null };
  sphere: string;
  countries: { d: string; name: string; label: [number, number] | null; rank: number; color: number }[];
  lakes: string;
  rivers: { d: string; rank: number }[];
  graticule: string;
  gratLabels: { x: number; y: number; text: string }[];
  special: { name: string; d: string; x: number; y: number }[];
};

export type Layers = { grid: boolean; rivers: boolean; borders: boolean };

const POLITICAL = ["#ecd9b8", "#d5e1c4", "#e8cfc6", "#d3dbe6", "#efe6bd", "#ded2e3", "#cfe0da"];
const WATER = "#d8e8ee";
const stroke = { fill: "none", vectorEffect: "non-scaling-stroke" as const, strokeLinejoin: "round" as const };

export const BaseMap = memo(function BaseMap({ data, theme, layers, relief: reliefFile }: { data: MapData; theme: MapTheme; layers: Layers; relief: boolean }) {
  const kz = data.region === "kz";
  const relief = theme === "physical" || theme === "zones";
  const land = theme === "climate" ? "#f6f4ec" : "#fbfaf6";
  const waterLine = "#6c9dba";
  const home = data.countries.filter((c) => c.color === -1);

  return (
    <g>
      {kz ? <rect width={data.width} height={data.height} fill={WATER} /> : <path d={data.sphere} fill={WATER} />}

      {relief && reliefFile && <image href={`/maps/${data.region}.jpg`} width={data.width} height={data.height} preserveAspectRatio="none" />}
      {theme === "zones" && <path d={data.countries.map((c) => c.d).join("")} fill="#fff" fillOpacity="0.62" />}

      {!relief &&
        data.countries.map((c, i) => (
          <path key={i} d={c.d} fill={theme === "political" ? (c.color === -1 ? "#fbf0cf" : POLITICAL[c.color]) : kz && c.color !== -1 ? "#efeeea" : land} />
        ))}

      {layers.rivers &&
        data.rivers.map((r, i) => <path key={i} d={r.d} {...stroke} stroke={waterLine} strokeWidth={r.rank <= 4 ? 1.3 : 0.8} opacity={theme === "political" ? 0.6 : 1} />)}
      <path d={data.lakes} fill={relief ? "#d9eaf1" : WATER} stroke={waterLine} strokeWidth="0.7" vectorEffect="non-scaling-stroke" />

      {/* Береговая линия и государственные границы */}
      {data.countries.map((c, i) => (
        <path
          key={i}
          d={c.d}
          {...stroke}
          stroke={layers.borders ? (theme === "political" ? "#6f6a60" : "#8d8a80") : "none"}
          strokeWidth={theme === "political" ? 0.9 : 0.6}
          strokeOpacity={theme === "physical" ? 0.6 : 1}
        />
      ))}
      {home.map((c, i) => (
        <path key={i} d={c.d} {...stroke} stroke="#3d3a34" strokeWidth="1.8" />
      ))}

      {layers.grid && (
        <g>
          <path d={data.graticule} {...stroke} stroke="#4d5b63" strokeOpacity={theme === "climate" ? 0.42 : 0.22} strokeWidth="0.7" />
          {data.special.map((s) => (
            <path key={s.name} d={s.d} {...stroke} stroke="#8c3b2a" strokeOpacity={s.name === "Экватор" ? 0.8 : 0.5} strokeWidth="1" strokeDasharray={s.name === "Экватор" ? undefined : "6 4"} />
          ))}
        </g>
      )}
      {!kz && <path d={data.sphere} {...stroke} stroke="#7d8b92" strokeWidth="1" />}
    </g>
  );
});
