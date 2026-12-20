"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiUser } from "./api";

/** Текущий пользователь (cookie-сессия) + загрузка + выход. */
export function useUser(required?: ApiUser["role"] | ApiUser["role"][]) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refresh = useCallback(async () => {
    try {
      const d = await api<{ user: ApiUser | null }>("/auth/me");
      setUser(d.user);
      return d.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const need: ApiUser["role"][] | null = required ? (Array.isArray(required) ? required : [required]) : null;
    refresh().then((u) => {
      if (need && u && !need.includes(u.role)) {
        router.replace(u.role === "student" ? "/student" : u.role === "admin" ? "/admin" : "/teacher");
      }
      if (need && !u) router.replace("/login");
    });
  }, [refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
    router.replace("/login");
  }, [router]);

  return { user, loading, refresh, logout };
}
