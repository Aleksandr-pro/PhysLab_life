"use client";

import Link from "next/link";
import { useState, useActionState, startTransition } from "react";
import { saveAssignment } from "@/app/actions/teacher";
import { className, REGIONS, THEMES, WORK_TYPES } from "@/lib/constants";

export type AssignmentValues = {
  id?: number;
  classId?: number;
  title: string;
  workType: string;
  mapRegion: string;
  mapTheme: string;
  showLabels: boolean;
  instructions: string;
  tasks: string;
  assignedDate: string;
  dueDate: string;
};

export function AssignmentForm({
  classes,
  initial,
  cancelHref,
  reliefMissing = [],
}: {
  classes: { id: number; grade: number; letter: string }[];
  initial: AssignmentValues;
  cancelHref: string;
  /** Названия карт, для которых не загружен рельеф */
  reliefMissing?: string[];
}) {
  const [state, action, pending] = useActionState(saveAssignment, null);
  const [assigned, setAssigned] = useState(initial.assignedDate);
  const [due, setDue] = useState(initial.dueDate);

  return (
    <form
      // onSubmit вместо action: введённые данные не сбрасываются при ошибке проверки
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid gap-4 lg:grid-cols-[1fr_1fr]"
    >
      {initial.id && <input type="hidden" name="id" value={initial.id} />}

      <section className="panel space-y-4 p-4">
        <label className="block">
          <span className="label">Тема работы</span>
          <input name="title" className="input" required maxLength={160} defaultValue={initial.title} placeholder="Например: Рельеф Казахстана" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Класс</span>
            <select name="classId" className="input" defaultValue={initial.classId ?? classes[0]?.id}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {className(c)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Предмет</span>
            <select className="input" disabled>
              <option>География</option>
            </select>
            <span className="mt-1 block text-xs text-muted">Физика появится позже</span>
          </label>
        </div>
        <label className="block">
          <span className="label">Вид работы</span>
          <select name="workType" className="input" defaultValue={initial.workType}>
            {Object.entries(WORK_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Дата выдачи</span>
            <input
              type="date"
              name="assignedDate"
              className="input"
              required
              value={assigned}
              onChange={(e) => {
                setAssigned(e.target.value);
                if (due < e.target.value) setDue(e.target.value);
              }}
            />
          </label>
          <label>
            <span className="label">Сдать до</span>
            <input type="date" name="dueDate" className="input" required min={assigned} value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="label">Пояснение для учеников</span>
          <textarea name="instructions" className="input" rows={3} maxLength={3000} defaultValue={initial.instructions} />
        </label>
        <label className="block">
          <span className="label">Пункты задания — каждый с новой строки</span>
          <textarea name="tasks" className="input" rows={5} defaultValue={initial.tasks} placeholder={"Отметьте пик Хан-Тенгри\nПокажите реку Иртыш"} />
        </label>
      </section>

      <section className="panel space-y-4 self-start p-4">
        <fieldset>
          <legend className="label">Карта</legend>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(REGIONS).map(([k, v]) => (
              <label key={k} className="choice !p-1.5">
                <input type="radio" name="mapRegion" value={k} defaultChecked={initial.mapRegion === k} className="sr-only" />
                <span className="block font-medium">{v}</span>
                <span className="block text-xs leading-snug text-muted">{k === "kz" ? "Регионы и области Казахстана" : "Материки, океаны, государства"}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">Тип карты</legend>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(THEMES).map(([k, v]) => (
              <label key={k} className="choice">
                <input type="radio" name="mapTheme" value={k} defaultChecked={initial.mapTheme === k} className="sr-only" />
                <span className="block font-medium">{v.name}</span>
                <span className="block text-xs leading-snug text-muted">{v.hint}</span>
              </label>
            ))}
          </div>
          {reliefMissing.length > 0 && (
            <p className="mt-2 text-xs text-warn">Рельеф пока не загружен для: {reliefMissing.join(", ")}. На картах «Физическая» и «Природные зоны» не будет отмывки высот.</p>
          )}
        </fieldset>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
          <input type="checkbox" name="showLabels" defaultChecked={initial.showLabels} className="mt-0.5 size-4 accent-[var(--accent)]" />
          <span>
            Показывать названия стран на карте
            <span className="block text-xs text-muted">Не включайте, если ученики должны определить их сами.</span>
          </span>
        </label>
        {state?.error && <p className="text-sm text-danger">{state.error}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Link href={cancelHref} className="btn">
            Отмена
          </Link>
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Сохранение…" : initial.id ? "Сохранить" : "Назначить задание"}
          </button>
        </div>
      </section>
    </form>
  );
}
