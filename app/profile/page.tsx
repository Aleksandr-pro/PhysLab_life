import Shell from "@/components/Shell";
import Link from "next/link";
export default function Profile(){
  return (
  <Shell role="student">
    <h1 style={{fontSize:30,letterSpacing:-.5,margin:"4px 0"}}>Профиль</h1>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16,marginTop:16}}>
      <div className="card" style={{padding:22}}>
        <div style={{display:"flex",gap:14,alignItems:"center"}}><div style={{width:64,height:64,borderRadius:999,background:"#2563EB",color:"#fff",display:"grid",placeItems:"center",fontSize:24,fontWeight:900}}>А</div><div><h2 style={{margin:0}}>Айдар К.</h2><div className="muted small">7 «А» класс · Ученик</div></div></div>
        <div style={{display:"grid",gap:10,marginTop:18}}>
          <div><label className="label">Имя</label><input className="input" defaultValue="Айдар К."/></div>
          <div><label className="label">Класс</label><input className="input" defaultValue="7 «А»"/></div>
          <div><label className="label">Идентификатор сессии (для возврата в занятие)</label><input className="input" defaultValue="SES-K7X2P9-AB12" readOnly/></div>
        </div>
        <button className="btn btn-primary" style={{width:"100%",marginTop:16}}>Сохранить</button>
      </div>
      <div style={{display:"grid",gap:16}}>
        <div className="card" style={{padding:20}}><h3 style={{marginTop:0}}>Настройки</h3>{["Уведомления о заданиях","Тёмная тема для лаборатории","Автоматическое сохранение прогресса"].map(x=>(<label key={x} style={{display:"flex",justifyContent:"space-between",padding:"10px 0",borderBottom:"1px solid var(--border)"}} className="small"><span>{x}</span><input type="checkbox" defaultChecked/></label>))}</div>
        <div className="card" style={{padding:20}}><h3 style={{marginTop:0}}>Переключение ролей</h3><p className="muted small">Демо-режим: один аккаунт может показать оба пространства.</p><div style={{display:"flex",gap:8}}><Link href="/student" className="btn btn-primary">Ученик</Link><Link href="/teacher" className="btn btn-ghost">Учитель</Link><Link href="/admin" className="btn btn-ghost">Администратор</Link></div></div>
      </div>
    </div>
  </Shell>);
}
