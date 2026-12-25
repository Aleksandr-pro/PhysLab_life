import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { MapData } from "@/components/map/BaseMap";
import type { MapRegion } from "./map-types";
// Контурные данные вшиты в сборку Worker (в Worker нет файловой системы); тот же файл отдаётся браузеру как статика
import kzJson from "../../public/maps/kz.json";
import worldJson from "../../public/maps/world.json";

const DATA: Record<MapRegion, MapData> = {
  kz: kzJson as unknown as MapData,
  world: worldJson as unknown as MapData,
};

/** Геоданные карты (контур, границы) */
export async function loadMapData(region: MapRegion): Promise<MapData> {
  return DATA[region];
}

/**
 * Рельеф (растр public/maps/<region>.jpg) создаётся скриптом scripts/build-maps.mjs.
 * Проверяется через биндинг ASSETS: есть ли файл среди статики. Без него карта рисуется без отмывки рельефа.
 */
export async function reliefReady(region: MapRegion): Promise<boolean> {
  try {
    const { env } = getCloudflareContext();
    if (!env.ASSETS) return false;
    const res = await env.ASSETS.fetch(new Request(`https://assets.invalid/maps/${region}.jpg`, { method: "HEAD" }));
    return res.ok;
  } catch {
    return false;
  }
}

/** Названия карт, для которых рельеф ещё не загружен (для предупреждения учителю) */
export async function missingReliefNames(): Promise<string[]> {
  const checks = await Promise.all((["kz", "world"] as const).map(async (r) => [r, await reliefReady(r)] as const));
  return checks.filter(([, ok]) => !ok).map(([r]) => (r === "kz" ? "Казахстан" : "мир"));
}
