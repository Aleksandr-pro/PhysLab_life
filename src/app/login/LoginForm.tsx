"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="label">Логин</span>
        <input name="login" className="input" autoComplete="username" autoCapitalize="none" required />
      </label>
      <label className="block">
        <span className="label">Пароль</span>
        <input name="password" type="password" className="input" autoComplete="current-password" required />
      </label>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
