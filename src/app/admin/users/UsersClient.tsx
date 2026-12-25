"use client";

import { startTransition, useActionState, useState } from "react";
import { KeyRound, Plus, Search } from "lucide-react";
import { createUsers, deleteUser, moveStudent, resetPassword, type CreateState } from "@/app/actions/admin";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Dialog } from "@/components/Dialog";
import { Empty } from "@/components/ui";

type Role = "student" | "teacher" | "admin";
type ClassOption = { id: number; name: string };
const TITLE = { student: "учеников", teacher: "учителей", admin: "администратора" };

/** Текст для WhatsApp: обычный текст, без разметки; получателя выбираете в самом WhatsApp */
function whatsappText(created: { fullName: string; login: string; password: string }[]) {
  const rows = created.map((c, i) => `${i + 1}. ${c.fullName}\nЛогин: ${c.login}\nПароль: ${c.password}`);
  return ["Вход в GeoPhys (платформа по географии)", "", ...rows].join("\n");
}

function AddForm({ role, classes, classId, onClose }: { role: Role; classes: ClassOption[]; classId?: number; onClose: () => void }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createUsers, null);
  const [names, setNames] = useState("");
  const single = names.trim().split("\n").filter(Boolean).length <= 1;

  if (state?.created) {
    const text = state.created.map((c) => `${c.fullName}\t${c.login}\t${c.password}`).join("\n");
    return (
      <Dialog title="Аккаунты созданы" onClose={onClose} wide>
        <p className="mb-3 text-sm">Сохраните пароли сейчас — позже их посмотреть нельзя, только сбросить.</p>
        <div className="overflow-x-auto border border-line">
          <table className="data-table">
            <thead>
              <tr>
                <th>ФИО</th>
                <th>Логин</th>
                <th>Пароль</th>
              </tr>
            </thead>
            <tbody>
              {state.created.map((c) => (
                <tr key={c.login}>
                  <td>{c.fullName}</td>
                  <td className="font-mono">{c.login}</td>
                  <td className="font-mono">{c.password}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <a className="btn" download="geophys-logins.tsv" href={`data:text/tab-separated-values;charset=utf-8,${encodeURIComponent("\ufeff" + text)}`}>
            Скачать список
          </a>
          <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(whatsappText(state.created))}`}>
            Отправить в WhatsApp
          </a>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Готово
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Добавить ${TITLE[role]}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
        className="space-y-4"
      >
        <input type="hidden" name="role" value={role} />
        <label className="block">
          <span className="label">Фамилия Имя Отчество — можно несколько, по одному в строке</span>
          <textarea name="names" className="input" rows={4} required value={names} onChange={(e) => setNames(e.target.value)} />
        </label>
        {role === "student" && (
          <label className="block">
            <span className="label">Класс</span>
            <select name="classId" className="input" required defaultValue={classId ?? ""}>
              <option value="" disabled>
                Выберите класс
              </option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {single && (
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">Логин (необязательно)</span>
              <input name="login" className="input" autoCapitalize="none" autoComplete="off" placeholder="авто" />
            </label>
            <label>
              <span className="label">Пароль (необязательно)</span>
              <input name="password" className="input" autoComplete="off" placeholder="авто" />
            </label>
          </div>
        )}
        {state?.error && <p className="text-sm text-danger">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending}>
          {pending ? "Создаём…" : "Создать"}
        </button>
      </form>
    </Dialog>
  );
}

export function AddUsers(props: { role: Role; classes: ClassOption[]; classId?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        <Plus size={16} /> Добавить
      </button>
      {open && <AddForm {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

export function UserTable({
  users,
  role,
  classes,
  meId,
}: {
  users: { id: number; fullName: string; login: string; classId: number | null }[];
  role: Role;
  classes: ClassOption[];
  meId: number;
}) {
  const [query, setQuery] = useState("");
  const [reset, setReset] = useState<{ name: string; login: string; password: string } | null>(null);
  const q = query.trim().toLowerCase();
  const shown = users.filter((u) => !q || `${u.fullName} ${u.login}`.toLowerCase().includes(q));

  return (
    <>
      <label className="relative mb-3 block max-w-sm">
        <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !pl-9" placeholder="Поиск по имени или логину" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {!shown.length ? (
        <Empty>Никого не найдено.</Empty>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>ФИО</th>
                <th className="hidden sm:table-cell">Логин</th>
                {role === "student" && <th>Класс</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.fullName}
                    <span className="block font-mono text-xs text-muted sm:hidden">{u.login}</span>
                  </td>
                  <td className="hidden font-mono text-[13px] sm:table-cell">{u.login}</td>
                  {role === "student" && (
                    <td>
                      <select className="input !min-h-8 !w-24 !py-0.5" aria-label="Класс ученика" value={u.classId ?? ""} onChange={(e) => moveStudent(u.id, Number(e.target.value))}>
                        {!u.classId && <option value="">—</option>}
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </td>
                  )}
                  <td>
                    <div className="flex justify-end gap-1.5">
                      {u.id !== meId && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-icon !w-8"
                            title="Сбросить пароль"
                            aria-label="Сбросить пароль"
                            onClick={async () => {
                              if (!window.confirm(`Задать новый пароль для «${u.fullName}»?`)) return;
                              const res = await resetPassword(u.id);
                              if (res.password) setReset({ name: u.fullName, login: u.login, password: res.password });
                            }}
                          >
                            <KeyRound size={15} />
                          </button>
                          <ConfirmForm small action={deleteUser} id={u.id} label="Удалить" message={`Удалить «${u.fullName}» и все связанные данные?`} />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {reset && (
        <Dialog title="Новый пароль" onClose={() => setReset(null)}>
          <p className="text-sm">{reset.name}</p>
          <p className="mt-3 font-mono text-sm">
            Логин: {reset.login}
            <br />
            Пароль: {reset.password}
          </p>
          <p className="mt-3 text-sm text-muted">Передайте пароль владельцу. Повторно он не отображается.</p>
        </Dialog>
      )}
    </>
  );
}
