"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { COLORS, KIND_LABEL, PRESETS, SIGNS, type Feature, type LegendItem, type LegendKind, type MapTheme } from "@/lib/map-types";
import { Dialog } from "../Dialog";
import { Swatch } from "./symbols";

const KINDS: LegendKind[] = ["point", "line", "arrow", "area"];
type Draft = Omit<LegendItem, "id">;

function SignEditor({ value, onChange }: { value: Draft; onChange: (v: Draft) => void }) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="label">Название в легенде</span>
        <input className="input" value={value.name} maxLength={80} placeholder="Например: горная вершина" onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </label>
      <div>
        <span className="label">Тип объекта</span>
        <div className="grid grid-cols-4 gap-1">
          {KINDS.map((k) => (
            <button key={k} type="button" className={`btn btn-sm !px-1 ${value.kind === k ? "btn-primary" : ""}`} onClick={() => onChange({ ...value, kind: k, sign: SIGNS[k][0].id })}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">Обозначение</span>
        <div className="flex flex-wrap gap-1.5">
          {SIGNS[value.kind].map((s) => (
            <button
              key={s.id}
              type="button"
              title={s.name}
              aria-label={s.name}
              aria-pressed={value.sign === s.id}
              onClick={() => onChange({ ...value, sign: s.id })}
              className={`rounded-[3px] border p-1 ${value.sign === s.id ? "border-accent bg-accent-soft" : "border-transparent"}`}
            >
              <Swatch item={{ kind: value.kind, sign: s.id, color: value.color }} />
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">Цвет</span>
        <div className="flex flex-wrap gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Цвет ${c}`}
              aria-pressed={value.color === c}
              onClick={() => onChange({ ...value, color: c })}
              className={`size-7 rounded-[2px] border border-black/25 ${value.color === c ? "outline-2 outline-offset-1 outline-accent" : ""}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function LegendPanel({
  theme,
  legend,
  features,
  activeId,
  editable,
  onActivate,
  onAdd,
  onUpdate,
  onRemove,
}: {
  theme: MapTheme;
  legend: LegendItem[];
  features: Feature[];
  activeId: string | null;
  editable: boolean;
  onActivate: (id: string) => void;
  onAdd: (item: Draft) => void;
  onUpdate: (item: LegendItem) => void;
  onRemove: (id: string) => void;
}) {
  const [dialog, setDialog] = useState<"add" | "custom" | LegendItem | null>(null);
  const [draft, setDraft] = useState<Draft>({ kind: "point", sign: "dot", color: "#1c1c1c", name: "" });
  const count = (id: string) => features.filter((f) => f.legendId === id).length;
  const editing = typeof dialog === "object" ? dialog : null;

  const add = (item: Draft) => {
    onAdd(item);
    setDialog(null);
  };

  return (
    <div>
      {editable && (
        <p className="mb-3 text-[13px] leading-snug text-muted">
          {legend.length ? "Выберите знак и наносите его на карту." : "Легенда пока пустая. Добавьте условный знак, затем нанесите его на карту."}
        </p>
      )}
      {!editable && !legend.length && <p className="text-sm text-muted">Легенда не заполнена.</p>}

      <ul className="space-y-1">
        {legend.map((l) => (
          <li key={l.id} className={`flex items-center gap-1 rounded-[3px] border ${activeId === l.id ? "border-accent bg-accent-soft" : "border-line"}`}>
            <button type="button" disabled={!editable} onClick={() => onActivate(l.id)} aria-pressed={activeId === l.id} className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-2 text-left disabled:cursor-default">
              <Swatch item={l} />
              <span className="min-w-0 flex-1 break-words text-sm leading-tight">{l.name || <span className="text-muted">Без названия</span>}</span>
              <span className="text-xs tabular-nums text-muted" title="Объектов на карте">
                {count(l.id)}
              </span>
            </button>
            {editable && (
              <>
                <button
                  type="button"
                  className="p-1.5 text-muted hover:text-ink"
                  aria-label="Изменить знак"
                  onClick={() => {
                    setDraft(l);
                    setDialog(l);
                  }}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="mr-1 p-1.5 text-muted hover:text-danger"
                  aria-label="Удалить знак"
                  onClick={() => {
                    const n = count(l.id);
                    if (!n || window.confirm(`Удалить знак и объекты на карте (${n})?`)) onRemove(l.id);
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      {editable && (
        <button type="button" className="btn mt-3 w-full" onClick={() => setDialog("add")}>
          <Plus size={16} /> Добавить знак
        </button>
      )}

      {dialog === "add" && (
        <Dialog title="Добавить в легенду" onClose={() => setDialog(null)} wide>
          {KINDS.map((k) => {
            const list = PRESETS[theme].filter((p) => p.kind === k);
            if (!list.length) return null;
            return (
              <div key={k} className="mb-4">
                <span className="label">{KIND_LABEL[k]}</span>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {list.map((p) => (
                    <button key={p.name} type="button" className="btn !justify-start !whitespace-normal py-1.5 text-left" onClick={() => add(p)}>
                      <Swatch item={p} />
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          <button
            type="button"
            className="btn w-full"
            onClick={() => {
              setDraft({ kind: "point", sign: "dot", color: "#1c1c1c", name: "" });
              setDialog("custom");
            }}
          >
            Создать свой знак
          </button>
        </Dialog>
      )}

      {(dialog === "custom" || editing) && (
        <Dialog title={editing ? "Изменить знак" : "Свой знак"} onClose={() => setDialog(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editing) {
                onUpdate({ ...draft, id: editing.id });
                setDialog(null);
              } else add(draft);
            }}
          >
            {/* Тип уже нанесённых объектов менять нельзя */}
            <SignEditor value={draft} onChange={(v) => setDraft(editing && count(editing.id) && v.kind !== editing.kind ? draft : v)} />
            <button className="btn btn-primary mt-4 w-full">{editing ? "Сохранить" : "Добавить"}</button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
