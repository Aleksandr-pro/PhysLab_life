"use client";
import Shell from "@/components/Shell";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import {
  CheckCircle2, FlaskConical, PenLine, Eye, Clock,
  ArrowLeft, Send, FlaskConical as LabIcon, Award,
} from "lucide-react";
import { api, WORK_TYPE_RU } from "@/lib/api";
import { useUser } from "@/lib/useUser";
import SceneBand from "@/components/scenes/SceneBand";

type Stage = { id: string; title: string; text?: string };
type Payload = { stages?: Record<string, boolean>; report?: string };
type Detail = {
  assignment: { id: string; note: string | null; dueAt: string | null; assignedAt: string };
  work: {
    title: string; type: string; description: string | null;
    labId: string | null; sectionTitle: string;
    content: { stages?: Stage[] };
  };
  submission: { id: string; status: string; payload: Payload; submittedAt: string | null } | null;
  grade: { score: number; comment: string | null } | null;
  readFlag: number;
};

const typeIcon = (t: string, size = 20) =>
  t === "lab" ? <FlaskConical size={size}/> : t === "visualization" ? <Eye size={size}/> : <PenLine size={size}/>;

export default function StudentWork({ params }: { params: Promise<{ id: string }> }) {
  const { id: aid } = use(params);
  const { user } = useUser("student");

  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<Payload>({});
  const [mode, setMode] = useState<"edit" | "done">("edit");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);

  const payloadRef = useRef<Payload>({});
  payloadRef.current = payload;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readMarked = useRef(false);

  const stages: Stage[] = Array.isArray(data?.work.content?.stages) ? data!.work.content.stages! : [];

  // Загрузка работы + отметка «прочитано»
  useEffect(() => {
    api<Detail>(`/student/assignments/${aid}`)
      .then((d) => {
        setData(d);
        if (d.submission?.status === "submitted") {
          setMode("done");
          setPayload(d.submission.payload || {});
        } else if (d.submission) {
          setPayload(d.submission.payload || {});
        }
        if (!d.readFlag && !readMarked.current) {
          readMarked.current = true;
          api(`/assignments/${aid}/read`, { method: "POST" }).catch(() => {});
        }
      })
      .catch((e) => setError(e.message || "Не удалось загрузить работу"));
  }, [aid]);

  const persist = (submit: boolean) =>
    api<{ status: string }>("/submissions", {
      method: "POST",
      body: { assignmentId: aid, payload: payloadRef.current, submit },
    });

  // Автосейв черновика (debounce) — только пока работа не отправлена
  useEffect(() => {
    if (!data || mode !== "edit") return;
    const isDirty = Object.keys(payload).length > 0;
    if (!isDirty) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSaving(true);
      persist(false)
        .then(() => setSavedAt(new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })))
        .catch(() => {})
        .finally(() => setSaving(false));
    }, 1200);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [payload, mode, data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Автоотправка: все этапы отмечены → работа уходит учителю
  useEffect(() => {
    if (!data || mode !== "edit" || stages.length === 0) return;
    const allDone = stages.every((s) => payload.stages?.[s.id]);
    if (!allDone) return;
    if (timer.current) clearTimeout(timer.current);
    setSaving(true);
    persist(true)
      .then(() => {
        setMode("done");
        setJustSubmitted(true);
        setSavedAt(null);
      })
      .catch(() => {})
      .finally(() => setSaving(false));
  }, [payload, mode, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleStage = (sid: string) => {
    if (mode !== "edit") return;
    setPayload((p) => ({ ...p, stages: { ...(p.stages || {}), [sid]: !(p.stages || {})[sid] } }));
  };

  const manualSubmit = () => {
    if (timer.current) clearTimeout(timer.current);
    setSaving(true);
    persist(true)
      .then(() => { setMode("done"); setJustSubmitted(true); setSavedAt(null); })
      .catch((e) => setError(e.message || "Не удалось отправить"))
      .finally(() => setSaving(false));
  };

  if (error) {
    return (
      <Shell role="student">
        <div className="card" style={{padding:24,textAlign:"center"}}>
          <p>{error}</p>
          <Link href="/student" className="btn btn-ghost">← К назначениям</Link>
        </div>
      </Shell>
    );
  }
  if (!data || !user) {
    return <Shell role="student"><div className="muted">Загрузка…</div></Shell>;
  }

  const { work, assignment, grade } = data;
  const doneCount = stages.filter((s) => payload.stages?.[s.id]).length;
  const isSubmitted = mode === "done";
  const report = payload.report || "";

  /* ---------- Уже отправлено / результат ---------- */
  if (isSubmitted) {
    return (
      <Shell role="student">
        <Link href="/student" className="muted small" style={{display:"inline-flex",gap:6,alignItems:"center",textDecoration:"none"}}>
          <ArrowLeft size={16}/> Назначения
        </Link>

        {justSubmitted && (
          <div className="lab-dark" style={{padding:"36px 24px",marginTop:16,textAlign:"center"}}>
            <CheckCircle2 size={54} style={{color:"#16A34A",margin:"0 auto 12"}}/>
            <h2 style={{margin:"0 0 6"}}>Работа отправлена!</h2>
            <p className="muted" style={{margin:0}}>Учитель проверит её и поставит оценку.</p>
          </div>
        )}

        <div className="card" style={{padding:20,marginTop:16}}>
          <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
            <span style={{width:44,height:44,borderRadius:12,background:"#EFF6FF",color:"#2563EB",display:"grid",placeItems:"center"}}>
              {typeIcon(work.type)}
            </span>
            <div>
              <h2 style={{margin:0,fontSize:19}}>{work.title}</h2>
              <div className="muted small">{work.sectionTitle} · {WORK_TYPE_RU[work.type]}</div>
            </div>
            <span className="chip chip-green" style={{marginLeft:"auto"}}><CheckCircle2 size={13}/> Сдано</span>
          </div>

          {stages.length > 0 && (
            <div style={{marginTop:16,display:"grid",gap:8}}>
              {stages.map((s, i) => (
                <div key={s.id} style={{display:"flex",gap:10,alignItems:"flex-start",padding:"10px 12px",borderRadius:12,background:"var(--surface)",border:"1px solid var(--border)"}}>
                  <CheckCircle2 size={18} style={{color:"#16A34A",flexShrink:0,marginTop:2}}/>
                  <div><b className="small">Этап {i + 1}. {s.title}</b>{s.text && <div className="muted small">{s.text}</div>}</div>
                </div>
              ))}
            </div>
          )}
          {report && (
            <div style={{marginTop:14}}>
              <div className="muted small">Отчёт</div>
              <p style={{margin:"4px 0 0",whiteSpace:"pre-wrap"}}>{report}</p>
            </div>
          )}
          <div className="muted small" style={{marginTop:14}}>
            {data.submission?.submittedAt &&
              `Отправлено: ${new Date(data.submission.submittedAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`}
          </div>
        </div>

        {grade ? (
          <div className="card" style={{padding:24,marginTop:16,display:"flex",gap:18,alignItems:"center"}}>
            <span style={{width:64,height:64,borderRadius:999,background:"#EFF6FF",color:"#2563EB",display:"grid",placeItems:"center",fontSize:26,fontWeight:900}}>
              {grade.score}
            </span>
            <div>
              <div style={{fontWeight:800,display:"flex",gap:8,alignItems:"center"}}><Award size={18}/> Оценка учителя</div>
              {grade.comment && <div className="muted small" style={{marginTop:4}}>{grade.comment}</div>}
            </div>
          </div>
        ) : (
          <div className="card" style={{padding:18,marginTop:16}}>
            <div className="muted small">Оценки пока нет — она появится здесь и в разделе «Результаты».</div>
          </div>
        )}

        <div style={{display:"flex",gap:10,marginTop:18,flexWrap:"wrap"}}>
          <Link href="/student" className="btn btn-primary">К назначениям</Link>
          <Link href="/results" className="btn btn-ghost">Результаты</Link>
        </div>
      </Shell>
    );
  }

  /* ---------- Рабочее пространство (редактирование) ---------- */
  const allDone = stages.length > 0 && stages.every((s) => payload.stages?.[s.id]);

  return (
    <Shell role="student">
      <Link href="/student" className="muted small" style={{display:"inline-flex",gap:6,alignItems:"center",textDecoration:"none"}}>
        <ArrowLeft size={16}/> Назначения
      </Link>

      {/* Шапка работы */}
      <div className="card" style={{padding:0,overflow:"hidden",marginTop:12}}>
        {/* 3D-сцена лаборатории по типу работы */}
        <div style={{position:"relative",height:"clamp(160px,26vw,230px)"}}>
          <SceneBand variant={work.type === "lab" ? "lab" : work.type === "visualization" ? "visualization" : "practical"} />
          <div style={{position:"absolute",top:12,left:12,display:"flex",gap:8,flexWrap:"wrap"}}>
            <span className="chip chip-blue" style={{background:"rgba(255,255,255,.9)",backdropFilter:"blur(6px)"}}>
              {typeIcon(work.type, 13)} {WORK_TYPE_RU[work.type]}
            </span>
            <span className="chip" style={{background:"rgba(15,23,42,.62)",color:"#E2E8F0",borderColor:"rgba(255,255,255,.16)",backdropFilter:"blur(6px)"}}>
              {work.sectionTitle}
            </span>
          </div>
        </div>
        <div style={{padding:18}}>
        <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
          <span style={{width:44,height:44,borderRadius:12,background:"#EFF6FF",color:"#2563EB",display:"grid",placeItems:"center",flexShrink:0}}>
            {typeIcon(work.type)}
          </span>
          <div style={{minWidth:0,flex:"1 1 200px"}}>
            <div className="muted small">{work.sectionTitle} · {WORK_TYPE_RU[work.type]}</div>
            <h2 style={{margin:"2px 0 0",fontSize:20}}>{work.title}</h2>
          </div>
          <span className="chip chip-amber">В работе</span>
        </div>
        {assignment.note && <div className="muted small" style={{marginTop:10}}>Заметка учителя: {assignment.note}</div>}
        {assignment.dueAt && (
          <div className="muted small" style={{marginTop:6,display:"flex",gap:6,alignItems:"center"}}>
            <Clock size={14}/> Сдать до {new Date(assignment.dueAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
          </div>
        )}
        {work.description && <p style={{margin:"10px 0 0"}} className="small">{work.description}</p>}
        {work.labId && (
          <Link href={work.labId === "density" ? "/lab/density" : "/lab"} className="btn btn-cyan" style={{marginTop:12}}>
            <LabIcon size={16}/> Открыть лабораторию
          </Link>
        )}
        </div>
      </div>

      {/* Прогресс по этапам */}
      {stages.length > 0 && (
        <div style={{marginTop:16}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <b>Этапы работы</b>
            <span className="muted small">{doneCount} из {stages.length}</span>
          </div>
          <div className="progress" style={{marginTop:8}}>
            <div style={{width:`${Math.round((doneCount / stages.length) * 100)}%`}}/>
          </div>
        </div>
      )}

      {/* Этапы */}
      {stages.length > 0 && (
        <div style={{display:"grid",gap:10,marginTop:14}}>
          {stages.map((s, i) => {
            const checked = !!payload.stages?.[s.id];
            return (
              <button
                key={s.id}
                onClick={() => toggleStage(s.id)}
                className="card"
                style={{
                  padding:16,textAlign:"left",cursor:"pointer",display:"flex",gap:14,alignItems:"flex-start",
                  borderColor: checked ? "#16A34A" : "var(--border)",
                  background: checked ? "#F0FDF4" : "var(--surface)",
                }}
              >
                <span style={{
                  width:26,height:26,borderRadius:999,flexShrink:0,marginTop:1,
                  border:checked?"none":"2px solid var(--border)",
                  background:checked?"#16A34A":"transparent",
                  color:"#fff",display:"grid",placeItems:"center",
                }}>
                  {checked && <CheckCircle2 size={16}/>}
                </span>
                <span>
                  <b style={{fontSize:15}}>Этап {i + 1}. {s.title}</b>
                  {s.text && <span className="muted small" style={{display:"block",marginTop:4}}>{s.text}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Отчёт — либо без этапов, либо дополнение */}
      <div className="card" style={{padding:18,marginTop:16}}>
        <b>{stages.length > 0 ? "Отчёт (необязательно)" : "Отчёт по работе"}</b>
        <p className="muted small" style={{margin:"6px 0 10"}}>
          {stages.length > 0
            ? "Заметки, результаты измерений, вывод — что считаешь нужным."
            : "Опиши, что сделал, какие получил результаты и какой вывод. Когда закончишь — отправь работу."}
        </p>
        <textarea
          value={report}
          onChange={(e) => setPayload((p) => ({ ...p, report: e.target.value }))}
          placeholder={stages.length > 0 ? "Например: масса 27 г, объём 10 см³, плотность 2,7 г/см³…" : "Например: провёл измерение… вывод…"}
          rows={5}
          style={{width:"100%",borderRadius:12,border:"1px solid var(--border)",background:"var(--surface)",color:"var(--text)",padding:"12px 14px",font:"inherit",resize:"vertical"}}
        />
        <div className="muted small" style={{marginTop:6,minHeight:16}}>
          {saving ? "Сохранение…" : savedAt ? `Черновик сохранён в ${savedAt}` : ""}
        </div>
      </div>

      {/* Нижняя панель действий */}
      <div style={{
        position:"sticky",bottom:12,marginTop:18,display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",
        background:"var(--surface)",border:"1px solid var(--border)",borderRadius:16,padding:"12px 14px",
        boxShadow:"0 8px 30px rgba(0,0,0,.12)",
      }}>
        {stages.length > 0 ? (
          <>
            <span className="muted small" style={{flex:"1 1 140px"}}>
              {allDone ? "Все этапы выполнены — отправляем…" : `Отметьте все этапы (${doneCount}/${stages.length})`}
            </span>
            <button
              className="btn btn-primary"
              disabled={!allDone || saving}
              onClick={manualSubmit}
              style={{opacity: allDone ? 1 : 0.5}}
            >
              <Send size={16}/> {saving ? "Отправка…" : "Отправить"}
            </button>
          </>
        ) : (
          <>
            <span className="muted small" style={{flex:"1 1 140px"}}>
              {report.trim().length >= 10 ? "Работа готова к отправке" : "Заполни отчёт (минимум 10 символов)"}
            </span>
            <button
              className="btn btn-primary"
              disabled={report.trim().length < 10 || saving}
              onClick={manualSubmit}
              style={{opacity: report.trim().length >= 10 ? 1 : 0.5}}
            >
              <Send size={16}/> {saving ? "Отправка…" : "Отправить работу"}
            </button>
          </>
        )}
      </div>
    </Shell>
  );
}
