"use client";

import Shell from "@/components/Shell";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  ArrowLeft, FlaskConical, Target, ListChecks, Sigma,
  CheckCircle2, Circle, RotateCcw, BookOpen, Lightbulb, ClipboardList, Box,
} from "lucide-react";
import { contentForGrade } from "@/lib/content/physics-11";

const RefractScene = dynamic(() => import("@/components/scenes/RefractScene"), {
  ssr: false,
  loading: () => <div style={{ width: "100%", height: "100%", background: "#0B1220" }} />,
});

/** Подпись к модели под текущий отмеченный этап */
const SCENE_CAPTIONS: Record<number, string> = {
  0: "Отметьте этапы — модель соберёт опыт по шагам.",
  1: "Собрана цепь: батарея аккумуляторов, лампочка на подставке и ключ.",
  2: "Перед лампочкой экран с щелью, под ним лист белой бумаги.",
  3: "Цепь замкнута — через щель на бумаге идёт чёткая полоска света.",
  4: "Стеклянная пластинка лежит поперёк полоски под углом к лучу.",
  5: "Контур пластинки и точки A, B, F обведены карандашом.",
  6: "Пластинка снята, цепь разомкнута — чертёж остался на бумаге.",
  7: "Проведена окружность радиусом AB с центром в точке B.",
  8: "Преломлённый луч B–F продлён до точки C на окружности.",
  9: "В точке B восстановлен перпендикуляр к пластинке — нормаль N.",
  10: "Из A и C опущены перпендикуляры AE и DC — измеряйте линейкой.",
  11: "Считаете n = AE / DC — все вычисления в тетради.",
  12: "Три угла падения: результаты должны совпасть в пределах погрешности.",
};

const STORAGE_KEY = "labplatform.phys11.lab5.done";

