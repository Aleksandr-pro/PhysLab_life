import Shell from "@/components/Shell";
import { Shield, BookOpen, FlaskConical, Users, AlertTriangle } from "lucide-react";
export default function Admin(){
  return (
  <Shell role="teacher">
    <h1 style={{fontSize:30,letterSpacing:-.5,margin:"4px 0"}}>Администрирование</h1>
    <p className="muted">Панель управления всей платформой: контент, симуляции, пользователи и технические ошибки. Одна лабораторная может использоваться в разных классах и программах.</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,marginTop:16}}>
      {[
        {icon:BookOpen,t:"Классы, разделы и темы",d:"Учебные программы 5–11 классов, теория и формулы."},
        {icon:FlaskConical,t:"Лабораторные и симуляции",d:"Проверка корректности физических моделей и зависимостей."},
        {icon:Users,t:"Пользователи и роли",d:"Ученики, учителя, администраторы. Доступы и временные комнаты."},
        {icon:AlertTriangle,t:"Технические ошибки",d:"Логи, сбои синхронизации лабораторий, восстановление сессий."},
      ].map(x=>(
        <div key={x.t} className="card" style={{padding:20}}><x.icon size={24} color="#2563EB"/><h3 style={{margin:"12px 0 6px"}}>{x.t}</h3><p className="muted small">{x.d}</p><button className="btn btn-ghost" style={{marginTop:10}}>Открыть</button></div>
      ))}
    </div>
    <div className="card" style={{padding:20,marginTop:16}}><Shield size={20} color="#2563EB"/><p className="small" style={{marginTop:8}}>Этап 1 — основа (сайт). Сервер, база данных и Cloudflare будут подключены на следующем этапе: см. <b>docs/ARCHITECTURE.md</b>.</p></div>
  </Shell>);
}
