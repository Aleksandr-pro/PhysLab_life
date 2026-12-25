import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { STATUS, type WorkStatus } from "@/lib/constants";
import { addDays, formatDate, today } from "@/lib/dates";

export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{title}</h1>
        {sub && <div className="mt-1 text-sm text-muted">{sub}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Status({ status }: { status: WorkStatus }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] ${s.tone}`}>
      <span className="size-1.5 bg-current" />
      {s.label}
    </span>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded border border-dashed border-line-strong px-4 py-10 text-center text-sm text-muted">{children}</div>
);

export function Segments({ items }: { items: { href: string; label: ReactNode; active: boolean }[] }) {
  return (
    <div className="flex max-w-full overflow-x-auto rounded-[3px] border border-line-strong bg-surface">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={`whitespace-nowrap border-r border-line-strong px-3.5 py-2 text-sm last:border-r-0 ${i.active ? "bg-accent text-on-accent" : "hover:bg-sunken"}`}
        >
          {i.label}
        </Link>
      ))}
    </div>
  );
}

/** Выбор даты: стрелки по дням, календарь, «все» */
export function DateNav({ base, date }: { base: string; date: string | null }) {
  const current = date ?? today();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`${base}?date=${addDays(current, -1)}`} className="btn btn-icon" aria-label="Предыдущий день">
        <ChevronLeft size={17} />
      </Link>
      <form action={base} className="flex gap-2">
        <input type="date" name="date" defaultValue={current} key={current} className="input !w-40" aria-label="Дата" />
        <button className="btn">Показать</button>
      </form>
      <Link href={`${base}?date=${addDays(current, 1)}`} className="btn btn-icon" aria-label="Следующий день">
        <ChevronRight size={17} />
      </Link>
      <Link href={`${base}?date=${today()}`} className={`btn ${date === today() ? "!border-accent text-accent" : ""}`}>
        Сегодня
      </Link>
      <Link href={base} className={`btn ${date === null ? "!border-accent text-accent" : ""}`}>
        Все даты
      </Link>
      {date && <span className="text-sm text-muted">{formatDate(date, true)}</span>}
    </div>
  );
}
