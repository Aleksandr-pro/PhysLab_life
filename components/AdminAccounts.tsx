"use client";
import { FormEvent, useEffect, useState } from "react";
import Shell from "@/components/Shell";

type Teacher={id:string;email:string;displayName:string;status:string;createdAt:string};
export default function AdminAccounts(){
  const [teachers,setTeachers]=useState<Teacher[]>([]); const [message,setMessage]=useState("");
  const [email,setEmail]=useState(""); const [displayName,setDisplayName]=useState(""); const [password,setPassword]=useState(""); const [busy,setBusy]=useState(false);const [temporaryPassword,setTemporaryPassword]=useState("");
  async function load(){
    try{const r=await fetch("/api/admin/teachers",{credentials:"same-origin"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Нет доступа");setTeachers(d.teachers||[]);}
    catch(e){setMessage(e instanceof Error?e.message:"Не удалось загрузить список");}
  }
  useEffect(()=>{void load();},[]);
  async function create(e:FormEvent){e.preventDefault();setBusy(true);setMessage("");try{
    const r=await fetch("/api/admin/teachers",{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify({email,displayName,password})});
    const d=await r.json();if(!r.ok)throw new Error(d.error||"Не удалось создать аккаунт");
    setMessage(`Аккаунт ${d.email} создан. Передайте учителю почту и пароль безопасным способом.`);setEmail("");setDisplayName("");setPassword("");await load();
  }catch(e){setMessage(e instanceof Error?e.message:"Ошибка");}finally{setBusy(false);}}
  async function manage(id:string,action:"reset-password"|"disable"|"enable"){
    if(action==="disable"&&!window.confirm("Отключить учителя? Его сеансы завершатся, новые действия с аккаунта будут запрещены."))return;
    setTemporaryPassword("");setMessage("");try{const r=await fetch(`/api/admin/teachers/${id}/${action}`,{method:"POST",credentials:"same-origin"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Операция не выполнена");if(action==="reset-password")setTemporaryPassword(d.temporaryPassword);else setMessage(action==="disable"?"Аккаунт отключён. Его активные входы отозваны.":"Аккаунт снова активен.");await load();}catch(e){setMessage(e instanceof Error?e.message:"Ошибка");}
  }
  return <Shell role="teacher"><h1 style={{fontSize:30}}>Учётные записи учителей</h1><p className="muted">Администратор создаёт аккаунт; самостоятельной регистрации нет.</p>
    <form className="card" onSubmit={create} style={{padding:20,maxWidth:620}}><h2 style={{fontSize:20,marginTop:0}}>Добавить учителя</h2>
      <label className="label">ФИО</label><input className="input" required maxLength={80} value={displayName} onChange={e=>setDisplayName(e.target.value)}/>
      <label className="label" style={{marginTop:10}}>Почта для входа</label><input className="input" required type="email" value={email} onChange={e=>setEmail(e.target.value)}/>
      <label className="label" style={{marginTop:10}}>Временный пароль (не менее 12 символов)</label><input className="input" required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/>
      <button className="btn btn-primary" disabled={busy} style={{marginTop:14}}>{busy?"Создаём…":"Создать аккаунт"}</button>
      {message&&<p role="status" className="small">{message}</p>}
    </form>
    <section className="card" style={{padding:20,marginTop:16}}><h2 style={{fontSize:20,marginTop:0}}>Учителя ({teachers.length})</h2>{teachers.length===0?<p className="muted">Пока аккаунтов нет.</p>:teachers.map(t=><div key={t.id} style={{padding:"12px 0",borderBottom:"1px solid var(--border)"}}><b>{t.displayName}</b><div className="muted small">{t.email} · {t.status}</div><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>{t.status==="active"?<><button className="btn btn-ghost" onClick={()=>void manage(t.id,"reset-password")}>Сбросить пароль</button><button className="btn btn-ghost" onClick={()=>void manage(t.id,"disable")}>Отключить</button></>:<button className="btn btn-ghost" onClick={()=>void manage(t.id,"enable")}>Включить</button>}</div></div>)}</section>
    {temporaryPassword&&<div className="card" role="status" style={{padding:16,marginTop:12}}><b>Временный пароль (показывается один раз)</b><p className="small">Передайте учителю приватно. Он будет обязан сменить его при первом входе.</p><code style={{overflowWrap:"anywhere",userSelect:"all"}}>{temporaryPassword}</code></div>}
  </Shell>;
}
