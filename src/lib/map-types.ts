export type Point = [number, number];
export type LegendKind = "point" | "line" | "arrow" | "area";
export type MapRegion = "world" | "kz";
export type MapTheme = "contour" | "physical" | "political" | "climate" | "zones" | "economic";

export type LegendItem = { id: string; kind: LegendKind; sign: string; color: string; name: string };
export type Feature = {
  id: string;
  type: LegendKind | "text";
  legendId: string | null;
  points: Point[];
  label: string;
};
export type SubmissionData = { legend: LegendItem[]; features: Feature[]; conclusion: string; done: number[] };

export const emptyData = (): SubmissionData => ({ legend: [], features: [], conclusion: "", done: [] });

export const COLORS = [
  "#1c1c1c", "#6b6b6b", "#b3261e", "#d9731a", "#b58a00", "#4d7c2a",
  "#1f7a6c", "#1b64a8", "#3a3f9e", "#7b3a8c", "#7a4a26", "#e6d9a0",
  "#a9cf8f", "#9fc3de", "#d9a58a", "#cfc3dc",
];

export const SIGNS: Record<LegendKind, { id: string; name: string }[]> = {
  point: [
    { id: "dot", name: "Точка" },
    { id: "city", name: "Город" },
    { id: "star", name: "Столица" },
    { id: "peak", name: "Вершина" },
    { id: "volcano", name: "Вулкан" },
    { id: "depression", name: "Впадина" },
    { id: "high", name: "Максимум (В)" },
    { id: "low", name: "Минимум (Н)" },
    { id: "square", name: "Квадрат" },
    { id: "square-open", name: "Квадрат пустой" },
    { id: "triangle", name: "Треугольник" },
    { id: "triangle-down", name: "Треугольник вниз" },
    { id: "diamond", name: "Ромб" },
    { id: "ring", name: "Кольцо" },
    { id: "half", name: "Половина" },
    { id: "cross", name: "Крест в круге" },
  ],
  line: [
    { id: "solid", name: "Сплошная" },
    { id: "bold", name: "Жирная" },
    { id: "dash", name: "Пунктир" },
    { id: "dot", name: "Точечная" },
    { id: "ridge", name: "Хребет" },
    { id: "border", name: "Штрихпунктир" },
  ],
  arrow: [
    { id: "solid", name: "Сплошная" },
    { id: "bold", name: "Широкая" },
    { id: "dash", name: "Пунктирная" },
  ],
  area: [
    { id: "fill", name: "Заливка" },
    { id: "hatch", name: "Штриховка" },
    { id: "cross", name: "Сетка" },
    { id: "dots", name: "Крап" },
  ],
};

export const KIND_LABEL: Record<LegendKind, string> = {
  point: "Значки",
  line: "Линии",
  arrow: "Стрелки",
  area: "Области",
};

type Preset = Omit<LegendItem, "id">;
const p = (kind: LegendKind, sign: string, color: string, name: string): Preset => ({ kind, sign, color, name });

