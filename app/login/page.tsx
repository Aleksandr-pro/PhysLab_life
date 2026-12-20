"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Atom, LogIn, Eye, EyeOff } from "lucide-react";
import { api, ApiUser } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const d = await api<{ user: ApiUser }>("/auth/login", { method: "POST", body: { login, password } });
      router.replace(d.user.role === "student" ? "/student" : d.user.role === "admin" ? "/admin" : "/teacher");
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "var(--bg, #F5F7FB)" }}>
      <form onSubmit={submit} className="card" style={{ width: "100%", maxWidth: 420, padding: 28 }}>
        <Link href="/" className="display" style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 900, fontSize: 22, marginBottom: 6 }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg,#4F46E5,#EA580C)", display: "grid", placeItems: "center", color: "#fff" }}>
            <Atom size={22} />
          </span>
          Lab_platform
        </Link>
        <div className="muted small" style={{ marginBottom: 20 }}>Вход для учителей, учеников и администраторов</div>

        <label className="small" style={{ fontWeight: 700 }}>Логин</label>
        <input
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          autoFocus
          autoComplete="username"
          placeholder="например, aydar.sersenov946"
          style={{ width: "100%", margin: "6px 0 14px" }}
        />
        <label className="small" style={{ fontWeight: 700 }}>Пароль</label>
        <div style={{ position: "relative" }}>
          <input
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            placeholder="Пароль"
            style={{ width: "100%", margin: "6px 0 14px", paddingRight: 44 }}
          />
          <button type="button" onClick={() => setShow(!show)} aria-label="Показать пароль"
            style={{ position: "absolute", right: 8, top: 8, background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {error && <div style={{ color: "#DC2626", fontSize: 14, marginBottom: 10 }}>{error}</div>}

        <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }} disabled={busy}>
          <LogIn size={18} /> {busy ? "Входим…" : "Войти"}
        </button>

        <div className="muted small" style={{ marginTop: 16, textAlign: "center" }}>
          Учитель? <Link href="/register" style={{ color: "#4F46E5", fontWeight: 700 }}>Регистрация по коду</Link>
        </div>
        <div className="muted small" style={{ marginTop: 6, textAlign: "center" }}>
          Ученику выдал логин и пароль учителя
        </div>
      </form>
    </div>
  );
}
