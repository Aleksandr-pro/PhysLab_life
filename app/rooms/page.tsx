"use client";
import Link from "next/link";
import Shell from "@/components/Shell";
import QrCode from "@/components/QrCode";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { makeGroups } from "@/lib/groups";
import { LABS } from "@/lib/data";
import { api } from "@/lib/api";
import { useUser } from "@/lib/useUser";
import { Users, Play, LogIn, RefreshCw } from "lucide-react";

type ClassRow = { id: string; name: string; grade: number | null; subject: string; students?: number };
type Detail = { class: { id: string; name: string }; students: { id: string; fullName: string; login: string }[] };
type RoomState = { code: string; title: string; status: string; participants: { id: string; name: string; joinedAt: string }[] };

export default function Rooms() {
  const { user } = useUser();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classId, setClassId] = useState("");
  const [students, setStudents] = useState<Detail["students"]>([]);
  const [labId, setLabId] = useState(LABS[0]?.id || "");
  const [groupCount, setGroupCount] = useState(4);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [origin, setOrigin] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [session, setSession] = useState("");
  const [joinError, setJoinError] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /* Реальные классы учителя */
  useEffect(() => {
    setOrigin(window.location.origin);
    api<{ classes: ClassRow[] }>("/classes")
      .then(d => { setClasses(d.classes); if (d.classes[0]) setClassId(d.classes[0].id); })
      .catch(e => setError(String(e.message || e)));
  }, []);

  /* Реальные ученики выбранного класса */
  useEffect(() => {
    if (!classId) { setStudents([]); return; }
    api<Detail>(`/classes/${classId}`)
      .then(d => setStudents(d.students || []))
      .catch(e => setError(String(e.message || e)));
  }, [classId]);

  /* Живые участники комнаты: опрос раз в 5 секунд */
  const poll = useCallback((code: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    const tick = () => api<RoomState>(`/rooms/${code}`).then(setRoom).catch(() => {});
    tick();
    pollRef.current = setInterval(tick, 5000);
  }, []);

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  async function createRoom() {
    const cls = classes.find(c => c.id === classId);
    const lab = LABS.find(l => l.id === labId);
    if (!cls) { setError("Сначала создайте класс в кабинете учителя."); return; }
    setBusy(true); setError(""); setStatus("");
    try {
      const d = await api<{ code: string }>("/rooms", {
        method: "POST",
        body: {
          title: `${cls.name} · ${lab ? `№${lab.num} ${lab.title}` : "занятие"}`,
          labId,
          teacherName: user?.fullName || "Учитель",
        },
      });
      setStatus(`Комната ${d.code} создана на сервере.`);
      poll(d.code);
    } catch (e) {
      setError(`Не удалось создать комнату: ${String((e as Error).message || e)}`);
    } finally { setBusy(false); }
  }

  async function joinRoom() {
    setBusy(true); setJoinError(""); setSession("");
    try {
      const d = await api<{ resumeToken: string; name: string }>(`/rooms/${encodeURIComponent(joinCode.toUpperCase())}/join`, {
        method: "POST", body: { name },
      });
      setSession(d.resumeToken);
      if (room?.code === joinCode.toUpperCase()) poll(joinCode.toUpperCase());
    } catch (e) {
      setJoinError(String((e as Error).message || e));
    } finally { setBusy(false); }
  }

  const roster = useMemo(() => students.map(s => s.fullName), [students]);
  const groups = useMemo(() => (roster.length ? makeGroups(roster, Math.max(1, groupCount)) : []), [roster, groupCount]);
  const joinedNames = room?.participants.map(p => p.name) || [];
  const cls = classes.find(c => c.id === classId);

  return (
    <Shell role="teacher">
      <h1>Занятия и комнаты</h1>
      <p className="muted">Создайте занятие по своему реальному классу: ученики подключаются по QR-коду и короткому коду, состав групп собирается из списка класса.</p>

      {!classes.length && !error && <div className="card" style={{ padding: 20, marginTop: 16 }}>Загрузка классов…</div>}
      {!classes.length && error && (
        <div className="card" style={{ padding: 20, marginTop: 16 }}>
          <b>Классы не загрузились:</b> {error}
          <div className="small muted" style={{ marginTop: 6 }}>Нужен вход учителя — <Link href="/login" style={{ color: "#4F46E5", fontWeight: 700 }}>войти</Link>. Классы создаются в <Link href="/teacher" style={{ color: "#4F46E5", fontWeight: 700 }}>кабинете учителя</Link>.</div>
        </div>
      )}

      {!!classes.length && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(320px,100%),1fr))", gap: 16, marginTop: 18 }}>
          {/* Create — только реальные поля */}
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>1 · Создание занятия</h3>
            <label className="label">Класс</label>
            <select className="input" value={classId} onChange={e => setClassId(e.target.value)}>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <label className="label" style={{ marginTop: 12 }}>Лабораторная работа</label>
            <select className="input" value={labId} onChange={e => setLabId(e.target.value)}>
              {LABS.map(l => <option key={l.id} value={l.id}>№{l.num} · {l.title}</option>)}
            </select>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
              <div>
                <label className="label">Групп</label>
                <input type="number" min={1} max={10} className="input" value={groupCount} onChange={e => setGroupCount(Math.min(10, Math.max(1, +e.target.value || 1)))} />
              </div>
              <div>
                <label className="label">Учеников в классе</label>
                <input className="input" value={students.length} readOnly disabled />
              </div>
            </div>
            <div className="card" style={{ padding: 12, marginTop: 12, background: "var(--surface2)" }}>
              <div className="small"><b>Состав групп</b> — из реального списка класса {cls?.name || ""}: {students.length} уч. / {groupCount} групп → <b style={{ color: "#4F46E5" }}>{groups.map(g => g.length).join(" + ") || "—"}</b></div>
            </div>
            <button className="btn btn-primary" style={{ width: "100%", marginTop: 16 }} disabled={busy || !classId} onClick={createRoom}>
              <Play size={18} /> {busy ? "Подождите…" : room ? "Создать новую комнату" : "Создать занятие на сервере"}
            </button>
            {status && <p role="status" className="small" style={{ marginBottom: 0 }}>{status}</p>}
            {error && <p role="alert" className="small" style={{ color: "#DC2626", marginBottom: 0 }}>{error}</p>}
          </div>

          {/* QR / live — реальный код и реальные участники */}
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>2 · Комната для подключения</h3>
            {!room ? (
              <div className="muted small">Комната ещё не создана — после создания здесь появится QR-код и список подключившихся.</div>
            ) : (
              <>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
                  <QrCode value={`${origin}/rooms`} size={170} />
                  <div>
                    <div className="muted small">Короткий код комнаты</div>
                    <div style={{ fontSize: 36, fontWeight: 900, letterSpacing: 3, color: "#4F46E5" }}>{room.code}</div>
                    <div className="small">Ученики: откройте <b>/rooms</b> и введите код</div>
                    <div className="small">Подключено: <b>{room.participants.length}</b> из {students.length || "—"}</div>
                  </div>
                </div>
                <h4 style={{ margin: "18px 0 8px" }}>Участники ({room.participants.length})</h4>
                {room.participants.length ? (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", maxHeight: 110, overflow: "auto" }}>
                    {room.participants.map(p => <span key={p.id} className="chip chip-green">{p.name}</span>)}
                  </div>
                ) : <div className="small muted">Пока никого — QR и код ждут учеников.</div>}

                <h4 style={{ margin: "18px 0 8px" }}>Группы класса {cls?.name || ""}</h4>
                <div style={{ display: "grid", gap: 8 }}>
                  {groups.map((g, i) => (
                    <div key={i} className="card" style={{ padding: 12, background: "var(--surface2)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <b>Группа {i + 1}</b>
                        <span className="small muted">{g.length} уч.</span>
                      </div>
                      <div className="small" style={{ marginTop: 6 }}>{g.join(", ")}</div>
                    </div>
                  ))}
                  {!groups.length && <div className="small muted">В классе пока нет учеников — добавьте их в <Link href={`/teacher/class/${classId}`} style={{ color: "#4F46E5", fontWeight: 700 }}>кабинете</Link>.</div>}
                </div>
                <p className="muted small" style={{ marginTop: 10 }}><RefreshCw size={13} /> Список участников обновляется автоматически каждые 5 секунд.</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Student join — реальное подключение */}
      <div className="card" style={{ padding: 20, marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}><LogIn size={18} /> Подключение ученика</h3>
        <p className="muted small">Ученик открывает эту страницу, вводит код комнаты и имя — подключение без регистрации.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))", gap: 10, marginTop: 12 }}>
          <div><label className="label">Код комнаты</label><input className="input" placeholder="A1B2C3" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} /></div>
          <div><label className="label">Имя ученика</label><input className="input" placeholder="Айдар" value={name} onChange={e => setName(e.target.value)} /></div>
          <div style={{ display: "flex", alignItems: "flex-end" }}><button className="btn btn-primary" style={{ width: "100%" }} disabled={busy || !name.trim() || !joinCode.trim()} onClick={joinRoom}><Users size={16} /> Подключиться</button></div>
        </div>
        {joinError && <p role="alert" className="small" style={{ color: "#DC2626", marginBottom: 0 }}>{joinError}</p>}
        {session && <div className="chip chip-green" style={{ marginTop: 12 }}>Подключено. Идентификатор сессии: <b>{session}</b> — сохраните его для возврата. <Link href="/lab/density" style={{ fontWeight: 800, color: "#4F46E5" }}>В лабораторию</Link></div>}
      </div>
    </Shell>
  );
}
