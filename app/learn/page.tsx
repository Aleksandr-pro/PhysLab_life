"use client";
import Shell from "@/components/Shell";
import { useState } from "react";
import { CURRICULUM, FORMULAS, LABS } from "@/lib/data";
import Link from "next/link";
import { BookOpen, Sigma, Play, CheckCircle2 } from "lucide-react";

export default function Learn(){
  const [grade,setGrade]=useState(7);
  const g=CURRICULUM.find(x=>x.grade===grade)!;
  const [topic,setTopic]=useState("Масса и плотность");
  return (
  <Shell role="student">
    <h1 style={{fontSize:30,letterSpacing:-.5,margin:"4px 0"}}>Обучение</h1>
    <p className="muted">Физика → Класс → Раздел → Тема. Контент не зависит от одного учебника.</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14}}>
      {CURRICULUM.map(x=>(<button key={x.grade} onClick={()=>setGrade(x.grade)} className="btn" style={{background:grade===x.grade?"#2563EB":"var(--surface)",color:grade===x.grade?"#fff":"var(--text)",border:"1px solid var(--border)"}}>{x.grade} класс</button>))}
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16,marginTop:16}}>
      <div className="card" style={{padding:20}}>
        <h3 style={{marginTop:0}}>{grade} класс · Разделы и темы</h3>
        {g.sections.map(s=>(
          <div key={s.name} style={{marginBottom:16}}>
            <div className="chip chip-blue">{s.name}</div>
            <div style={{display:"grid",gap:6,marginTop:8}}>
              {s.topics.map(t=>(
                <button key={t} onClick={()=>setTopic(t)} style={{textAlign:"left",padding:"11px 13px",borderRadius:12,border:"1px solid var(--border)",background:topic===t?"#EFF6FF":"var(--surface)",fontWeight:600,display:"flex",justifyContent:"space-between",alignItems:"center"}}>{t} {topic===t&&<CheckCircle2 size={16} color="#2563EB"/>}</button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div style={{display:"grid",gap:16}}>
        <div className="card" style={{padding:20}}>
          <span className="chip chip-blue"><BookOpen size={14}/> Тема</span>
          <h2 style={{margin:"10px 0"}}>{topic}</h2>
          <p className="small" style={{lineHeight:1.7}}>Краткое описание, теория, иллюстрации и интерактивные схемы, основные формулы с расшифровкой обозначений и единиц, разобранные примеры, задачи для самостоятельного решения.</p>
          <div className="card" style={{padding:14,background:"var(--surface2)"}}>
            <b>Пример:</b> <span className="small">Определите плотность алюминиевого бруска массой 270 г и объёмом 100 см³. Решение: ρ = m/V = 0,27 / 0,0001 = 2700 кг/м³.</span>
          </div>
          <div style={{display:"flex",gap:8,marginTop:14,flexWrap:"wrap"}}>
            <Link href="/lab/density" className="btn btn-primary"><Play size={16}/> Связанная лаборатория</Link>
            <button className="btn btn-ghost">Проверочный тест</button>
          </div>
        </div>

        <div className="card" style={{padding:20}}>
          <span className="chip"><Sigma size={14}/> Справочник формул</span>
          <div style={{display:"grid",gap:12,marginTop:12}}>
            {FORMULAS.map(f=>(
              <div key={f.f} style={{borderBottom:"1px solid var(--border)",paddingBottom:12}}>
                <div style={{fontSize:20,fontWeight:900,color:"#2563EB"}}>{f.f} <span className="small muted">· {f.name}</span></div>
                <div className="small" style={{marginTop:4}}>{f.vars.map(([s,d])=>(<span key={s} className="chip" style={{marginRight:6}}>{s} — {d}</span>))}</div>
                <div className="small muted" style={{marginTop:6}}>Пример: {f.ex}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{padding:20}}>
          <h3 style={{marginTop:0}}>Связанные лабораторные</h3>
          {LABS.filter(l=>l.grade===grade).map(l=>(
            <Link key={l.id} href={l.status==="ready"?"/lab/density":"/lab"} style={{display:"flex",justifyContent:"space-between",padding:"10px 0",borderBottom:"1px solid var(--border)"}} className="small"><span>№{l.num} · {l.title}</span><b style={{color:"#2563EB"}}>{l.status==="ready"?"Открыть":"Скоро"}</b></Link>
          ))}
        </div>
      </div>
    </div>
  </Shell>);
}
