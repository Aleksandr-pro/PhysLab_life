import Shell from "@/components/Shell";
import Link from "next/link";
import { Plus, Users, Clock, CheckCircle2, AlertCircle, Calendar, ArrowRight, BarChart3 } from "lucide-react";
import { makeGroups } from "@/lib/groups";
import { STUDENTS_MOCK } from "@/lib/data";

export default function Teacher(){
  const groups = makeGroups(STUDENTS_MOCK,4);
  return (
  <Shell role="teacher">
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
      <div><div className="muted small">Панель учителя</div><h1 style={{margin:"4px 0",fontSize:30,letterSpacing:-.5}}>Добрый день, Анна Ковалёва</h1><div className="muted small">7 «А» · 23 ученика · Физика</div></div>
      <Link href="/rooms" className="btn btn-primary"><Plus size={18}/> Создать занятие</Link>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginTop:18}}>
      {[["Активные комнаты","1",Users],["Подключено учеников","23 / 23",CheckCircle2],["Ожидают проверки","4 работы",AlertCircle],["Следующее занятие","Завтра, 09:00",Calendar]].map(([k,v,Icon]:any)=>(
        <div key={k} className="card" style={{padding:18}}><Icon size={20} color="#2563EB"/><div className="muted small" style={{marginTop:10}}>{k}</div><div style={{fontSize:22,fontWeight:900}}>{v}</div></div>
      ))}
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16,marginTop:16}}>
      <div className="card" style={{padding:20}}>
        <div style={{display:"flex",justifyContent:"space-between"}}><h3 style={{margin:0}}>Активная комната · K7X2P9</h3><span className="chip chip-green">● Live</span></div>
        <p className="muted small">Лабораторная №3: Плотность вещества · Групповой режим · 4 группы</p>
        <div style={{display:"grid",gap:10,marginTop:12}}>
          {groups.map((g,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:10}}>
              <b style={{width:80}}>Группа {i+1}</b>
              <div className="progress" style={{flex:1}}><div style={{width:`${[80,60,40,20][i]}%`}}/></div>
              <span className="small">{g.length} уч. · {[80,60,40,20][i]}%</span>
            </div>
          ))}
        </div>
        <div style={{display:"flex",gap:8,marginTop:16,flexWrap:"wrap"}}>
          <Link href="/rooms" className="btn btn-primary">Управление комнатой <ArrowRight size={16}/></Link>
          <button className="btn btn-ghost"><Clock size={16}/> +5 мин</button>
          <button className="btn btn-ghost">Завершить</button>
        </div>
      </div>

      <div className="card" style={{padding:20}}>
        <h3 style={{marginTop:0}}>Быстрые действия</h3>
        <div style={{display:"grid",gap:8}}>
          {["Создать занятие по QR","Назначить лабораторную","Проверить работы (4)","Посмотреть аналитику класса"].map(t=>(
            <Link key={t} href={t.includes("аналит")?"/results":"/rooms"} className="btn btn-ghost" style={{justifyContent:"space-between"}}>{t} <ArrowRight size={16}/></Link>
          ))}
        </div>
        <h3 style={{marginTop:20}}>Последние результаты</h3>
        {[["Айдар К.","№3 · 5"],["Мадина С.","№3 · 4"],["Тимур А.","№3 · на проверке"]].map(([n,r])=>(
          <div key={n} style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderBottom:"1px solid var(--border)"}} className="small"><span>{n}</span><b>{r}</b></div>
        ))}
        <Link href="/results" style={{display:"inline-flex",gap:6,alignItems:"center",fontWeight:800,color:"#2563EB",marginTop:12}}><BarChart3 size={16}/> Вся аналитика</Link>
      </div>
    </div>

    <div className="card" style={{padding:20,marginTop:16}}>
      <h3 style={{marginTop:0}}>Мои классы</h3>
      <div style={{overflowX:"auto"}}><table>
        <thead><tr><th>Класс</th><th>Учеников</th><th>Средняя</th><th>Лабораторных</th><th>Статус</th></tr></thead>
        <tbody>
          <tr><td><b>7 «А»</b></td><td>23</td><td>4,6</td><td>7</td><td><span className="chip chip-green">Активен</span></td></tr>
          <tr><td><b>8 «Б»</b></td><td>25</td><td>4,3</td><td>5</td><td><span className="chip">Пауза</span></td></tr>
          <tr><td><b>9 «А»</b></td><td>21</td><td>4,8</td><td>9</td><td><span className="chip chip-blue">Контрольная</span></td></tr>
        </tbody>
      </table></div>
    </div>
  </Shell>);
}
