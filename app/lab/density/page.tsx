import Shell from "@/components/Shell";
import DensityLab from "@/components/DensityLab";
import Link from "next/link";
export default function DensityPage(){
  return (
  <Shell role="student">
    <Link href="/lab" className="muted small" style={{fontWeight:700}}>← Каталог лабораторий</Link>
    <div style={{marginTop:10}}><DensityLab/></div>
    <div className="card" style={{padding:18,marginTop:16}}>
      <h3 style={{marginTop:0}}>Структура отчёта (собирается автоматически)</h3>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{["Название и номер","Цель","Оборудование","Теория","Ход работы","Таблица измерений","Расчёты","Графики","Погрешности","Вывод"].map(x=>(<span key={x} className="chip">{x}</span>))}</div>
      <p className="muted small" style={{marginTop:10}}>Система помогает с формулировкой вывода и проверяет наличие пунктов, но не выполняет работу за ученика.</p>
    </div>
  </Shell>);
}
