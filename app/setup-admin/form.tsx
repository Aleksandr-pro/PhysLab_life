"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";
import { api, ApiUser } from "@/lib/api";

type Preset = Record<string, string>;

/**
 * Одноразовая страница первого запуска: создаёт первого администратора
 * (POST /admin/bootstrap) и сразу входит в аккаунт. После создания админа
 * возвращает 409 — страница просто логинится и уходит в /admin.
 */
export default function SetupForm({ preset }: { preset: Preset }) {
  const router = useRouter();
  const [secret, setSecret] = useState(preset.secret || "");
  const [login, setLogin] = useState(preset.login || "");
  const [password, setPassword] = useState(preset.password || "");
  const [fullName, setFullName] = useState(preset.fullName || "");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      setStatus("Создаём администратора…");
      try {
        await api("/admin/bootstrap", { method: "POST", body: { secret, login, password, fullName } });
        setStatus("Администратор создан, входим…");
      } catch (err: unknown) {
        if (String((err as Error).message).includes("уже существует")) {
          setStatus("Администратор уже был, входим…");
        } else throw err;
      }
      const d = await api<{ user: ApiUser }>("/auth/login", { method: "POST", body: { login, password } });
      router.replace(d.user.role === "student" ? "/student" : d.user.role === "admin" ? "/admin" : "/teacher");
    } catch (err: unknown) {
      setError(String((err as Error).message || err));
      setBusy(false);
    }
  }

  const ready = secret && login && password && fullName;

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "var(--bg, #F5F7FB)" }}>
      <form onSubmit={submit} className="card" style={{ width: "100%", maxWidth: 440, padding: 28 }}>
        <div className="display" style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 900, fontSize: 20, marginBottom: 6 }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg,#4F46E5,#EA580C)", display: "grid", placeItems: "center", color: "#fff" }}>
            <ShieldCheck size={22} />
          </span>
          Первый запуск
        </div>
        <div className="muted small" style={{ marginBottom: 18 }}>
          Создание первого администратора Lab_platform. Поля уже заполнены — просто нажми кнопку.
        </div>

        <label className="small" style={{ fontWeight: 700 }}>Секрет bootstrap</label>
        <input value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" placeholder="секрет из настроек Cloudflare" style={{ width: "100%", margin: "6px 0 14px" }} />

        <label className="small" style={{ fontWeight: 700 }}>Логин</label>
        <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="off" placeholder="admin.lab12345" style={{ width: "100%", margin: "6px 0 14px" }} />

        <label className="small" style={{ fontWeight: 700 }}>Пароль</label>
        <div style={{ position: "relative" }}>
          <input
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Пароль администратора"
            style={{ width: "100%", margin: "6px 0 14px", paddingRight: 44 }}
          />
          <button type="button" onClick={() => setShow(!show)} aria-label="Показать пароль"
            style={{ position: "absolute", right: 8, top: 8, background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <label className="small" style={{ fontWeight: 700 }}>Имя</label>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" placeholder="Админ Lab_platform" style={{ width: "100%", margin: "6px 0 14px" }} />

        {status && <div className="muted small" style={{ marginBottom: 8 }}>{status}</div>}
        {error && <div style={{ color: "#DC2626", fontSize: 14, marginBottom: 10 }}>{error}</div>}

        <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }} disabled={busy || !ready}>
          <ShieldCheck size={18} /> {busy ? "Выполняем…" : "Создать администратора и войти"}
        </button>

        <div className="muted small" style={{ marginTop: 14, textAlign: "center" }}>
          Уже есть аккаунт? <Link href="/login" style={{ color: "#4F46E5", fontWeight: 700 }}>Войти</Link>
        </div>
      </form>
    </div>
  );
}
