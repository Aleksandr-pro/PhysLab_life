"use client";

import Shell from "@/components/Shell";
import { useCallback, useEffect, useState } from "react";
import {
  Shield, Users, GraduationCap, LayoutDashboard, Layers, Send,
  KeyRound, Copy, Check, Ticket, UserCog, AlertCircle, X, Plus,
} from "lucide-react";
import { api, SUBJECT_RU } from "@/lib/api";
import { useUser } from "@/lib/useUser";

type Stats = {
  teachers: number; students: number; admins: number;
  classes: number; sections: number; works: number;
  assignments: number; submitted: number; grades: number;
};
type Invite = {
  code: string; createdAt: string; expiresAt: string | null;
  note: string | null; usedAt: string | null; usedBy: string | null;
};
type UserRow = {
  id: string; role: string; login: string; fullName: string;
  subject: string | null; isActive: number; createdAt: string; className: string | null;
};

const ROLE_CHIP: Record<string, { cls: string; label: string }> = {
  admin: { cls: "chip-amber", label: "Админ" },
  teacher: { cls: "chip-blue", label: "Учитель" },
  student: { cls: "chip-green", label: "Ученик" },
};

export default function Admin() {
  const { user, loading } = useUser("admin");
  const [stats, setStats] = useState<Stats | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [error, setError] = useState("");

  // форма создания кодов
  const [count, setCount] = useState(1);
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [freshCodes, setFreshCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, i, u] = await Promise.all([
        api<{ stats: Stats }>("/admin/stats"),
        api<{ invites: Invite[] }>("/admin/invites"),
        api<{ users: UserRow[] }>("/admin/users"),
      ]);
      setStats(s.stats);
      setInvites(i.invites);
      setUsers(u.users);
      setError("");
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { if (user) load(); }, [user, load]);

  async function createCodes(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const d = await api<{ codes: string[] }>("/admin/invites", {
        method: "POST",
        body: { count, note: note || undefined },
      });
      setFreshCodes(d.codes);
      setNote("");
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  }

  async function copyCodes(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  if (loading || !user) {
    return <Shell role="teacher"><div className="muted">Загрузка…</div></Shell>;
  }

  const statCards = [
    { icon: GraduationCap, label: "Учителей", value: stats?.teachers },
    { icon: Users, label: "Учеников", value: stats?.students },
    { icon: LayoutDashboard, label: "Классов", value: stats?.classes },
    { icon: Layers, label: "Работ", value: stats?.works },
    { icon: Send, label: "Назначений", value: stats?.assignments },
    { icon: Shield, label: "Оценок", value: stats?.grades },
  ];
  const free = invites.filter((i) => !i.usedAt);
  const used = invites.filter((i) => i.usedAt);

  return (
    <Shell role="teacher">
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
        <div>
          <div className="muted small">Вы вошли как {user.login}</div>
          <h1 style={{margin:"4px 0",fontSize:30,letterSpacing:-.5}}>Администрирование</h1>
        </div>
        <span className="chip chip-amber"><Shield size={14}/> Администратор</span>
      </div>

      {error && (
        <div className="card" style={{padding:12,marginTop:12,borderColor:"#FCA5A5",color:"#DC2626",display:"flex",gap:8,alignItems:"center"}}>
          <AlertCircle size={16}/> {error}
          <button className="btn btn-ghost" style={{marginLeft:"auto",padding:6}} onClick={() => setError("")}><X size={14}/></button>
        </div>
      )}

      {/* Сводка */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12,marginTop:16}}>
        {statCards.map((s) => (
          <div key={s.label} className="card" style={{padding:16}}>
            <s.icon size={19} color="#4F46E5"/>
            <div style={{fontSize:26,fontWeight:900,marginTop:8}}>{stats ? s.value : "…"}</div>
            <div className="muted small">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Пригласительные коды */}
      <div className="card" style={{padding:20,marginTop:16}}>
        <h3 style={{marginTop:0,display:"flex",gap:8,alignItems:"center"}}><Ticket size={19} color="#4F46E5"/> Пригласительные коды для учителей</h3>
        <p className="muted small" style={{marginTop:-4}}>
          Регистрация учителя возможна только по коду. Код одноразовый: после регистрации он становится «использованным».
        </p>

        <form onSubmit={createCodes} style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginTop:12}}>
          <label className="small muted">Кодов
            <input type="number" min={1} max={10} value={count}
              onChange={(e) => setCount(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
              style={{width:74,marginLeft:8,padding:"9px 10px",textAlign:"center"}}/>
          </label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Примечание (напр. «Учитель химии, лицей №3»)"
            style={{flex:"1 1 240px",maxWidth:380}}/>
          <button className="btn btn-primary" disabled={creating}>
            <Plus size={16}/> {creating ? "Создание…" : "Создать коды"}
          </button>
        </form>

        {freshCodes.length > 0 && (
          <div style={{marginTop:14,padding:"14px 16px",borderRadius:12,background:"#F0FDF4",border:"1px solid #86EFAC"}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",flexWrap:"wrap"}}>
              <b className="small">Создано: {freshCodes.length}</b>
              <div style={{display:"flex",gap:8}}>
                <button className="btn btn-ghost" style={{padding:"7px 12px"}} onClick={() => copyCodes(freshCodes.join("\n"))}>
                  {copied ? <><Check size={15}/> Скопировано</> : <><Copy size={15}/> Копировать</>}
                </button>
                <button className="btn btn-ghost" style={{padding:"7px 12px"}} onClick={() => setFreshCodes([])}>Скрыть</button>
              </div>
            </div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
              {freshCodes.map((c) => (
                <span key={c} className="chip chip-green" style={{fontSize:15,fontFamily:"monospace",padding:"8px 12px"}}>{c}</span>
              ))}
            </div>
          </div>
        )}

        <div style={{overflowX:"auto",marginTop:14}}>
          <table>
            <thead><tr><th>Код</th><th>Примечание</th><th>Создан</th><th>Статус</th></tr></thead>
            <tbody>
              {invites.length === 0 && <tr><td colSpan={4} className="muted small">Кодов пока нет — создайте первый.</td></tr>}
              {invites.map((i) => (
                <tr key={i.code}>
                  <td style={{fontFamily:"monospace",fontWeight:700}}>{i.code}</td>
                  <td className="small">{i.note || "—"}</td>
                  <td className="small muted">{new Date(i.createdAt).toLocaleDateString("ru-RU")}</td>
                  <td>
                    {i.usedAt
                      ? <span className="chip chip-amber">Использован{i.usedBy ? ` · ${i.usedBy}` : ""}</span>
                      : <span className="chip chip-green">Свободный</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="muted small" style={{marginTop:8}}>Свободных: {free.length} · использовано: {used.length}</div>
      </div>

      {/* Пользователи */}
      <div className="card" style={{padding:20,marginTop:16}}>
        <h3 style={{marginTop:0,display:"flex",gap:8,alignItems:"center"}}><UserCog size={19} color="#4F46E5"/> Пользователи и роли</h3>
        <div style={{overflowX:"auto",marginTop:10}}>
          <table>
            <thead><tr><th>ФИО</th><th>Логин</th><th>Роль</th><th>Предмет / класс</th><th>Статус</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.fullName}</b></td>
                  <td style={{fontFamily:"monospace"}}>{u.login}</td>
                  <td><span className={`chip ${ROLE_CHIP[u.role]?.cls || ""}`}>{ROLE_CHIP[u.role]?.label || u.role}</span></td>
                  <td className="small">
                    {u.role === "teacher" && u.subject ? SUBJECT_RU[u.subject] || u.subject : ""}
                    {u.role === "student" && u.className ? `Класс ${u.className}` : ""}
                    {u.role === "admin" ? "—" : ""}
                  </td>
                  <td>{u.isActive ? <span className="chip chip-green">Активен</span> : <span className="chip">Отключён</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{padding:16,marginTop:16,display:"flex",gap:10,alignItems:"flex-start"}}>
        <AlertCircle size={18} color="#F59E0B" style={{flexShrink:0,marginTop:2}}/>
        <p className="small muted" style={{margin:0,lineHeight:1.6}}>
          Управление контентом (главы, темы, симуляции) и технические логи появятся на следующих этапах — см. <b>docs/FOUNDATION.md</b>, раздел «Админка».
        </p>
      </div>
    </Shell>
  );
}
