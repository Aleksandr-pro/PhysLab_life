"use client";
import Shell from "@/components/Shell";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Award, CheckCircle2, TrendingUp, ArrowRight } from "lucide-react";
import { api, WORK_TYPE_RU } from "@/lib/api";
import { useUser } from "@/lib/useUser";

type Grade = {
  score: number; comment: string | null; gradedAt: string;
  title: string; type: string; sectionTitle: string; submittedAt: string | null;
};

export default function Results() {
  const { user } = useUser();
  const [grades, setGrades] = useState<Grade[] | null>(null);

  useEffect(() => {
    if (user?.role !== "student") return;
    api<{ grades: Grade[] }>("/student/grades")
      .then((d) => setGrades(d.grades))
      .catch(() => setGrades([]));
  }, [user]);

  if (!user) return <Shell role="student"><div className="muted">Загрузка…</div></Shell>;

  /* Учитель/админ: оценки смотрятся в кабинете класса */
  if (user.role !== "student") {
    return (
      <Shell role="teacher">
        <h1 style={{marginTop:0}}>Результаты</h1>
        <div className="card" style={{padding:24}}>
          <p className="muted" style={{marginTop:0}}>
            Оценки учеников — в кабинете класса: открой класс, вкладка «Ученики», выбери ученика.
          </p>
          <Link href="/teacher" className="btn btn-primary">К моим классам <ArrowRight size={16}/></Link>
        </div>
      </Shell>
    );
  }

  const avg = grades && grades.length
    ? (grades.reduce((s, g) => s + g.score, 0) / grades.length).toFixed(1)
    : null;

  return (
    <Shell role="student">
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
        <div>
          <div className="muted small">Твои оценки</div>
          <h1 style={{margin:"4px 0",fontSize:30,letterSpacing:-.5}}>Результаты</h1>
        </div>
        {avg && (
          <span className="chip chip-blue"><TrendingUp size={14}/> Средний балл: {avg}</span>
        )}
      </div>

      {grades === null && <div className="muted" style={{marginTop:24}}>Загрузка…</div>}

      {grades !== null && grades.length === 0 && (
        <div className="card" style={{padding:28,marginTop:20,textAlign:"center"}}>
          <Award size={36} className="muted" style={{margin:"0 auto 10"}}/>
          <h3 style={{margin:"0 0 6"}}>Оценок пока нет</h3>
          <p className="muted small" style={{margin:"0 0 14"}}>Сдай первую работу — и результат появится здесь.</p>
          <Link href="/student" className="btn btn-primary">К назначениям</Link>
        </div>
      )}

      {grades !== null && grades.length > 0 && (
        <div style={{display:"grid",gap:12,marginTop:18}}>
          {grades.map((g, i) => (
            <div key={i} className="card" style={{padding:16,display:"flex",gap:16,alignItems:"center",flexWrap:"wrap"}}>
              <span style={{
                width:56,height:56,borderRadius:999,flexShrink:0,display:"grid",placeItems:"center",
                fontSize:22,fontWeight:900,
                background:g.score>=8?"#F0FDF4":g.score>=5?"#EFF6FF":"#FEF2F2",
                color:g.score>=8?"#16A34A":g.score>=5?"#2563EB":"#DC2626",
              }}>
                {g.score}
              </span>
              <div style={{flex:"1 1 220px",minWidth:0}}>
                <b>{g.title}</b>
                <div className="muted small" style={{marginTop:3}}>
                  {g.sectionTitle} · {WORK_TYPE_RU[g.type] || g.type}
                  {g.submittedAt && ` · сдано ${new Date(g.submittedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}`}
                </div>
                {g.comment && <div className="small" style={{marginTop:5,display:"flex",gap:6,alignItems:"flex-start"}}><CheckCircle2 size={14} style={{color:"#16A34A",flexShrink:0,marginTop:2}}/>{g.comment}</div>}
              </div>
              <span className="muted small">{new Date(g.gradedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</span>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
