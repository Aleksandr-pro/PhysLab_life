"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, CircleHelp, Eraser, Hand, Layers as LayersIcon, Maximize, Redo2, Ruler, Trash2, Type, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import { saveWork } from "@/app/actions/student";
import { THEMES, WORK_TYPES, type WorkStatus } from "@/lib/constants";
import { KIND_LABEL, type Feature, type LegendItem, type MapRegion, type MapTheme, type Point, type SubmissionData } from "@/lib/map-types";
import { Dialog } from "../Dialog";
import { Mark } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import { Status } from "../ui";
import type { Layers, MapData } from "./BaseMap";
import { HelpDialog } from "./HelpDialog";
import { LegendPanel } from "./LegendPanel";
import { makeProjection, MapCanvas, type CanvasHandle } from "./MapCanvas";
import { Swatch } from "./symbols";

export type WorkInfo = {
  id: number;
  title: string;
  workType: keyof typeof WORK_TYPES;
  mapRegion: MapRegion;
  mapTheme: MapTheme;
  /** Есть ли файл рельефа для карты этой работы */
  relief: boolean;
  showLabels: boolean;
  instructions: string;
  tasks: string[];
  due: string;
};

type Props = {
  work: WorkInfo;
  initial: SubmissionData;
  editable: boolean;
  status?: WorkStatus;
  grade?: number | null;
  comment?: string;
  backHref: string;
  subtitle: string;
  reviewPanel?: ReactNode;
  headerExtra?: ReactNode;
};

type Tool = { type: "select" | "text" | "measure" | "erase" } | { type: "draw"; legendId: string };
type Tab = "task" | "legend" | "conclusion" | "review";
type Snapshot = Pick<SubmissionData, "legend" | "features">;

const uid = () => Math.random().toString(36).slice(2, 10);

