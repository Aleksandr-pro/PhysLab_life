"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/actions/auth";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, null);
  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="label">Текущий пароль</span>
        <input type="password" name="current" className="input" required autoComplete="current-password" />
      </label>
      <label className="block">
        <span className="label">Новый пароль (от 6 символов)</span>
        <input type="password" name="next" className="input" required minLength={6} autoComplete="new-password" />
      </label>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-ok">{state.ok}</p>}
      <button className="btn btn-primary" disabled={pending}>
        Изменить пароль
      </button>
    </form>
  );
}
