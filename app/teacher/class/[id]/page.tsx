"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Shell from "@/components/Shell";
import { api, SUBJECT_RU, WORK_TYPE_RU, ApiUser } from "@/lib/api";
import { useUser } from "@/lib/useUser";
import {
  ArrowLeft, Plus, Users, Layers, Send, Trash2, KeyRound, Copy, Check,
  MessageCircle, BookOpen, AlertCircle, X, ClipboardCheck,
} from "lucide-react";

type Credential = { fullName: string; login: string; password: string };
type Student = { id: string; fullName: string; login: string; isActive: number };
type SubItem = {
  assignmentId: string; title: string; type: string; sectionTitle: string; dueAt: string | null;
  submissionId: string | null; status: string | null; submittedAt: string | null;
  score: number | null; comment: string | null;
};
type Work = { id: string; sectionId: string; type: string; title: string; description: string | null; labId: string | null };
type Section = { id: string; title: string; works: Work[] };
type Detail = {
  class: { id: string; name: string; grade: number | null; subject: string };
  students: Student[];
  sections: Section[];
};
type Assignment = {
  id: string; title: string; type: string; sectionTitle: string; note: string | null;
  dueAt: string | null; assignedAt: string; total: number; submitted: number; graded: number;
};

const TABS = [
  { id: "students", label: "Ученики", icon: Users },
  { id: "sections", label: "Разделы и работы", icon: Layers },
  { id: "assignments", label: "Назначения", icon: Send },
] as const;
type TabId = (typeof TABS)[number]["id"];

function waShareText(creds: Credential[], className: string) {
  const parts = [`Доступы к Lab_platform — класс ${className}:`, ""];
  creds.forEach((c, i) => {
    parts.push(`${i + 1}. ${c.fullName}`, `   логин: ${c.login}`, `   пароль: ${c.password}`, "");
  });
  parts.push("Вход: " + (typeof window !== "undefined" ? window.location.origin : "") + "/login");
  return parts.join("\n");
}

