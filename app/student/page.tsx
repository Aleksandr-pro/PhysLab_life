"use client";
import Shell from "@/components/Shell";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PenLine, FlaskConical, Eye, Clock, CheckCircle2, Bell, Play, BookOpen, ArrowRight } from "lucide-react";
import { api, WORK_TYPE_RU } from "@/lib/api";
import { useUser } from "@/lib/useUser";

type FeedItem = {
  id: string; title: string; type: string; labId: string | null;
  sectionTitle: string; note: string | null; dueAt: string | null;
  readFlag: number; submissionStatus: string | null; score: number | null;
};

const typeIcon = (t: string) => t === "lab" ? <FlaskConical size={18}/> : t === "visualization" ? <Eye size={18}/> : <PenLine size={18}/>;
const fmtDate = (d: string | null) => d ? new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) : null;

function statusChip(it: FeedItem) {
  if (it.score !== null) return <span className="chip chip-blue">Оценено: {it.score}</span>;
  if (it.submissionStatus === "submitted") return <span className="chip chip-green"><CheckCircle2 size={13}/> Сдано</span>;
  if (it.submissionStatus === "draft") return <span className="chip chip-amber">В работе</span>;
  if (!it.readFlag) return <span className="chip chip-blue">Новое</span>;
  return <span className="chip">Назначено</span>;
}

export default function Student() {
  const { user } = useUser("student");
  const [items, setItems] = useState<FeedItem[] | null>(null);

  useEffect(() => {
    api<{ assignments: FeedItem[] }>("/student/assignments")
      .then((d) => setItems(d.assignments))
      .catch(() => setItems([]));
  }, []);

  const unread = (items || []).filter((i) => !i.readFlag && i.submissionStatus === null && i.score === null).length;
  const active = (items || []).filter((i) => i.submissionStatus !== "submitted" || i.score === null);
  const firstName = user?.fullName.split(" ")[0] || "";

  return (
    <Shell role="student">
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
        <div>
          <div className="muted small">Добрый день,</div>
          <h1 style={{margin:"4px 0",fontSize:30,letterSpacing:-.5}}>{firstName} 👋</h1>
          <div className="muted small">Пространство ученика · {user?.login}</div>
        </div>
        {unread > 0 && <span className="chip chip-blue"><Bell size={14}/> Назначено: {unread}</span>}
      </div>

      {items === null && <div className="muted" style={{marginTop:24}}>Загрузка назначений…</div>}

      {items && items.length === 0 && (
        <div className="card" style={{padding:28,marginTop:20,textAlign:"center"}}>
          <CheckCircle2 size={36} className="muted" style={{margin:"0 auto 10"}}/>
          <h3 style={{margin:"0 0 6"}}>Пока нет назначений</h3>
          <p className="muted small" style={{margin:0}}>Как только учитель назначит работу — она появится здесь.</p>
        </div>
      )}

      {items && items.length > 0 && (
        <>
          {unread > 0 && (
            <div className="lab-dark" style={{padding:18,marginTop:18,display:"flex",gap:14,alignItems:"center",flexWrap:"wrap"}}>
              <span className="chip chip-blue"><Bell size={14}/> Вам назначено</span>
              <b style={{fontSize:17}}>{unread} {unread === 1 ? "новая работа" : unread < 5 ? "новые работы" : "новых работ"}</b>
              <span className="muted small">Откройте работу — и она сразу начнётся</span>
            </div>
          )}

          <h2 style={{margin:"26px 0 10",fontSize:18}}>Назначения</h2>
          <div style={{display:"grid",gap:12}}>
            {items.map((it) => (
              <div key={it.id} className="card" style={{padding:16,display:"flex",gap:14,alignItems:"center",flexWrap:"wrap"}}>
                <span style={{width:42,height:42,borderRadius:12,background:"#EFF6FF",color:"#2563EB",display:"grid",placeItems:"center",flexShrink:0}}>
                  {typeIcon(it.type)}
                </span>
                <div style={{flex:"1 1 220px",minWidth:0}}>
                  <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                    <b style={{fontSize:15}}>{it.title}</b>
                    {statusChip(it)}
                  </div>
                  <div className="muted small" style={{marginTop:3}}>
                    {it.sectionTitle} · {WORK_TYPE_RU[it.type] || it.type}
                    {it.note ? ` · ${it.note}` : ""}
                  </div>
                  {it.dueAt && <div className="muted small" style={{display:"flex",gap:5,alignItems:"center",marginTop:3}}><Clock size={13}/> Сдать до {fmtDate(it.dueAt)}</div>}
                </div>
                <Link href={`/student/work/${it.id}`} className="btn btn-primary" style={{flexShrink:0}}>
                  {it.submissionStatus === "submitted" ? "Открыть" : "Начать"} <ArrowRight size={16}/>
                </Link>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,marginTop:24}}>
        <div className="card" style={{padding:20}}>
          <div className="muted small">Практика</div>
          <h3 style={{margin:"8px 0"}}>Виртуальная лаборатория</h3>
          <p className="muted small">Проводи опыты в 3D-сцене: измеряй, считай, делай выводы.</p>
          <Link href="/lab" className="btn btn-cyan" style={{width:"100%",marginTop:12}}><Play size={16}/> Открыть лабораторию</Link>
        </div>
        <div className="card" style={{padding:20}}>
          <div className="muted small">Теория</div>
          <h3 style={{margin:"8px 0"}}>Обучение</h3>
          <p className="muted small">Конспекты, формулы и разборы по темам раздела.</p>
          <Link href="/learn" className="btn btn-ghost" style={{width:"100%",marginTop:12}}><BookOpen size={16}/> К материалам</Link>
        </div>
      </div>
    </Shell>
  );
}
