"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, CalendarDays, GraduationCap, LayoutDashboard, School, Users } from "lucide-react";
import type { Role } from "@/lib/auth";

const ITEMS = {
  student: [
    { href: "/student", label: "Задания", icon: CalendarDays },
    { href: "/student/grades", label: "Оценки", icon: GraduationCap },
  ],
  teacher: [
    { href: "/teacher", label: "Задания", icon: CalendarDays },
    { href: "/teacher/check", label: "Проверка", icon: BookOpenCheck },
    { href: "/teacher/classes", label: "Мои классы", icon: Users },
  ],
  admin: [
    { href: "/admin", label: "Обзор", icon: LayoutDashboard },
    { href: "/admin/users", label: "Пользователи", icon: Users },
    { href: "/admin/classes", label: "Классы", icon: School },
  ],
};

export function Nav({ role, mobile = false, pending = 0 }: { role: Role; mobile?: boolean; pending?: number }) {
  const path = usePathname();
  const items = ITEMS[role];
  const active = (href: string) =>
    href === `/${role}`
      ? path === href || (role !== "admin" && (path.startsWith(`${href}/assignment`) || path.startsWith(`${href}/new`)))
      : path.startsWith(href);

  return (
    <nav
      className={
        mobile
          ? "fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
          : "hidden h-full items-stretch gap-6 md:flex"
      }
      style={mobile ? { gridTemplateColumns: `repeat(${items.length}, 1fr)` } : undefined}
    >
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active(href) ? "page" : undefined}
          className={
            mobile
              ? `relative flex flex-col items-center gap-1 py-2 text-[11px] ${active(href) ? "text-accent" : "text-muted"}`
              : `flex items-center gap-2 border-b-2 text-sm ${active(href) ? "border-accent font-medium" : "border-transparent text-muted hover:text-ink"}`
          }
        >
          {mobile && <Icon size={20} strokeWidth={1.7} />}
          {label}
          {href === "/teacher/check" && pending > 0 && (
            <span className={`rounded-sm bg-accent px-1.5 text-[11px] font-medium leading-4 text-on-accent ${mobile ? "absolute left-1/2 top-1 ml-2" : ""}`}>
              {pending}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
