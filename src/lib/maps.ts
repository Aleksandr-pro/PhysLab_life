import "server-only";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { MapData } from "@/components/map/BaseMap";
import type { MapRegion } from "./map-types";

const DIR = path.join(process.cwd(), "public", "maps");

/** Рельеф (растр .jpg) создаётся скриптом scripts/build-maps.mjs; без него карта рисуется без отмывки рельефа */
export const reliefReady = (region: MapRegion) => existsSync(path.join(DIR, `${region}.jpg`));

const cache = new Map<MapRegion, Promise<MapData>>();

/** Геоданные карты из public/maps/<region>.json (кэшируются в памяти процесса) */
export function loadMapData(region: MapRegion) {
  let hit = cache.get(region);
  if (!hit) {
    hit = readFile(path.join(DIR, `${region}.json`), "utf8").then((t) => JSON.parse(t) as MapData);
    cache.set(region, hit);
  }
  return hit;
}

/** Названия карт, для которых рельеф ещё не загружен (для предупреждения учителю) */
export const missingReliefNames = () =>
  (["kz", "world"] as const).filter((r) => !reliefReady(r)).map((r) => (r === "kz" ? "Казахстан" : "мир"));
