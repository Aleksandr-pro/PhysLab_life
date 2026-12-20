"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Atom, UserPlus } from "lucide-react";
import { api, ApiUser, SUBJECT_RU } from "@/lib/api";

const SUBJECTS = Object.keys(SUBJECT_RU);

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [subject, setSubject] = useState("physics");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const rule = (v: string, min = 8) =>
    v.length >= min && /^[a-z0-9.]+$/.test(v) && (v.match(/\d/g) || []).length >= 3;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/auth/register", {
        method: "POST",
        body: { fullName, login: login.toLowerCase(), password, subject, inviteCode: inviteCode.toUpperCase() },
      });
      router.replace("/teacher");
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  const inputOk = (v: string) => (v ? rule(v) : null);

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "var(--bg, #F5F7FB)" }}>
      <form onSubmit={submit} className="card" style={{ width: "100%", maxWidth: 480, padding: 28 }}>
        <Link href="/" className="display" style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 900, fontSize: 22, marginBottom: 6 }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg,#4F46E5,#EA580C)", display: "grid", placeItems: "center", color: "#fff" }}>
            <Atom size={22} />
          </span>
          Lab_platform
        </Link>
        <div className="muted small" style={{ marginBottom: 18 }}>
          Регистрация учителя · нужен пригласительный код от администратора
        </div>

        <label className="small" style={{ fontWeight: 700 }}>ФИО</label>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Иванов Иван Иванович"
          style={{ width: "100%", margin: "6px 0 14px" }} />

        <label className="small" style={{ fontWeight: 700 }}>Предмет</label>
        <select value={subject} onChange={(e) => setSubject(e.target.value)} style={{ width: "100%", margin: "6px 0 14px" }}>
          {SUBJECTS.map((s) => (<option key={s} value={s}>{SUBJECT_RU[s]}</option>))}
        </select>

        <label className="small" style={{ fontWeight: 700 }}>Логин</label>
        <input value={login} onChange={(e) => setLogin(e.target.value.toLowerCase())} placeholder="ivan.ivanov777"
          style={{ width: "100%", margin: "6px 0 4px" }} />
        <div className="small" style={{ color: inputOk(login) ? "#16A34A" : "var(--muted)", marginBottom: 12 }}>
          {inputOk(login) ? "✓ Логин подходит" : "латиница · минимум 8 символов · минимум 3 цифры"}
        </div>

        <label className="small" style={{ fontWeight: 700 }}>Пароль</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль"
          style={{ width: "100%", margin: "6px 0 4px" }} />
        <div className="small" style={{ color: inputOk(password) ? "#16A34A" : "var(--muted)", marginBottom: 12 }}>
          {inputOk(password) ? "✓ Пароль подходит" : "латиница · минимум 8 символов · минимум 3 цифры"}
        </div>

        <label className="small" style={{ fontWeight: 700 }}>Пригласительный код</label>
        <input value={inviteCode} onChange={(e) => setInviteCode(e.target.value.toUpperCase())} placeholder="XXXX-XXXX"
          style={{ width: "100%", margin: "6px 0 14px", letterSpacing: 2, textTransform: "uppercase" }} />

        {error && <div style={{ color: "#DC2626", fontSize: 14, marginBottom: 10 }}>{error}</div>}

        <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }} disabled={busy}>
          <UserPlus size={18} /> {busy ? "Создаём…" : "Зарегистрироваться"}
        </button>

        <div className="muted small" style={{ marginTop: 16, textAlign: "center" }}>
          Уже есть аккаунт? <Link href="/login" style={{ color: "#4F46E5", fontWeight: 700 }}>Войти</Link>
        </div>
      </form>
    </div>
  );
}
