import { loadMapData } from "@/lib/maps";
import type { MapRegion } from "@/lib/map-types";
import { BaseMap } from "./BaseMap";

/** Миниатюра карты из реальных контурных данных (серверный компонент) */
export async function MapPreview({ region, className }: { region: MapRegion; className?: string }) {
  const data = await loadMapData(region);
  const name = region === "kz" ? "Карта Казахстана" : "Карта мира";
  return (
    <svg viewBox={`0 0 ${data.width} ${data.height}`} role="img" aria-label={name} className={className} preserveAspectRatio="xMidYMid meet">
      <BaseMap data={data} theme="contour" relief={false} layers={{ grid: false, rivers: false, borders: true }} />
    </svg>
  );
}