export default function Lab5Page() {
  const lab = contentForGrade(11)!.chapters[0].labs[0];
  const chapter = contentForGrade(11)!.chapters[0];

  const [done, setDone] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);

  // Восстановление отметок (работает офлайн, хранится на телефоне)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setDone(new Set(JSON.parse(raw) as string[]));
    } catch {}
    setHydrated(true);
  }, []);

  const persist = (next: Set<string>) => {
    setDone(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...next])); } catch {}
  };

  const toggle = (id: string) => {
    const next = new Set(done);
    next.has(id) ? next.delete(id) : next.add(id);
    persist(next);
  };

  const reset = () => {
    if (done.size && !confirm("Сбросить все отметки этапов?")) return;
    persist(new Set());
  };

  const total = lab.stages.length;
  const doneCount = lab.stages.filter((s) => done.has(s.id)).length;
  const phase = hydrated ? Math.max(0, ...[...done].map((id) => Number(id.slice(1)) || 0)) : 0;
  const allDone = doneCount === total;
  const pct = Math.round((doneCount / total) * 100);

  return (
    <Shell role="student">
      <Link href="/learn" className="muted small" style={{display:"inline-flex",gap:6,alignItems:"center",textDecoration:"none"}}>
        <ArrowLeft size={16}/> Обучение · Глава {chapter.num}
      </Link>

      {/* Шапка работы */}
      <div className="card" style={{padding:18,marginTop:10}}>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <span className="chip chip-blue">11 класс</span>
          <span className="chip">Глава {chapter.num} · {chapter.title}</span>
          <span className="chip chip-green"><FlaskConical size={13}/> Лабораторная №{lab.num}</span>
        </div>
        <h1 style={{margin:"12px 0 8",fontSize:24,letterSpacing:-.4,lineHeight:1.25}}>{lab.title}</h1>
        <div style={{display:"flex",gap:8,alignItems:"flex-start",padding:"12px 14px",borderRadius:6,background:"var(--surface2)"}}>
          <Target size={18} color="#4F46E5" style={{flexShrink:0,marginTop:2}}/>
          <div className="small"><b>Цель:</b> {lab.goal}</div>
        </div>
      </div>

      {/* Прогресс (липнет сверху) */}
      <div className="sticky-steps card" style={{padding:"12px 16px",marginTop:14}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}>
          <b className="small" style={{display:"flex",gap:7,alignItems:"center"}}>
            <ListChecks size={16} color="#4F46E5"/> Этапы работы
          </b>
          <span className={`small ${allDone ? "" : "muted"}`} style={{color: allDone ? "#16A34A" : undefined, fontWeight: 700}}>
            {hydrated ? `${doneCount} из ${total}` : "…"}
          </span>
        </div>
        <div className="progress" style={{marginTop:8}}>
          <div style={{width:`${pct}%`}}/>
        </div>
      </div>

      {/* Оборудование */}
      <div className="card" style={{padding:18,marginTop:14}}>
        <b style={{display:"flex",gap:8,alignItems:"center",fontSize:15}}><FlaskConical size={17} color="#EA580C"/> Оборудование</b>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>
          {lab.equipment.map((e) => (<span key={e} className="chip" style={{padding:"8px 12px",fontSize:13}}>{e}</span>))}
        </div>
      </div>

      {/* Визуальная модель опыта — реальные объекты, поэтапно */}
      <div className="card" style={{ padding: 14, marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <b style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 15 }}><Box size={17} color="#4F46E5"/> Визуальная модель опыта</b>
          <span className="chip chip-blue">обновляется по этапам</span>
        </div>
        <div style={{ height: "clamp(240px, 44vw, 340px)", marginTop: 10, borderRadius: 6, overflow: "hidden", border: "1px solid var(--border)" }}>
          <RefractScene phase={phase}/>
        </div>
        <p className="muted small" style={{ margin: "8px 0 0" }}>{hydrated ? (SCENE_CAPTIONS[Math.min(phase, 12)] ?? SCENE_CAPTIONS[0]) : "…"}</p>
      </div>

      {/* Ход работы */}
      <h2 style={{margin:"22px 0 10",fontSize:19,display:"flex",gap:8,alignItems:"center"}}>
        <ListChecks size={19} color="#4F46E5"/> Ход работы
      </h2>
      <div style={{display:"grid",gap:10}}>
        {lab.stages.map((s, i) => {
          const isDone = done.has(s.id);
          return (
            <button key={s.id} onClick={() => toggle(s.id)}
              className="card"
              style={{
                padding:16,textAlign:"left",cursor:"pointer",display:"flex",gap:13,alignItems:"flex-start",
                borderColor: isDone ? "#16A34A" : "var(--border)",
                background: isDone ? "#F0FDF4" : "var(--surface)",
                color:"var(--text)",width:"100%",
              }}>
              <span style={{
                width:26,height:26,borderRadius:999,flexShrink:0,marginTop:1,
                border: isDone ? "none" : "2px solid var(--border)",
                background: isDone ? "#16A34A" : "transparent",
                color:"#fff",display:"grid",placeItems:"center",
              }}>
                {isDone ? <CheckCircle2 size={16}/> : <span className="small muted" style={{fontWeight:800}}>{i + 1}</span>}
              </span>
              <span style={{minWidth:0}}>
                <b style={{fontSize:15,lineHeight:1.35,display:"block"}}>{i + 1}. {s.title}</b>
                <span className="muted small" style={{display:"block",marginTop:5,lineHeight:1.6}}>{s.text}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Формулы */}
      <h2 style={{margin:"22px 0 10",fontSize:19,display:"flex",gap:8,alignItems:"center"}}>
        <Sigma size={19} color="#4F46E5"/> Формулы
      </h2>
      <div style={{display:"grid",gap:10}}>
        {lab.formulas.map((f) => (
          <div key={f.expr} className="card" style={{padding:16}}>
            <div style={{fontSize:19,fontWeight:900,color:"#4F46E5",fontFamily:"ui-monospace,monospace",wordBreak:"break-word"}}>{f.expr}</div>
            <div style={{display:"grid",gap:5,marginTop:10}}>
              {f.vars.map(([sym, desc]) => (
                <div key={sym} className="small" style={{display:"flex",gap:8}}>
                  <b style={{fontFamily:"ui-monospace,monospace",minWidth:52}}>{sym}</b>
                  <span className="muted">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Дополнительные задания */}
      <h2 style={{margin:"22px 0 10",fontSize:19,display:"flex",gap:8,alignItems:"center"}}>
        <Lightbulb size={19} color="#F59E0B"/> Дополнительные задания
      </h2>
      <div style={{display:"grid",gap:10}}>
        {lab.extras.map((x) => (
          <div key={x.id} className="card" style={{padding:16}}>
            <b style={{fontSize:15,display:"flex",gap:8,alignItems:"center"}}><Lightbulb size={16} color="#F59E0B"/> {x.title}</b>
            <p className="muted small" style={{margin:"8px 0 0",lineHeight:1.65}}>{x.text}</p>
          </div>
        ))}
      </div>

      {/* Отчёт */}
      <h2 style={{margin:"22px 0 10",fontSize:19,display:"flex",gap:8,alignItems:"center"}}>
        <ClipboardList size={19} color="#4F46E5"/> Структура отчёта
      </h2>
      <div className="card" style={{padding:16}}>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          {lab.report.map((r) => (<span key={r} className="chip" style={{padding:"8px 12px",fontSize:13}}>{r}</span>))}
        </div>
        <div style={{display:"flex",gap:8,alignItems:"flex-start",marginTop:14,padding:"12px 14px",borderRadius:6,background:"#E0E7FF",border:"1px solid #C7D2FE"}}>
          <BookOpen size={17} color="#4F46E5" style={{flexShrink:0,marginTop:1}}/>
          <div className="small" style={{color:"#1E40AF"}}>{lab.note}</div>
        </div>
      </div>

      {/* Нижняя панель прогресса */}
      <div className="sticky-actions">
        <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:8,padding:"10px 14px",display:"flex",gap:12,alignItems:"center",boxShadow:"0 10px 34px rgba(15,23,42,.16)"}}>
          <div style={{flex:1,minWidth:0}}>
            <div className="small" style={{fontWeight:800,color: allDone ? "#16A34A" : "var(--text)"}}>
              {allDone ? "Все этапы отмечены" : `Выполнено ${doneCount} из ${total}`}
            </div>
            <div className="progress" style={{marginTop:6,height:6}}>
              <div style={{width:`${pct}%`}}/>
            </div>
          </div>
          <button className="btn btn-ghost" onClick={reset} title="Сбросить отметки"
            style={{padding:10,flexShrink:0}} disabled={!hydrated || done.size === 0}>
            <RotateCcw size={17}/>
          </button>
        </div>
      </div>

      <div style={{height:70}}/>
    </Shell>
  );
}
