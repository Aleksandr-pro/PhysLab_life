import Shell from "@/components/Shell";
import { BarChart3, FileText, Award, AlertCircle } from "lucide-react";
export default function Results(){
  return (
  <Shell role="student">
    <h1 style={{fontSize:30,letterSpacing:-.5,margin:"4px 0"}}>Результаты и аналитика</h1>
    <p className="muted">Учитель видит не только оценку, но и процесс: этапы, измерения, расчёты, ошибки и затруднения.</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginTop:16}}>
      {[["Средняя оценка","4,6"],["Лабораторных сдано","7"],["Тестов пройдено","12"],["Достижений","5"]].map(([k,v])=>(
        <div key={k} className="card" style={{padding:18}}><div className="muted small">{k}</div><div style={{fontSize:26,fontWeight:900,color:"#2563EB"}}>{v}</div></div>
      ))}
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16,marginTop:16}}>
      <div className="card" style={{padding:20}}>
        <h3 style={{marginTop:0}}><FileText size={18}/> Отчёт лабораторной №3</h3>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{["Название и номер","Цель","Оборудование","Теория","Ход работы","Таблица","Расчёты","Графики","Погрешности","Вывод"].map(x=>(<span key={x} className="chip chip-green">{x}</span>))}</div>
        <div style={{overflowX:"auto",marginTop:14}}><table>
          <thead><tr><th>№</th><th>m, г</th><th>V, см³</th><th>ρ, кг/м³</th><th>Оценка</th></tr></thead>
          <tbody><tr><td>1</td><td>270</td><td>100</td><td>2700</td><td><b>5</b></td></tr><tr><td>2</td><td>540</td><td>200</td><td>2700</td><td><b>5</b></td></tr></tbody>
        </table></div>
        <p className="small muted">Вывод: плотность алюминия 2700 кг/м³ совпадает с табличной.</p>
      </div>

      <div className="card" style={{padding:20}}>
        <h3 style={{marginTop:0}}><BarChart3 size={18}/> Аналитика процесса (для учителя)</h3>
        {[
          ["Этапы выполнено","5 / 5",100],["Измерений сделано","6",85],["Расчётов проведено","4",70],["Ошибок","1 (исправлена)",30],
        ].map(([k,v,p]:any)=>(
          <div key={k} style={{marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between"}} className="small"><span>{k}</span><b>{v}</b></div><div className="progress" style={{marginTop:6}}><div style={{width:`${p}%`}}/></div></div>
        ))}
        <div style={{display:"flex",gap:8,alignItems:"flex-start",background:"#FFFBEB",border:"1px solid #FEF3C7",borderRadius:12,padding:12}}><AlertCircle size={18} color="#D97706"/><p className="small" style={{margin:0}}>Затруднение: перевод см³ → м³. Рекомендация: повторить единицы объёма перед следующей работой.</p></div>
      </div>
    </div>

    <div className="card" style={{padding:20,marginTop:16}}>
      <h3 style={{marginTop:0}}><Award size={18}/> Мотивация без чрезмерной геймификации</h3>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{["Первые шаги в лаборатории","Точность измерений","Командная работа","Серия 6 дней","Мастер плотности"].map(x=>(<span key={x} className="chip chip-blue">{x}</span>))}</div>
      <p className="muted small" style={{marginTop:10}}>Достижения, прогресс, личные цели и серии занятий — в поддержку обучения, а не вместо него.</p>
    </div>
  </Shell>);
}
