"use client";

import { startTransition, useActionState, useState } from "react";
import { createClass, setClassTeachers } from "@/app/actions/admin";
import { GRADES, LETTERS } from "@/lib/constants";

export function NewClass() {
  const [state, action, pending] = useActionState(createClass, null);
  return (
    <form action={action} className="mb-4 flex flex-wrap items-end gap-2">
      <label>
        <span className="label">Параллель</span>
        <select name="grade" className="input !w-28">
          {GRADES.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Буква</span>
        <select name="letter" className="input !w-24">
          {LETTERS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <button className="btn btn-primary !min-h-10" disabled={pending}>
        Создать класс
      </button>
      {state?.error && <p className="w-full text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="w-full text-sm text-ok">{state.ok}</p>}
    </form>
  );
}

export function TeacherPicker({ classId, teachers, selected }: { classId: number; teachers: { id: number; fullName: string }[]; selected: number[] }) {
  const [state, action, pending] = useActionState(setClassTeachers, null);
  const [ids, setIds] = useState(selected);
  const dirty = [...ids].sort().join() !== [...selected].sort().join();

  if (!teachers.length) return <p className="text-sm text-muted">Сначала добавьте учителей.</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="classId" value={classId} />
      <p className="label">Учителя</p>
      <div className="max-h-40 overflow-y-auto">
        {teachers.map((t) => (
          <label key={t.id} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
            <input
              type="checkbox"
              name="teacher"
              value={t.id}
              checked={ids.includes(t.id)}
              onChange={(e) => setIds(e.target.checked ? [...ids, t.id] : ids.filter((x) => x !== t.id))}
              className="size-4 accent-[var(--accent)]"
            />
            {t.fullName}
          </label>
        ))}
      </div>
      {dirty && (
        <button className="btn btn-sm btn-primary mt-2" disabled={pending}>
          Сохранить
        </button>
      )}
      {state?.ok && !dirty && <p className="mt-1 text-xs text-ok">{state.ok}</p>}
    </form>
  );
}
