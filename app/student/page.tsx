import Shell from "@/components/Shell";
import Link from "next/link";
import { Bell, Play, BookOpen, FlaskConical, PenLine, Sigma, BarChart3, Clock, Flame, CheckCircle2 } from "lucide-react";

export default function Student(){
  return (
  <Shell role="student">
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
      <div><div className="muted small">Добрый день,</div><h1 style={{margin:"4px 0",fontSize:30,letterSpacing:-.5}}>Айдар К. 👋</h1><div className="muted small">7 «А» класс · Учитель: Анна Ковалёва</div></div>
      <div style={{display:"flex",gap:8}}><span className="chip chip-amber"><Flame size={14}/> Серия: 6 дней</span><button className="btn btn-ghost" style={{padding:10}}><Bell size={18}/></button></div>
    </div>

    <div className="lab-dark" style={{padding:20,marginTop:18,display:"flex",flexWrap:"wrap",gap:16,alignItems:"center",justifyContent:"space-between"}}>
      <div><span className="chip chip-green">● Активное занятие</span><h2 style={{margin:"10px 0 4px"}}>Лабораторная №3: Плотность вещества</h2><div className="muted small">Комната K7X2P9 · Группа 2 · Подключено 23 ученика</div></div>
      <Link href="/lab/density" className="btn btn-cyan"><Play size={18}/> Продолжить</Link>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,marginTop:16}}>
      <div className="card" style={{padding:20}}>
        <div className="muted small">Продолжить обучение</div>
        <h3 style={{margin:"8px 0"}}>Масса и плотность</h3>
        <p className="muted small">Механические явления · 7 класс</p>
        <div className="progress" style={{marginTop:12}}><div style={{width:"65%"}}/></div>
        <div className="small" style={{marginTop:6}}>65% · Осталось: тест по теме</div>
        <Link href="/learn" className="btn btn-primary" style={{width:"100%",marginTop:14}}>Продолжить <Play size={16}/></Link>
      </div>
      <div className="card" style={{padding:20}}>
        <div className="muted small">Ближайшие задания</div>
        {["Тест: Давление (до завтра, 18:00)","Лабораторная №3 — вывод","Задача: F = mg"].map(t=>(
          <div key={t} style={{display:"flex",gap:8,alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}><Clock size={16} className="muted"/><span className="small">{t}</span></div>
        ))}
        <Link href="/results" className="btn btn-ghost" style={{width:"100%",marginTop:12}}>Все задания</Link>
      </div>
      <div className="card" style={{padding:20}}>
        <div className="muted small">Последние лабораторные</div>
        {["№2 · Давление — 5","№1 · Измерение объёма — 4"].map(t=>(
          <div key={t} style={{display:"flex",gap:8,alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}><CheckCircle2 size={16} color="#16A34A"/><span className="small">{t}</span></div>
        ))}
        <Link href="/lab" className="btn btn-ghost" style={{width:"100%",marginTop:12}}>Каталог лабораторий</Link>
      </div>
    </div>

    <h2 style={{marginTop:28}}>Учебный прогресс</h2>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12,marginTop:12}}>
      {[["Изучено тем","18 / 42"],["Лабораторных","7"],["Средняя оценка","4,6"],["Динамика","+0,3 за месяц"]].map(([k,v])=>(
        <div key={k} className="card" style={{padding:18}}><div className="muted small">{k}</div><div style={{fontSize:26,fontWeight:900,color:"#2563EB",marginTop:6}}>{v}</div></div>
      ))}
    </div>
    <div className="card" style={{padding:18,marginTop:12}}>
      <div className="muted small">Динамика результатов (последние 8 работ)</div>
      <svg viewBox="0 0 600 120" style={{width:"100%",marginTop:10}}>
        <polyline points="20,90 100,75 180,80 260,55 340,60 420,40 500,45 580,25" fill="none" stroke="#2563EB" strokeWidth="3" strokeLinecap="round"/>
        {[20,100,180,260,340,420,500,580].map((x,i)=>(<circle key={x} cx={x} cy={[90,75,80,55,60,40,45,25][i]} r="5" fill="#06B6D4"/>))}
      </svg>
    </div>

    <h2 style={{marginTop:28}}>Быстрый доступ</h2>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12,marginTop:12}}>
      {[
        {icon:BookOpen,t:"Учебник",href:"/learn"},{icon:FlaskConical,t:"Лабораторные",href:"/lab"},{icon:PenLine,t:"Практика",href:"/learn"},{icon:Sigma,t:"Формулы",href:"/learn"},{icon:BarChart3,t:"Мои результаты",href:"/results"},
      ].map(x=>(
        <Link key={x.t} href={x.href} className="card card-hover" style={{padding:18,textAlign:"center"}}><x.icon size={26} color="#2563EB"/><div style={{fontWeight:800,marginTop:8}}>{x.t}</div></Link>
      ))}
    </div>
  </Shell>);
}