function ToolButton({
  label,
  icon,
  onClick,
  active,
  disabled,
  className = "",
}: {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-9 shrink-0 place-items-center rounded-[3px] disabled:opacity-30 md:size-10 ${active ? "bg-accent text-on-accent" : "hover:bg-sunken"} ${className}`}
    >
      {icon}
    </button>
  );
}

export function Workspace(props: Props) {
  const { work, editable } = props;
  const [data, setData] = useState<SubmissionData>(props.initial);
  const [map, setMap] = useState<MapData | null>(null);
  const [mapError, setMapError] = useState(false);
  const [tool, setTool] = useState<Tool>({ type: "select" });
  const [draft, setDraft] = useState<Point[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(props.reviewPanel ? "review" : "task");
  const [sheet, setSheet] = useState(false);
  const [layers, setLayers] = useState<Layers>({ grid: work.mapTheme === "climate" || work.mapRegion === "kz", rivers: true, borders: true });
  const [layersOpen, setLayersOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [save, setSave] = useState<"saved" | "pending" | "error">("saved");
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const canvas = useRef<CanvasHandle>(null);
  const dragOrigin = useRef<Point[]>([]);
  const labelTouched = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/maps/${work.mapRegion}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<MapData>) : Promise.reject()))
      .then((d) => alive && setMap(d))
      .catch(() => alive && setMapError(true));
    return () => {
      alive = false;
    };
  }, [work.mapRegion]);

  /* ——— Автосохранение черновика ——— */
  const latest = useRef(data);
  const saved = useRef(data);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const locked = useRef(!editable);
  useEffect(() => {
    latest.current = data;
    locked.current = !editable;
  }, [data, editable]);

  const flush = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const snapshot = latest.current;
      if (locked.current || snapshot === saved.current) return;
      try {
        const res = await saveWork(work.id, snapshot, false);
        if (res.error) return setSave("error");
        saved.current = snapshot;
        setSave(latest.current === snapshot ? "saved" : "pending");
      } catch {
        setSave("error");
      }
    });
    return queue.current;
  }, [work.id]);

  useEffect(() => {
    if (!editable || data === saved.current) return;
    setSave("pending");
    const t = setTimeout(flush, 1200);
    return () => clearTimeout(t);
  }, [data, editable, flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!locked.current && latest.current !== saved.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      void flush();
    };
  }, [flush]);

  /* ——— История изменений ——— */
  const remember = () => {
    setPast((p) => [...p.slice(-49), { legend: data.legend, features: data.features }]);
    setFuture([]);
  };
  const change = (next: Partial<SubmissionData>) => {
    remember();
    setData((d) => ({ ...d, ...next }));
  };
  const undo = () => {
    if (draft.length) return setDraft((d) => d.slice(0, -1));
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setFuture((f) => [{ legend: data.legend, features: data.features }, ...f]);
    setData((d) => ({ ...d, ...prev }));
    setSelectedId(null);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast((p) => [...p, { legend: data.legend, features: data.features }]);
    setData((d) => ({ ...d, ...next }));
  };

  const activeItem: LegendItem | undefined = tool.type === "draw" ? data.legend.find((l) => l.id === tool.legendId) : undefined;
  const selected = data.features.find((f) => f.id === selectedId);
  const multi = !!activeItem && activeItem.kind !== "point";
  const minPoints = activeItem?.kind === "area" ? 3 : 2;

  const finishDraft = (points = draft) => {
    if (activeItem && activeItem.kind !== "point" && points.length >= (activeItem.kind === "area" ? 3 : 2)) {
      const f: Feature = { id: uid(), type: activeItem.kind, legendId: activeItem.id, points, label: "" };
      change({ features: [...data.features, f] });
      setSelectedId(f.id);
    }
    setDraft([]);
  };

  /** Пустые текстовые подписи не сохраняются */
  const dropEmptyText = (features: Feature[]) => features.filter((f) => f.type !== "text" || f.label.trim());
  const deselect = () => {
    setSelectedId(null);
    setData((d) => (d.features.some((f) => f.type === "text" && !f.label.trim()) ? { ...d, features: dropEmptyText(d.features) } : d));
  };

  const pickTool = (next: Tool) => {
    if (draft.length && tool.type === "draw") finishDraft();
    else setDraft([]);
    deselect();
    setTool(next);
  };

  const remove = (id: string) => {
    change({ features: data.features.filter((f) => f.id !== id) });
    if (selectedId === id) setSelectedId(null);
  };

  const tap = (p: Point, fid: string | null, k: number) => {
    setLayersOpen(false);
    const near = (a: Point) => Math.hypot(a[0] - p[0], a[1] - p[1]) * k < 14;
    if (tool.type === "measure") return setDraft((d) => [...d, p]);
    if (!editable) return setSelectedId(fid);
    if (tool.type === "erase") {
      if (fid) remove(fid);
      return;
    }
    if (tool.type === "select") {
      if (fid) setSelectedId(fid);
      else deselect();
      return;
    }
    if (tool.type === "text") {
      if (fid) return setSelectedId(fid);
      const f: Feature = { id: uid(), type: "text", legendId: null, points: [p], label: "" };
      change({ features: [...dropEmptyText(data.features), f] });
      setSelectedId(f.id);
      return;
    }
    if (!activeItem) return;
    if (activeItem.kind === "point") {
      const f: Feature = { id: uid(), type: "point", legendId: activeItem.id, points: [p], label: "" };
      change({ features: [...data.features, f] });
      setSelectedId(f.id);
      return;
    }
    setSelectedId(null);
    if (draft.length) {
      if (activeItem.kind === "area" && draft.length >= 3 && near(draft[0])) return finishDraft();
      if (near(draft[draft.length - 1])) {
        if (draft.length >= minPoints) finishDraft();
        return;
      }
    }
    setDraft((d) => [...d, p]);
  };

  const dragStart = (id: string) => {
    remember();
    dragOrigin.current = data.features.find((f) => f.id === id)?.points ?? [];
  };
  const drag = (id: string, vertex: number | null, dx: number, dy: number) => {
    setData((d) => ({
      ...d,
      features: d.features.map((f) =>
        f.id === id ? { ...f, points: dragOrigin.current.map((p, i): Point => (vertex === null || vertex === i ? [p[0] + dx, p[1] + dy] : p)) } : f,
      ),
    }));
  };

  const setLabel = (label: string) => {
    if (!selected) return;
    if (labelTouched.current !== selected.id) {
      remember();
      labelTouched.current = selected.id;
    }
    setData((d) => ({ ...d, features: d.features.map((f) => (f.id === selected.id ? { ...f, label } : f)) }));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, dialog")) return;
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ" && editable) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === "Escape") {
        setDraft([]);
        deselect();
      } else if (e.key === "Enter" && draft.length && multi) finishDraft();
      else if ((e.key === "Delete" || e.key === "Backspace") && selectedId && editable) remove(selectedId);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ——— Проверка перед отправкой ——— */
  const problems: string[] = [];
  if (checking) {
    const unused = data.legend.filter((l) => !data.features.some((f) => f.legendId === l.id));
    const unnamed = data.legend.filter((l) => !l.name.trim()).length;
    const unlabeled = data.features.filter((f) => f.type === "point" && !f.label.trim()).length;
    const left = work.tasks.length - data.done.filter((i) => i < work.tasks.length).length;
    if (!data.legend.length) problems.push("Легенда не заполнена");
    if (unused.length) problems.push(`Есть знаки в легенде, которых нет на карте: ${unused.map((l) => l.name || "без названия").join(", ")}`);
    if (unnamed) problems.push(`Знаков без названия: ${unnamed}`);
    if (unlabeled) problems.push(`Значков без подписи: ${unlabeled}`);
    if (left > 0) problems.push(`Не отмечено выполненными пунктов задания: ${left}`);
    if (!data.conclusion.trim()) problems.push("Не написан вывод");
  }

  const submit = async () => {
    setSending(true);
    setSendError("");
    await queue.current;
    const snapshot = { ...data, features: dropEmptyText(data.features) };
    try {
      const res = await saveWork(work.id, snapshot, true);
      if (res.error) setSendError(res.error);
      else {
        saved.current = latest.current;
        locked.current = true;
        setSave("saved");
        setChecking(false);
        setDraft([]);
        setSelectedId(null);
        setTool({ type: "select" });
      }
    } catch {
      setSendError("Нет связи с сервером. Работа не отправлена.");
    }
    setSending(false);
  };

  const tabs: { id: Tab; label: string }[] = [
    ...(props.reviewPanel ? [{ id: "review" as const, label: "Оценка" }] : []),
    { id: "task", label: "Задание" },
    { id: "legend", label: "Легенда" },
    { id: "conclusion", label: "Вывод" },
  ];

  const divider = <span className="mx-1 w-px shrink-0 self-stretch bg-line md:mx-0 md:my-1 md:h-px md:w-full" />;

  let hint = "";
  if (tool.type === "draw" && activeItem) {
    hint = activeItem.kind === "point" ? "Нажмите на карту, чтобы поставить значок" : draft.length ? `Точек: ${draft.length}. Добавьте ещё или нажмите «Готово»` : "Отмечайте точки на карте";
  } else if (tool.type === "text") hint = "Нажмите на карту, где нужна подпись";
  else if (tool.type === "measure") hint = "Отметьте две или больше точек";
  else if (tool.type === "erase") hint = "Нажмите на объект, чтобы удалить";

  const projection = map && selected ? makeProjection(map) : null;
  const selectedAt = selected && selected.type === "point" ? projection?.invert?.(selected.points[0]) : null;
  const selectedName = selected ? (selected.legendId ? data.legend.find((l) => l.id === selected.legendId)?.name : "Подпись") : "";

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-2 md:gap-3 md:px-3">
        <Link href={props.backHref} onClick={() => void flush()} className="btn btn-icon" aria-label="Назад">
          <ArrowLeft size={18} />
        </Link>
        <span className="hidden md:block">
          <Mark size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold md:text-[15px]">{work.title}</h1>
          <p className="truncate text-xs text-muted">{props.subtitle}</p>
        </div>
        {editable && (
          <span className={`hidden text-xs sm:block ${save === "error" ? "text-danger" : "text-muted"}`}>
            {save === "saved" ? "Черновик сохранён" : save === "pending" ? "Сохранение…" : "Не удалось сохранить"}
          </span>
        )}
        {!editable && props.status && <Status status={props.status} />}
        {props.headerExtra}
        <span className="hidden md:block">
          <ThemeToggle />
        </span>
        {editable && (
          <button type="button" className="btn btn-primary" onClick={() => { if (draft.length && multi) finishDraft(); setSendError(""); setChecking(true); }}>
            <span className="sm:hidden">Отправить</span>
            <span className="hidden sm:inline">Проверить и отправить</span>
          </button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Рабочая область — всегда светлая */}
        <div className="light-surface relative flex min-h-0 min-w-0 flex-1 flex-col-reverse bg-surface md:flex-row">
          <div role="toolbar" aria-label="Инструменты карты" className="flex shrink-0 gap-0.5 overflow-x-auto border-t border-line bg-surface p-1 md:flex-col md:overflow-y-auto md:border-r md:border-t-0">
            <ToolButton label="Выбор и перемещение" icon={<Hand size={19} />} onClick={() => pickTool({ type: "select" })} active={tool.type === "select"} />
            {editable && <ToolButton label="Подпись" icon={<Type size={19} />} onClick={() => pickTool({ type: "text" })} active={tool.type === "text"} />}
            <ToolButton label="Измерить расстояние" icon={<Ruler size={19} />} onClick={() => pickTool({ type: "measure" })} active={tool.type === "measure"} />
            {editable && <ToolButton label="Ластик" icon={<Eraser size={19} />} onClick={() => pickTool({ type: "erase" })} active={tool.type === "erase"} />}
            {editable && (
              <>
                {divider}
                <ToolButton label="Отменить" icon={<Undo2 size={19} />} onClick={undo} disabled={!past.length && !draft.length} />
                <ToolButton label="Вернуть" icon={<Redo2 size={19} />} onClick={redo} disabled={!future.length} />
              </>
            )}
            {divider}
            <ToolButton label="Приблизить" icon={<ZoomIn size={19} />} onClick={() => canvas.current?.zoom(1.5)} className="max-md:hidden" />
            <ToolButton label="Отдалить" icon={<ZoomOut size={19} />} onClick={() => canvas.current?.zoom(1 / 1.5)} className="max-md:hidden" />
            <ToolButton label="Вся карта" icon={<Maximize size={18} />} onClick={() => canvas.current?.fit()} />
            <ToolButton label="Слои карты" icon={<LayersIcon size={19} />} onClick={() => setLayersOpen((v) => !v)} active={layersOpen} />
            <ToolButton label="Как работать с картой" icon={<CircleHelp size={19} />} onClick={() => setHelp(true)} />
          </div>

          <div className="relative min-h-0 flex-1">
            {map ? (
              <MapCanvas
                ref={canvas}
                data={map}
                theme={work.mapTheme}
                relief={work.relief}
                layers={layers}
                showLabels={work.showLabels}
                legend={data.legend}
                features={data.features}
                draft={tool.type === "measure" ? { kind: "measure", points: draft } : activeItem && multi ? { kind: activeItem.kind, points: draft, item: activeItem } : null}
                selectedId={selectedId}
                draggable={editable && tool.type === "select"}
                cursor={tool.type === "select" ? "grab" : "crosshair"}
                onTap={tap}
                onDragStart={dragStart}
                onDrag={drag}
              />
            ) : (
              <div className="grid size-full place-items-center text-sm text-muted">{mapError ? "Не удалось загрузить карту. Обновите страницу." : "Загрузка карты…"}</div>
            )}

            {/* Подсказка активного инструмента */}
            <div className={`pointer-events-none absolute inset-x-2 top-2 flex flex-col items-start gap-2 ${sheet ? "max-md:hidden" : ""}`}>
              {hint && (
                <div className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-[3px] border border-line-strong bg-surface py-1.5 pl-2.5 pr-1.5 text-[13px]">
                  {activeItem && <Swatch item={activeItem} />}
                  <div className="min-w-0">
                    {activeItem && <p className="truncate font-medium leading-tight">{activeItem.name || KIND_LABEL[activeItem.kind]}</p>}
                    <p className="leading-tight text-muted">{hint}</p>
                  </div>
                  {draft.length >= minPoints && multi && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => finishDraft()}>
                      Готово
                    </button>
                  )}
                  <button type="button" className="p-1.5 text-muted" aria-label="Отмена" onClick={() => { setDraft([]); setTool({ type: "select" }); }}>
                    <X size={16} />
                  </button>
                </div>
              )}
              {selected && editable && tool.type !== "measure" && (
                <form
                  className="pointer-events-auto flex w-full max-w-md items-center gap-1.5 rounded-[3px] border border-line-strong bg-surface p-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    deselect();
                  }}
                >
                  <input
                    key={selected.id}
                    autoFocus={selected.type === "text"}
                    className="input !min-h-9"
                    maxLength={120}
                    value={selected.label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={selected.type === "text" ? "Текст подписи" : `Подпись: ${selectedName || "объект"}`}
                    aria-label="Подпись объекта"
                  />
                  <button type="button" className="btn btn-icon btn-danger" aria-label="Удалить объект" onClick={() => remove(selected.id)}>
                    <Trash2 size={16} />
                  </button>
                  <button className="btn">ОК</button>
                </form>
              )}
              {selectedAt && (
                <span className="border border-line bg-surface px-2 py-1 text-[11px] tabular-nums">
                  Координаты: {Math.abs(selectedAt[1]).toFixed(1)}° {selectedAt[1] >= 0 ? "с.ш." : "ю.ш."}, {Math.abs(selectedAt[0]).toFixed(1)}° {selectedAt[0] >= 0 ? "в.д." : "з.д."}
                </span>
              )}
            </div>

            {layersOpen && (
              <div className="absolute bottom-2 left-2 w-48 rounded-[3px] border border-line-strong bg-surface p-3 text-sm">
                <p className="mb-2 text-xs text-muted">{THEMES[work.mapTheme].name} карта</p>
                {THEMES[work.mapTheme].relief && !work.relief && (
                  <p className="mb-2 text-xs text-warn">Рельеф для этой карты не загружен, отмывки высот не будет</p>
                )}
                {([["grid", "Сетка координат"], ["rivers", "Реки"], ["borders", "Границы"]] as const).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 py-1">
                    <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={layers[key]} onChange={(e) => setLayers({ ...layers, [key]: e.target.checked })} />
                    {label}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Боковая панель, на телефоне — выдвижная */}
        <aside className={`min-h-0 flex-col border-line bg-surface md:flex md:w-[330px] md:shrink-0 md:border-l lg:w-[360px] ${sheet ? "flex h-[45dvh] shrink-0 border-t md:h-auto md:border-t-0" : "hidden"}`}>
          <div className="hidden shrink-0 border-b border-line md:flex">
            {tabs.map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`flex-1 border-b-2 py-3 text-sm ${tab === t.id ? "border-accent font-medium" : "border-transparent text-muted"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {tab === "review" && props.reviewPanel}

            {tab === "task" && (
              <div className="space-y-4 text-sm">
                {props.status === "graded" && !props.reviewPanel && (
                  <div className="rounded-[3px] border border-line-strong p-3">
                    <p className="text-muted">Оценка</p>
                    <p className="text-3xl font-semibold tabular-nums">
                      {props.grade}
                      <span className="text-base font-normal text-muted"> / 10</span>
                    </p>
                    {props.comment && <p className="mt-2 whitespace-pre-wrap">{props.comment}</p>}
                  </div>
                )}
                {props.status === "returned" && !props.reviewPanel && (
                  <div className="rounded-[3px] border border-danger p-3">
                    <p className="font-medium text-danger">Учитель вернул работу на доработку</p>
                    <p className="mt-1 whitespace-pre-wrap">{props.comment}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-muted">
                    {WORK_TYPES[work.workType]} · сдать до {work.due}
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap">{work.instructions || "Выполните работу по теме на карте."}</p>
                </div>
                {work.tasks.length > 0 && (
                  <ul className="border-t border-line">
                    {work.tasks.map((t, i) => (
                      <li key={i} className="border-b border-line">
                        <label className="flex gap-2.5 py-2.5">
                          <input
                            type="checkbox"
                            disabled={!editable}
                            checked={data.done.includes(i)}
                            onChange={(e) => setData((d) => ({ ...d, done: e.target.checked ? [...d.done, i] : d.done.filter((n) => n !== i) }))}
                            className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
                          />
                          <span>{t}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {tab === "legend" && (
              <LegendPanel
                theme={work.mapTheme}
                legend={data.legend}
                features={data.features}
                activeId={tool.type === "draw" ? tool.legendId : null}
                editable={editable}
                onActivate={(id) => {
                  pickTool({ type: "draw", legendId: id });
                  setSheet(false);
                }}
                onAdd={(item) => {
                  const id = uid();
                  change({ legend: [...data.legend, { ...item, id }] });
                  setDraft([]);
                  setSelectedId(null);
                  setTool({ type: "draw", legendId: id });
                  setSheet(false);
                }}
                onUpdate={(item) => change({ legend: data.legend.map((l) => (l.id === item.id ? item : l)) })}
                onRemove={(id) => {
                  change({ legend: data.legend.filter((l) => l.id !== id), features: data.features.filter((f) => f.legendId !== id) });
                  setDraft([]);
                  setSelectedId(null);
                  if (tool.type === "draw" && tool.legendId === id) setTool({ type: "select" });
                }}
              />
            )}

            {tab === "conclusion" && (
              <label className="flex h-full flex-col">
                <span className="label">{editable ? "Напишите, что вы увидели на карте и к какому выводу пришли" : "Вывод ученика"}</span>
                {editable ? (
                  <textarea
                    className="input min-h-40 flex-1 resize-none md:max-h-96"
                    maxLength={5000}
                    value={data.conclusion}
                    onChange={(e) => setData((d) => ({ ...d, conclusion: e.target.value }))}
                  />
                ) : (
                  <span className="whitespace-pre-wrap text-sm">{data.conclusion || "Вывод не написан."}</span>
                )}
              </label>
            )}
          </div>
        </aside>

        <nav className="grid shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSheet(!(sheet && tab === t.id));
                setTab(t.id);
              }}
              className={`border-t-2 py-3 text-sm ${sheet && tab === t.id ? "border-accent font-medium" : "border-transparent text-muted"}`}
            >
              {t.label}
              {t.id === "legend" && data.legend.length > 0 && ` · ${data.legend.length}`}
            </button>
          ))}
        </nav>
      </div>

      {help && <HelpDialog theme={work.mapTheme} onClose={() => setHelp(false)} />}
      {checking && (
        <Dialog title="Проверка перед отправкой" onClose={() => setChecking(false)}>
          <p className="text-sm text-muted">
            Объектов на карте: {data.features.length}. Знаков в легенде: {data.legend.length}.
          </p>
          {problems.length ? (
            <ul className="mt-3 space-y-2 text-sm">
              {problems.map((p) => (
                <li key={p} className="border-l-2 border-warn pl-3">
                  {p}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 border-l-2 border-ok pl-3 text-sm">Всё заполнено.</p>
          )}
          <p className="mt-4 text-sm">После отправки изменить работу будет нельзя.</p>
          {sendError && <p className="mt-2 text-sm text-danger">{sendError}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setChecking(false)}>
              Вернуться к работе
            </button>
            <button type="button" className="btn btn-primary" disabled={sending} onClick={submit}>
              {sending ? "Отправка…" : "Отправить учителю"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
