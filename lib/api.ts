"use client";

/** Клиентский хелпер API: ходит через same-origin прокси /api → Cloudflare Worker. */
export async function api<T = any>(
  path: string,
  options: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: options.method || "GET",
    headers: options.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any).error || `Ошибка ${res.status}`);
  return data as T;
}

export type ApiUser = {
  id: string;
  role: "admin" | "teacher" | "student";
  login: string;
  fullName: string;
  subject: string | null;
  classId: string | null;
};

export const SUBJECT_RU: Record<string, string> = {
  physics: "Физика",
  chemistry: "Химия",
  biology: "Биология",
  geography: "География",
};

export const WORK_TYPE_RU: Record<string, string> = {
  practical: "Практическая",
  lab: "Лабораторная",
  visualization: "Визуализация",
};
