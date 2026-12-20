"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import { api, SUBJECT_RU } from "@/lib/api";
import { useUser } from "@/lib/useUser";
import { Plus, Users, FlaskConical, LogOut, GraduationCap, Inbox } from "lucide-react";

type ClassRow = { id: string; name: string; grade: number | null; subject: string; students: number; archived: boolean };

export default function TeacherPage() {
  const { user, loading, logout } = useUser("teacher");
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const d = await api<{ classes: ClassRow[] }>("/classes");
      setClasses(d.classes);
    } catch { /* ignore */ }
  }
  useEffect(() => { if (user) load(); }, [user]);

  async function createClass(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await api("/classes", { method: "POST", body: { name, grade: grade ? Number(grade) : undefined } });
      setName(""); setGrade(""); setShowCreate(false);
      await load();
    } catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (loading || !user) return <Shell role="teacher"><div className="muted">Загрузка…</div></Shell>;

  const firstName = user.fullName.split(" ")[0] || user.fullName;

  return (
    <Shell role="teacher">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div className="muted small">Кабинет учителя</div>
          <h1 style={{ margin: "4px 0", fontSize: 30, letterSpacing: -0.5 }}>Добрый день, {firstName} 👋</h1>
          <div className="muted small">
            {SUBJECT_RU[user.subject || "physics"]} · {classes.length > 0 ? `${classes.length} класс(ов)` : "классов пока нет"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)}><Plus size={18} /> Создать класс</button>
          <button className="btn btn-ghost" onClick={logout}><LogOut size={18} /> Выход</button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={createClass} className="card" style={{ padding: 20, marginTop: 16 }}>
          <h3 style={{ marginTop: 0 }}>Новый класс</h3>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: "1 1 200px" }}>
              <label className="small" style={{ fontWeight: 700 }}>Название (напр. 7А)</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="7А" style={{ width: "100%", marginTop: 6 }} />
            </div>
            <div style={{ width: 140 }}>
              <label className="small" style={{ fontWeight: 700 }}>Класс-уровень</label>
              <input type="number" min={1} max={11} value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="7" style={{ width: "100%", marginTop: 6 }} />
            </div>
            <button className="btn btn-primary" disabled={busy || !name.trim()}><Plus size={16} /> Создать</button>
          </div>
          {error && <div style={{ color: "#DC2626", fontSize: 14, marginTop: 8 }}>{error}</div>}
        </form>
      )}

      <h2 style={{ marginTop: 26 }}>Мои классы</h2>
      {classes.length === 0 && !showCreate && (
        <div className="card" style={{ padding: 28, textAlign: "center", marginTop: 12 }}>
          <Inbox size={34} color="#94A3B8" style={{ margin: "0 auto" }} />
          <h3 style={{ marginBottom: 6 }}>Пока пусто</h3>
          <p className="muted small" style={{ maxWidth: 420, margin: "0 auto 14px" }}>
            Создайте класс, добавьте учеников по ФИО — система сама выдаст логины и пароли для WhatsApp.
          </p>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Создать первый класс</button>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16, marginTop: 14 }}>
        {classes.map((c) => (
          <Link key={c.id} href={`/teacher/class/${c.id}`} className="card card-hover" style={{ padding: 20, display: "block", textDecoration: "none", color: "inherit" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.5 }}>{c.name}</div>
              <span className="chip chip-blue">{SUBJECT_RU[c.subject] || c.subject}</span>
            </div>
            <div className="muted small" style={{ marginTop: 6 }}>
              {c.grade ? `${c.grade} класс · ` : ""}{c.students} ученик(ов)
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <span className="btn btn-ghost" style={{ pointerEvents: "none" }}><Users size={16} /> Ученики</span>
              <span className="btn btn-ghost" style={{ pointerEvents: "none" }}><FlaskConical size={16} /> Разделы</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="card" style={{ padding: 18, marginTop: 22, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <GraduationCap size={20} color="#2563EB" />
        <span className="small" style={{ flex: 1, minWidth: 200 }}>Живые занятия с QR-кодом и группами — в разделе «Занятия».</span>
        <Link href="/rooms" className="btn btn-ghost">Открыть занятия</Link>
      </div>
    </Shell>
  );
}