export default function ClassPage() {
  const params = useParams<{ id: string }>();
  const classId = params.id;
  const { user, loading } = useUser("teacher");

  const [tab, setTab] = useState<TabId>("students");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [error, setError] = useState("");

  // students tab
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkNames, setBulkNames] = useState("");
  const [oneName, setOneName] = useState("");
  const [creds, setCreds] = useState<Credential[] | null>(null);
  const [copied, setCopied] = useState(false);

  // grading (students tab)
  const [openStudent, setOpenStudent] = useState<Student | null>(null);
  const [subItems, setSubItems] = useState<SubItem[] | null>(null);
  const [gradeForm, setGradeForm] = useState<Record<string, { score: string; comment: string }>>({});
  const [gradeBusy, setGradeBusy] = useState(false);

  // sections tab
  const [newSection, setNewSection] = useState("");
  const [workForms, setWorkForms] = useState<Record<string, { title: string; type: string; description: string; stages: string }>>({});

  const load = useCallback(async () => {
    try {
      const [d, a] = await Promise.all([
        api<Detail>(`/classes/${classId}`),
        api<{ assignments: Assignment[] }>(`/classes/${classId}/assignments`),
      ]);
      setDetail(d);
      setAssignments(a.assignments);
      setError("");
    } catch (e: any) {
      setError(e.message);
    }
  }, [classId]);

  useEffect(() => { if (user) load(); }, [user, load]);

  if (loading || !user || !detail) {
    return <Shell role="teacher"><div className="muted">Загрузка класса…</div></Shell>;
  }
  const cls = detail.class;

  async function guard<T>(fn: () => Promise<T>): Promise<T | null> {
    try { return await fn(); }
    catch (e: any) { setError(e.message); return null; }
  }

  /* ---- ученики ---- */
  async function addBulk(e: React.FormEvent) {
    e.preventDefault();
    const names = bulkNames.split("\n").map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    const d = await guard(() => api<{ students: Credential[] }>(`/classes/${classId}/students`, { method: "POST", body: { names } }));
    if (d) {
      setCreds(d.students);
      setBulkNames("");
      setBulkOpen(false);
      await load();
    }
  }
  async function addOne(e: React.FormEvent) {
    e.preventDefault();
    if (!oneName.trim()) return;
    const d = await guard(() => api<{ student: Credential }>(`/classes/${classId}/students/new`, { method: "POST", body: { name: oneName } }));
    if (d) {
      setCreds([d.student]);
      setOneName("");
      await load();
    }
  }
  async function resetPassword(s: Student) {
    if (!confirm(`Перевыпустить пароль для ${s.fullName}? Старый перестанет работать.`)) return;
    const d = await guard(() => api<{ login: string; password: string }>(`/students/${s.id}/password`, { method: "POST" }));
    if (d) setCreds([{ fullName: s.fullName, login: d.login, password: d.password }]);
  }
  async function copyCreds() {
    if (!creds) return;
    await navigator.clipboard.writeText(waShareText(creds, cls.name));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  /* ---- сдачи и оценки ---- */
  async function loadSubs(s: Student) {
    const d = await guard(() => api<{ items: SubItem[] }>(`/classes/${classId}/students/${s.id}/submissions`));
    if (d) {
      setSubItems(d.items);
      const form: Record<string, { score: string; comment: string }> = {};
      d.items.forEach((it) => {
        form[it.assignmentId] = { score: it.score !== null ? String(it.score) : "", comment: it.comment || "" };
      });
      setGradeForm(form);
    }
  }
  function toggleStudentPanel(s: Student) {
    if (openStudent?.id === s.id) {
      setOpenStudent(null);
      setSubItems(null);
      return;
    }
    setOpenStudent(s);
    setSubItems(null);
    loadSubs(s);
  }
  async function saveGrade(it: SubItem) {
    if (!it.submissionId) return;
    const f = gradeForm[it.assignmentId];
    const score = Number(f?.score);
    if (!Number.isInteger(score) || score < 0 || score > 10) {
      setError("Оценка должна быть целым числом от 0 до 10");
      return;
    }
    setGradeBusy(true);
    const ok = await guard(() =>
      api(`/submissions/${it.submissionId}/grade`, { method: "POST", body: { score, comment: f?.comment || null } }),
    );
    setGradeBusy(false);
    if (ok && openStudent) await loadSubs(openStudent);
  }
  async function removeGrade(it: SubItem) {
    if (!it.submissionId) return;
    if (!confirm(`Снять оценку с «${it.title}»?`)) return;
    const ok = await guard(() => api(`/submissions/${it.submissionId}/grade`, { method: "DELETE" }));
    if (ok && openStudent) await loadSubs(openStudent);
  }

  /* ---- разделы / работы ---- */
  async function addSection(e: React.FormEvent) {
    e.preventDefault();
    if (!newSection.trim()) return;
    const ok = await guard(() => api(`/classes/${classId}/sections`, { method: "POST", body: { title: newSection } }));
    if (ok) { setNewSection(""); await load(); }
  }
  async function removeSection(s: Section) {
    if (!confirm(`Удалить раздел «${s.title}» со всеми работами?`)) return;
    const ok = await guard(() => api(`/sections/${s.id}`, { method: "DELETE" }));
    if (ok) await load();
  }
  async function addWork(sectionId: string) {
    const f = workForms[sectionId];
    if (!f?.title.trim()) return;
    const stages = (f.stages || "").split("\n").map((s) => s.trim()).filter(Boolean);
    const content = stages.length
      ? { stages: stages.map((t, i) => ({ id: `s${i + 1}`, title: t })) }
      : {};
    const ok = await guard(() =>
      api(`/sections/${sectionId}/works`, {
        method: "POST",
        body: { title: f.title, type: f.type, description: f.description, content },
      }),
    );
    if (ok) {
      setWorkForms((m) => ({ ...m, [sectionId]: { title: "", type: "practical", description: "", stages: "" } }));
      await load();
    }
  }
  async function removeWork(w: Work) {
    if (!confirm(`Удалить работу «${w.title}»?`)) return;
    const ok = await guard(() => api(`/works/${w.id}`, { method: "DELETE" }));
    if (ok) await load();
  }
  async function assignWork(w: Work) {
    const note = prompt("Комментарий к назначению (можно пусто):") ?? "";
    const ok = await guard(() => api(`/works/${w.id}/assign`, { method: "POST", body: { note } }));
    if (ok) { setTab("assignments"); await load(); }
  }
  async function revokeAssignment(a: Assignment) {
    if (!confirm(`Отменить назначение «${a.title}»?`)) return;
    const ok = await guard(() => api(`/assignments/${a.id}`, { method: "DELETE" }));
    if (ok) await load();
  }

  const assignedWorkIds = new Set(assignments.map((a) => a.title + a.sectionTitle));

  return (
    <Shell role="teacher">
      <Link href="/teacher" className="muted small" style={{ display: "inline-flex", gap: 6, alignItems: "center", textDecoration: "none" }}>
        <ArrowLeft size={15} /> Все классы
      </Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 30, letterSpacing: -0.5 }}>
            {cls.name} <span className="chip chip-blue" style={{ verticalAlign: "middle" }}>{SUBJECT_RU[cls.subject] || cls.subject}</span>
          </h1>
          <div className="muted small" style={{ marginTop: 6 }}>
            {cls.grade ? `${cls.grade} класс · ` : ""}{detail.students.length} учеников · {detail.sections.length} разделов
          </div>
        </div>
      </div>

      {error && (
        <div className="card" style={{ padding: 12, marginTop: 12, borderColor: "#FCA5A5", color: "#DC2626", display: "flex", gap: 8, alignItems: "center" }}>
          <AlertCircle size={16} /> {error}
          <button className="btn btn-ghost" style={{ marginLeft: "auto", padding: 6 }} onClick={() => setError("")}><X size={14} /></button>
        </div>
      )}

      {/* Вкладки */}
      <div style={{ display: "flex", gap: 8, marginTop: 18, borderBottom: "1px solid var(--border)", paddingBottom: 0, flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{
              display: "flex", gap: 8, alignItems: "center", padding: "10px 16px", border: "none", cursor: "pointer",
              fontWeight: 800, fontSize: 14, background: "transparent",
              color: tab === t.id ? "#4F46E5" : "var(--muted)",
              borderBottom: tab === t.id ? "3px solid #4F46E5" : "3px solid transparent",
              marginBottom: -1,
            }}>
            <t.icon size={16} /> {t.label}
            {t.id === "assignments" && assignments.length > 0 && <span className="chip chip-blue">{assignments.length}</span>}
          </button>
        ))}
      </div>

      {/* ===== УЧЕНИКИ ===== */}
      {tab === "students" && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn-primary" onClick={() => { setBulkOpen(!bulkOpen); setCreds(null); }}>
              <Plus size={17} /> Добавить учеников (список ФИО)
            </button>
          </div>

          {bulkOpen && (
            <form onSubmit={addBulk} className="card" style={{ padding: 20, marginTop: 14 }}>
              <h3 style={{ marginTop: 0 }}>Новые ученики</h3>
              <p className="muted small" style={{ marginTop: -6 }}>По одной фамилии и имени в строке. Логины и пароль система сгенерирует сама.</p>
              <textarea value={bulkNames} onChange={(e) => setBulkNames(e.target.value)} rows={6}
                placeholder={"Серсенов Айдар\nЕрланова Мадина\nНурланов Олжас"}
                style={{ width: "100%", fontFamily: "inherit" }} />
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button className="btn btn-primary" disabled={!bulkNames.trim()}><Plus size={16} /> Создать и получить доступы</button>
                <button type="button" className="btn btn-ghost" onClick={() => setBulkOpen(false)}>Отмена</button>
              </div>
            </form>
          )}

          <form onSubmit={addOne} style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <input value={oneName} onChange={(e) => setOneName(e.target.value)} placeholder="ФИО одного ученика"
              style={{ flex: "1 1 260px", maxWidth: 420 }} />
            <button className="btn btn-ghost" disabled={!oneName.trim()}><Plus size={16} /> Добавить одного</button>
          </form>

          {creds && creds.length > 0 && (
            <div className="card" style={{ padding: 20, marginTop: 16, borderColor: "#86EFAC" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h3 style={{ margin: 0 }}>Доступы выданы — отправьте ученикам</h3>
                <div style={{ display: "flex", gap: 8 }}>
                  <a className="btn btn-primary" href={`https://wa.me/?text=${encodeURIComponent(waShareText(creds, cls.name))}`}
                    target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={17} /> Отправить в WhatsApp
                  </a>
                  <button className="btn btn-ghost" onClick={copyCreds}>
                    {copied ? <><Check size={16} /> Скопировано</> : <><Copy size={16} /> Скопировать</>}
                  </button>
                  <button className="btn btn-ghost" onClick={() => setCreds(null)}>Скрыть</button>
                </div>
              </div>
              <div style={{ overflowX: "auto", marginTop: 12 }}>
                <table>
                  <thead><tr><th>ФИО</th><th>Логин</th><th>Пароль</th></tr></thead>
                  <tbody>
                    {creds.map((c, i) => (
                      <tr key={i}>
                        <td><b>{c.fullName}</b></td>
                        <td style={{ fontFamily: "monospace" }}>{c.login}</td>
                        <td style={{ fontFamily: "monospace" }}>{c.password}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="muted small" style={{ marginTop: 8 }}>
                Пароль показывается один раз. Если ученик забыл — кнопка с иконкой ключа в списке учеников выпустит новый.
              </div>
            </div>
          )}

          <div className="card" style={{ padding: 20, marginTop: 16 }}>
            <h3 style={{ marginTop: 0 }}>Ученики класса ({detail.students.length})</h3>
            {detail.students.length === 0 ? (
              <div className="muted small">Пока нет учеников — добавьте список ФИО выше.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table>
                  <thead><tr><th>#</th><th>ФИО</th><th>Логин</th><th>Статус</th><th></th></tr></thead>
                  <tbody>
                    {detail.students.map((s, i) => (
                      <tr key={s.id} style={openStudent?.id === s.id ? { background: "#E0E7FF" } : undefined}>
                        <td className="muted">{i + 1}</td>
                        <td><b>{s.fullName}</b></td>
                        <td style={{ fontFamily: "monospace" }}>{s.login}</td>
                        <td>{s.isActive ? <span className="chip chip-green">Активен</span> : <span className="chip">Отключён</span>}</td>
                        <td style={{ textAlign: "right" }}>
                          <button className="btn btn-ghost" style={{ padding: 6 }} title="Сдачи и оценки"
                            onClick={() => toggleStudentPanel(s)}><ClipboardCheck size={15} /></button>
                          <button className="btn btn-ghost" style={{ padding: 6 }} title="Перевыпустить пароль"
                            onClick={() => resetPassword(s)}><KeyRound size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Панель сдач и оценок по ученику */}
          {openStudent && (
            <div className="card" style={{ padding: 20, marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h3 style={{ margin: 0 }}>Сдачи и оценки · {openStudent.fullName}</h3>
                <button className="btn btn-ghost" onClick={() => { setOpenStudent(null); setSubItems(null); }}>
                  <X size={15} /> Закрыть
                </button>
              </div>
              {subItems === null && <div className="muted small" style={{ marginTop: 12 }}>Загрузка…</div>}
              {subItems?.length === 0 && (
                <div className="muted small" style={{ marginTop: 12 }}>Ученику пока ничего не назначено.</div>
              )}
              {subItems && subItems.length > 0 && (
                <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
                  {subItems.map((it) => (
                    <div key={it.assignmentId}
                      style={{ padding: "12px 14px", border: "1px solid var(--border)", borderRadius: 12, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                      <div style={{ flex: "1 1 230px", minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                          <b className="small">{it.title}</b>
                          {it.score !== null && <span className="chip chip-blue">Оценено: {it.score}</span>}
                        </div>
                        <div className="muted small">{it.sectionTitle} · {WORK_TYPE_RU[it.type] || it.type}</div>
                        <div className="muted small">
                          {it.status === "submitted"
                            ? `Сдано ${it.submittedAt ? new Date(it.submittedAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}`
                            : it.status === "draft" ? "Черновик — не отправлен" : "Не сдано"}
                        </div>
                      </div>
                      {it.status === "submitted" ? (
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", flex: "1 1 300px" }}>
                          <input type="number" min={0} max={10} placeholder="0–10"
                            value={gradeForm[it.assignmentId]?.score ?? ""}
                            onChange={(e) => setGradeForm((m) => ({ ...m, [it.assignmentId]: { score: e.target.value, comment: m[it.assignmentId]?.comment || "" } }))}
                            style={{ width: 76, textAlign: "center" }} />
                          <input placeholder="Комментарий"
                            value={gradeForm[it.assignmentId]?.comment ?? ""}
                            onChange={(e) => setGradeForm((m) => ({ ...m, [it.assignmentId]: { score: m[it.assignmentId]?.score || "", comment: e.target.value } }))}
                            style={{ flex: "1 1 140px", minWidth: 120 }} />
                          <button className="btn btn-primary" disabled={gradeBusy} onClick={() => saveGrade(it)}>
                            {it.score !== null ? "Изменить" : "Оценить"}
                          </button>
                          {it.score !== null && (
                            <button className="btn btn-ghost" style={{ color: "#DC2626", padding: 8 }}
                              onClick={() => removeGrade(it)} title="Снять оценку"><Trash2 size={15} /></button>
                          )}
                        </div>
                      ) : (
                        <span className="chip">Ожидает сдачи</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== РАЗДЕЛЫ И РАБОТЫ ===== */}
      {tab === "sections" && (
        <div style={{ marginTop: 18 }}>
          <form onSubmit={addSection} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input value={newSection} onChange={(e) => setNewSection(e.target.value)}
              placeholder="Название раздела (напр. Механические явления)"
              style={{ flex: "1 1 300px", maxWidth: 520 }} />
            <button className="btn btn-primary" disabled={!newSection.trim()}><Plus size={16} /> Создать раздел</button>
          </form>

          {detail.sections.length === 0 && (
            <div className="card" style={{ padding: 26, marginTop: 16, textAlign: "center" }}>
              <Layers size={32} color="#94A3B8" style={{ margin: "0 auto" }} />
              <p className="muted small" style={{ marginTop: 8 }}>Разделы — темы внутри класса. Создайте первый, затем добавьте в него работы.</p>
            </div>
          )}

          {detail.sections.map((s) => (
            <div key={s.id} className="card" style={{ padding: 20, marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h3 style={{ margin: 0 }}>{s.title}</h3>
                <button className="btn btn-ghost" style={{ padding: 6, color: "#DC2626" }}
                  onClick={() => removeSection(s)} title="Удалить раздел"><Trash2 size={15} /></button>
              </div>

              {s.works.length === 0 && <div className="muted small" style={{ marginTop: 8 }}>В разделе пока нет работ.</div>}

              <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
                {s.works.map((w) => {
                  const isAssigned = assignments.some((a) => a.title === w.title && a.sectionTitle === s.title);
                  return (
                    <div key={w.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", background: "var(--bg, #F5F7FB)", borderRadius: 12, flexWrap: "wrap" }}>
                      <span className={`chip ${w.type === "lab" ? "chip-green" : w.type === "practical" ? "chip-blue" : "chip-amber"}`}>
                        {WORK_TYPE_RU[w.type] || w.type}
                      </span>
                      <div style={{ flex: 1, minWidth: 160 }}>
                        <b style={{ fontSize: 14 }}>{w.title}</b>
                        {w.description && <div className="muted small">{w.description}</div>}
                      </div>
                      {isAssigned && <span className="chip chip-green">Назначено</span>}
                      <button className="btn btn-ghost" style={{ padding: "7px 10px" }} onClick={() => assignWork(w)}>
                        <Send size={15} /> Назначить
                      </button>
                      <button className="btn btn-ghost" style={{ padding: 7, color: "#DC2626" }} onClick={() => removeWork(w)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                <input
                  value={workForms[s.id]?.title || ""}
                  onChange={(e) => setWorkForms((m) => ({ ...m, [s.id]: { title: e.target.value, type: m[s.id]?.type || "practical", description: m[s.id]?.description || "", stages: m[s.id]?.stages || "" } }))}
                  placeholder="Название работы" style={{ flex: "1 1 200px" }} />
                <select
                  value={workForms[s.id]?.type || "practical"}
                  onChange={(e) => setWorkForms((m) => ({ ...m, [s.id]: { title: m[s.id]?.title || "", type: e.target.value, description: m[s.id]?.description || "", stages: m[s.id]?.stages || "" } }))}
                  style={{ width: "auto" }}>
                  <option value="practical">Практическая</option>
                  <option value="lab">Лабораторная</option>
                  <option value="visualization">Визуализация</option>
                </select>
                <button className="btn btn-ghost" onClick={() => addWork(s.id)} disabled={!workForms[s.id]?.title?.trim()}>
                  <Plus size={16} /> Добавить работу
                </button>
                <textarea
                  value={workForms[s.id]?.stages || ""}
                  onChange={(e) => setWorkForms((m) => ({ ...m, [s.id]: { title: m[s.id]?.title || "", type: m[s.id]?.type || "practical", description: m[s.id]?.description || "", stages: e.target.value } }))}
                  rows={3}
                  placeholder={"Этапы работы — по одному в строке (необязательно):\nИзмерить массу образца\nОпределить объём\nРассчитать плотность и сделать вывод"}
                  style={{ flex: "1 1 100%", marginTop: 8, fontFamily: "inherit" }} />
                <div className="muted small" style={{ flex: "1 1 100%" }}>
                  Ученик отмечает этапы — при выполнении всех работа отправится автоматически. Без этапов ученик пришлёт отчёт вручную.
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===== НАЗНАЧЕНИЯ ===== */}
      {tab === "assignments" && (
        <div style={{ marginTop: 18 }}>
          {assignments.length === 0 ? (
            <div className="card" style={{ padding: 26, textAlign: "center" }}>
              <Send size={32} color="#94A3B8" style={{ margin: "0 auto" }} />
              <p className="muted small" style={{ marginTop: 8 }}>
                Назначения появятся во вкладке «Разделы и работы» → кнопка «Назначить».
              </p>
            </div>
          ) : (
            <div className="card" style={{ padding: 20 }}>
              <div style={{ overflowX: "auto" }}>
                <table>
                  <thead>
                    <tr><th>Работа</th><th>Раздел</th><th>Тип</th><th>Сдано</th><th>Оценено</th><th>Срок</th><th></th></tr>
                  </thead>
                  <tbody>
                    {assignments.map((a) => (
                      <tr key={a.id}>
                        <td><b>{a.title}</b>{a.note && <div className="muted small">{a.note}</div>}</td>
                        <td className="small">{a.sectionTitle}</td>
                        <td><span className="chip chip-blue">{WORK_TYPE_RU[a.type] || a.type}</span></td>
                        <td><b>{a.submitted}</b> / {a.total}</td>
                        <td>{a.graded}</td>
                        <td className="small">{a.dueAt ? new Date(a.dueAt).toLocaleDateString("ru-RU") : "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <button className="btn btn-ghost" style={{ padding: 6, color: "#DC2626" }}
                            onClick={() => revokeAssignment(a)} title="Отменить назначение"><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}
