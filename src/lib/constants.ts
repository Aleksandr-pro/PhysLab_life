export const GRADES = [7, 8, 9, 10, 11] as const;
export const LETTERS = ["А", "Б", "В"] as const;

export const WORK_TYPES = {
  homework: "Домашнее задание",
  practical: "Практическая работа",
  lab: "Лабораторная работа",
} as const;

export const REGIONS = { world: "Карта мира", kz: "Карта Казахстана" } as const;

export const THEMES = {
  contour: { name: "Контурная", hint: "Очертания, реки и озёра без заливки", relief: false },
  physical: { name: "Физическая", hint: "Рельеф, высоты и глубины", relief: true },
  political: { name: "Политическая", hint: "Государства и границы", relief: false },
  climate: { name: "Климатическая", hint: "Сетка, пояса, ветры, изотермы", relief: false },
  zones: { name: "Природные зоны", hint: "Бледный рельеф для разметки зон", relief: true },
  economic: { name: "Экономическая", hint: "Ресурсы и хозяйство", relief: false },
} as const;

export type WorkStatus = "new" | "draft" | "submitted" | "returned" | "graded";

export const STATUS: Record<WorkStatus, { label: string; tone: string }> = {
  new: { label: "Не начата", tone: "text-muted" },
  draft: { label: "Черновик", tone: "text-muted" },
  submitted: { label: "На проверке", tone: "text-warn" },
  returned: { label: "На доработке", tone: "text-danger" },
  graded: { label: "Оценена", tone: "text-ok" },
};

export const ROLES = { admin: "Администратор", teacher: "Учитель", student: "Ученик" } as const;

export const className = (c: { grade: number; letter: string }) => `${c.grade} «${c.letter}»`;
