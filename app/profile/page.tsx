"use client";
import Shell from "@/components/Shell";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { SUBJECT_RU } from "@/lib/api";
import { LogOut, ShieldCheck, GraduationCap, Briefcase } from "lucide-react";

const ROLE_LABEL = { admin: "Администратор", teacher: "Учитель", student: "Ученик" } as const;
const ROLE_CABINET = { admin: "/admin", teacher: "/teacher", student: "/student" } as const;
const ROLE_CABINET_LABEL = { admin: "Админ-панель", teacher: "Кабинет учителя", student: "Кабинет ученика" } as const;
const ROLE_ICON = { admin: ShieldCheck, teacher: Briefcase, student: GraduationCap } as const;

export default function Profile() {
  const { user, loading, logout } = useUser();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);
  if (!user) return <Shell role="student"><div className="card" style={{ padding: 20 }}>{loading ? "Загрузка…" : "Переход к входу…"}</div></Shell>;

  const initials = user.fullName.split(" ").slice(0, 2).map(p => p[0] || "").join("").toUpperCase();
  const CabIcon = ROLE_ICON[user.role];

  return (
    <Shell role={user.role === "admin" ? "admin" : user.role}>
      <h1>Профиль</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))", gap: 16, marginTop: 16 }}>
        <div className="card" style={{ padding: 22 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div style={{ width: 64, height: 64, borderRadius: 999, background: "#4F46E5", color: "#fff", display: "grid", placeItems: "center", fontSize: 24, fontWeight: 900 }}>{initials}</div>
            <div>
              <h2 style={{ margin: 0 }}>{user.fullName}</h2>
              <div className="muted small">{ROLE_LABEL[user.role]}{user.role === "teacher" && user.subject ? ` · ${SUBJECT_RU[user.subject] || user.subject}` : ""}</div>
            </div>
          </div>
          <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
            <div><label className="label">Логин</label><input className="input" value={user.login} readOnly /></div>
            <div><label className="label">Роль</label><input className="input" value={ROLE_LABEL[user.role]} readOnly /></div>
            {user.role === "teacher" && (
              <div><label className="label">Предмет</label><input className="input" value={SUBJECT_RU[user.subject || "physics"]} readOnly /></div>
            )}
            {user.role === "student" && user.classId && (
              <div><label className="label">Класс</label><input className="input" value={user.classId ? "Закреплён за классом" : "—"} readOnly /></div>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <Link href={ROLE_CABINET[user.role]} className="btn btn-primary" style={{ flex: 1 }}><CabIcon size={17} /> {ROLE_CABINET_LABEL[user.role]}</Link>
            <button className="btn btn-ghost" onClick={logout}><LogOut size={17} /> Выйти</button>
          </div>
        </div>

        <div className="card" style={{ padding: 22 }}>
          <h3 style={{ marginTop: 0 }}>Доступ по роли</h3>
          <p className="muted small" style={{ marginTop: 0 }}>Навигация и права зависят от роли аккаунта — она указана выше и в подсайдере/нижнем меню.</p>
          <div style={{ display: "grid", gap: 8 }}>
            <div className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}><ShieldCheck size={16} /> <b>Администратор</b> — пользователи, классы, оценки, статистика.</div>
            <div className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}><Briefcase size={16} /> <b>Учитель</b> — свои классы, ученики, разделы, назначения, проверка.</div>
            <div className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}><GraduationCap size={16} /> <b>Ученик</b> — обучение, лабораторные, задания, оценки.</div>
          </div>
          <p className="muted small">Роль меняется только администратором платформы.</p>
        </div>
      </div>
    </Shell>
  );
}
