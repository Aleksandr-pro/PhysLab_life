import Shell from "@/components/Shell";
import Link from "next/link";
import { LABS } from "@/lib/data";
import { FlaskConical, ArrowRight, Clock } from "lucide-react";
export default function LabCatalog(){
  return (
  <Shell role="student">
    <h1 style={{fontSize:30,letterSpacing:-.5,margin:"4px 0"}}>Научная лаборатория</h1>
    <p className="muted">Виртуальные лабораторные работы 5–11 классов. Каждая симуляция опирается на физические законы: меняйте параметры — все зависимые величины пересчитаются.</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:16,marginTop:18}}>
      {LABS.map(l=>(
        <div key={l.id} className="card card-hover" style={{padding:20}}>
          <div style={{display:"flex",justifyContent:"space-between"}}><span className="chip chip-blue">№ {l.num}</span><span className={`chip ${l.status==="ready"?"chip-green":"chip-amber"}`}>{l.status==="ready"?"Готова":"В разработке"}</span></div>
          <h3 style={{margin:"12px 0 6px"}}>{l.title}</h3>
          <p className="muted small" style={{lineHeight:1.6}}>{l.desc}</p>
          <div className="small" style={{marginTop:10}}>{l.grade} класс · {l.section} · <Clock size={13}/> {l.duration}</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:12}}>{l.stages.map(s=>(<span key={s} className="chip">{s}</span>))}</div>
          {l.status==="ready" ? <Link href={l.id==="oscillations"?"/lab/oscillations":"/lab/density"} className="btn btn-primary" style={{width:"100%",marginTop:16}}>Открыть лабораторию <ArrowRight size={16}/></Link> : <button className="btn btn-ghost" style={{width:"100%",marginTop:16}} disabled>Скоро</button>}
        </div>
      ))}
    </div>
    <div className="card" style={{padding:20,marginTop:16,display:"flex",gap:12,alignItems:"center"}}>
      <FlaskConical size={28} color="#2563EB"/>
      <p className="small" style={{margin:0}}>Рабочий экран лаборатории: <b>область эксперимента</b> (весы, мензурка, динамометр, амперметр, линзы) · <b>панель измерений</b> · <b>таблица результатов</b> · <b>графики и анализ</b>. На телефоне — эксперимент в центре, снизу выдвижная панель «Теория / Измерения / Таблица / Анализ».</p>
    </div>
  </Shell>);
}
