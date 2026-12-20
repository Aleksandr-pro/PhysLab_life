"use client";
import Shell from "@/components/Shell";
import { useMemo, useState } from "react";
import { GRADES, FORMULAS, LABS } from "@/lib/data";
import { contentForGrade } from "@/lib/content/physics-11";
import Link from "next/link";
import { BookOpen, Sigma, FlaskConical, ArrowRight, CheckCircle2, Sparkles } from "lucide-react";

export default function Learn() {
  const [grade, setGrade] = useState(11);
  const content = useMemo(() => contentForGrade(grade), [grade]);
  const chapter = content?.chapters[0] ?? null;
  const [topicId, setTopicId] = useState<string>("t1");
  const topic = chapter?.theory.find((t) => t.id === topicId) ?? chapter?.theory[0] ?? null;
  const gradeLabs = LABS.filter((l) => l.grade === grade);

  return (
    <Shell role="student">
      <h1 style={{fontSize:30,letterSpacing:-.5,margin:"4px 0"}}>Обучение</h1>
      <p className="muted">Физика → Класс → Глава → Тема. Реальный контент, без заглушек.</p>

      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14}}>
        {GRADES.map((g) => {
          const active = grade === g;
          const ready = !!contentForGrade(g);
          return (
            <button key={g} onClick={() => { setGrade(g); setTopicId("t1"); }}
              className="btn"
              style={{
                background: active ? "#2563EB" : "var(--surface)",
                color: active ? "#fff" : "var(--text)",
                border: "1px solid var(--border)",
                position: "relative",
                opacity: ready ? 1 : 0.75,
              }}>
              {g} класс
              {ready && <span style={{width:7,height:7,borderRadius:999,background:active?"#4ADE80":"#16A34A",display:"inline-block"}}/>}
            </button>
          );
        })}
      </div>

      {!content && (
        <div className="card" style={{padding:28,marginTop:20,textAlign:"center"}}>
          <Sparkles size={34} className="muted" style={{margin:"0 auto 10"}}/>
          <h3 style={{margin:"0 0 6"}}>{grade} класс — контент готовится</h3>
          <p className="muted small" style={{margin:"0 auto 16",maxWidth:420,lineHeight:1.6}}>
            Мы добавляем разделы постепенно и только реальные. Первый готовый класс — <b>11 класс, глава 7 «Явление преломления света»</b> с лабораторной работой №5.
          </p>
          <button className="btn btn-primary" onClick={() => { setGrade(11); setTopicId("t1"); }}>
            Открыть 11 класс <ArrowRight size={16}/>
          </button>
        </div>
      )}

      {content && chapter && (
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16,marginTop:16}}>
          <div style={{display:"grid",gap:16,alignContent:"start"}}>
            <div className="card" style={{padding:20}}>
              <span className="chip chip-blue"><BookOpen size={14}/> Глава {chapter.num}</span>
              <h2 style={{margin:"10px 0 14",fontSize:22}}>{chapter.title}</h2>
              <div style={{display:"grid",gap:8}}>
                {chapter.theory.map((t, i) => {
                  const active = topic?.id === t.id;
                  return (
                    <button key={t.id} onClick={() => setTopicId(t.id)}
                      style={{
                        textAlign:"left",padding:"12px 14px",borderRadius:12,
                        border:`1px solid ${active ? "#2563EB" : "var(--border)"}`,
                        background: active ? "#EFF6FF" : "var(--surface)",
                        fontWeight:700,display:"flex",gap:10,alignItems:"center",
                        color:"var(--text)",
                      }}>
                      <span className="muted small">{i + 1}.</span>
                      <span style={{flex:1}}>{t.title}</span>
                      {active && <CheckCircle2 size={16} color="#2563EB"/>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="card" style={{padding:20}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                <span className="chip chip-green"><FlaskConical size={14}/> Лабораторная работа №{chapter.labs[0]?.num}</span>
                <span className="muted small">11 класс</span>
              </div>
              <h3 style={{margin:"10px 0 6"}}>{chapter.labs[0]?.title}</h3>
              <p className="muted small" style={{lineHeight:1.6,marginTop:0}}>
                Сборка цепи, чертёж по точкам A, B, C, D, E, F, расчёт n = AE / DC по трём углам падения.
              </p>
              <Link href={`/learn/11/7/${chapter.labs[0]?.id}`} className="btn btn-primary" style={{width:"100%"}}>
                Открыть работу <ArrowRight size={16}/>
              </Link>
            </div>
          </div>

          <div style={{display:"grid",gap:16,alignContent:"start"}}>
            {topic && (
              <div className="card" style={{padding:20}}>
                <span className="chip chip-blue"><BookOpen size={14}/> Тема</span>
                <h2 style={{margin:"10px 0",fontSize:22}}>{topic.title}</h2>
                <div style={{display:"grid",gap:10}}>
                  {topic.paragraphs.map((p, i) => (
                    <p key={i} className="small" style={{margin:0,lineHeight:1.7}}>{p}</p>
                  ))}
                </div>
                {topic.formulas && topic.formulas.length > 0 && (
                  <div style={{display:"grid",gap:10,marginTop:14}}>
                    {topic.formulas.map((f) => (
                      <div key={f.expr} className="card" style={{padding:14,background:"var(--surface2)"}}>
                        <div style={{fontSize:19,fontWeight:900,color:"#2563EB",fontFamily:"ui-monospace,monospace"}}>{f.expr}</div>
                        <div className="small muted" style={{marginTop:5}}>{f.note}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="card" style={{padding:20}}>
              <span className="chip"><Sigma size={14}/> Справочник формул</span>
              <div style={{display:"grid",gap:12,marginTop:12}}>
                {FORMULAS.map((f) => (
                  <div key={f.f} style={{borderBottom:"1px solid var(--border)",paddingBottom:12}}>
                    <div style={{fontSize:19,fontWeight:900,color:"#2563EB"}}>{f.f} <span className="small muted">· {f.name}</span></div>
                    <div className="small" style={{marginTop:4}}>{f.vars.map(([s, d]) => (<span key={s} className="chip" style={{marginRight:6,marginBottom:4}}>{s} — {d}</span>))}</div>
                    <div className="small muted" style={{marginTop:6}}>Пример: {f.ex}</div>
                  </div>
                ))}
              </div>
            </div>

            {gradeLabs.length > 0 && (
              <div className="card" style={{padding:20}}>
                <h3 style={{marginTop:0}}>Лабораторные работы класса</h3>
                {gradeLabs.map((l) => (
                  <Link key={l.id} href={l.href}
                    style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}} className="small">
                    <span>№{l.num} · {l.title}</span>
                    <b style={{color:"#2563EB",whiteSpace:"nowrap"}}>{l.status === "ready" ? "Открыть" : "Руководство"}</b>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}