export const PRESETS: Record<MapTheme, Preset[]> = {
  contour: [
    p("point", "dot", "#1c1c1c", "Объект"),
    p("point", "city", "#1c1c1c", "Город"),
    p("point", "star", "#b3261e", "Столица"),
    p("line", "solid", "#1b64a8", "Река"),
    p("line", "border", "#b3261e", "Граница"),
    p("arrow", "solid", "#1c1c1c", "Направление"),
    p("area", "fill", "#9fc3de", "Водный объект"),
    p("area", "hatch", "#7a4a26", "Территория"),
  ],
  physical: [
    p("point", "peak", "#1c1c1c", "Горная вершина"),
    p("point", "volcano", "#b3261e", "Вулкан"),
    p("point", "depression", "#1c1c1c", "Низшая точка"),
    p("line", "ridge", "#7a4a26", "Горный хребет"),
    p("line", "bold", "#1b64a8", "Река"),
    p("area", "hatch", "#4d7c2a", "Низменность"),
    p("area", "hatch", "#b58a00", "Равнина, плато"),
    p("area", "cross", "#7a4a26", "Горная система"),
    p("area", "fill", "#9fc3de", "Озеро, море"),
  ],
  political: [
    p("point", "star", "#b3261e", "Столица"),
    p("point", "city", "#1c1c1c", "Крупный город"),
    p("line", "border", "#b3261e", "Государственная граница"),
    p("line", "dash", "#1c1c1c", "Маршрут"),
    p("area", "fill", "#d9a58a", "Изучаемое государство"),
    p("area", "fill", "#a9cf8f", "Соседнее государство"),
    p("area", "hatch", "#3a3f9e", "Регион"),
  ],
  climate: [
    p("line", "solid", "#b3261e", "Изотерма июля"),
    p("line", "solid", "#1b64a8", "Изотерма января"),
    p("arrow", "solid", "#b3261e", "Тёплый ветер, течение"),
    p("arrow", "solid", "#1b64a8", "Холодный ветер, течение"),
    p("point", "high", "#b3261e", "Высокое давление"),
    p("point", "low", "#1b64a8", "Низкое давление"),
    p("area", "fill", "#d9a58a", "Тропический пояс"),
    p("area", "fill", "#a9cf8f", "Умеренный пояс"),
    p("area", "fill", "#9fc3de", "Арктический пояс"),
    p("area", "dots", "#1b64a8", "Зона осадков"),
  ],
  zones: [
    p("area", "fill", "#9fc3de", "Тундра"),
    p("area", "fill", "#1f7a6c", "Тайга"),
    p("area", "fill", "#4d7c2a", "Смешанные леса"),
    p("area", "fill", "#a9cf8f", "Лесостепь"),
    p("area", "fill", "#e6d9a0", "Степь"),
    p("area", "fill", "#d9a58a", "Полупустыня"),
    p("area", "fill", "#d9731a", "Пустыня"),
    p("area", "dots", "#4d7c2a", "Саванна"),
    p("area", "hatch", "#7b3a8c", "Высотная поясность"),
  ],
  economic: [
    p("point", "square", "#1c1c1c", "Уголь"),
    p("point", "triangle", "#1c1c1c", "Железная руда"),
    p("point", "half", "#1c1c1c", "Нефть"),
    p("point", "ring", "#1c1c1c", "Природный газ"),
    p("point", "square-open", "#d9731a", "Медная руда"),
    p("point", "cross", "#7b3a8c", "Уран"),
    p("point", "diamond", "#b58a00", "Золото"),
    p("point", "city", "#b3261e", "Промышленный центр"),
    p("arrow", "bold", "#4d7c2a", "Экспорт"),
    p("area", "hatch", "#b58a00", "Сельское хозяйство"),
  ],
};

/** Проверка и нормализация данных, пришедших от клиента */
export function sanitizeData(input: unknown): SubmissionData {
  const src = (input ?? {}) as Partial<SubmissionData>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const kinds: LegendKind[] = ["point", "line", "arrow", "area"];
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);

  const legend = (Array.isArray(src.legend) ? src.legend : [])
    .slice(0, 40)
    .filter((l) => l && kinds.includes(l.kind))
    .map((l) => ({
      id: str(l.id, 40),
      kind: l.kind,
      sign: str(l.sign, 30),
      color: /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : "#1c1c1c",
      name: str(l.name, 80),
    }));
  const ids = new Set(legend.map((l) => l.id));
  const features = (Array.isArray(src.features) ? src.features : [])
    .slice(0, 600)
    .filter((f) => f && (f.type === "text" || kinds.includes(f.type)) && Array.isArray(f.points) && f.points.length > 0)
    .map((f) => ({
      id: str(f.id, 40),
      type: f.type,
      legendId: f.legendId && ids.has(f.legendId) ? f.legendId : null,
      points: f.points.slice(0, 500).map((pt) => [num(pt?.[0]), num(pt?.[1])] as Point),
      label: str(f.label, 120),
    }));
  return {
    legend,
    features,
    conclusion: str(src.conclusion, 5000),
    done: (Array.isArray(src.done) ? src.done : []).filter((n) => Number.isInteger(n) && n >= 0 && n < 50),
  };
}
