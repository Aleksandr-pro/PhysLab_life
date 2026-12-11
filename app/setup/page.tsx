"use client";
import {FormEvent,useState} from "react";
import {useRouter} from "next/navigation";
export default function Setup(){
 const router=useRouter();const [setupSecret,setSecret]=useState("");const [displayName,setName]=useState("");const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setMessage("");try{const r=await fetch("/api/auth/bootstrap",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({setupSecret,displayName,email,password})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Не удалось создать администратора");setMessage("Администратор создан. Теперь войдите в систему.");setTimeout(()=>router.replace("/login"),1200);}catch(e){setMessage(e instanceof Error?e.message:"Ошибка настройки");}finally{setBusy(false);}}
 return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:20}}><form className="card" onSubmit={submit} style={{width:"min(100%,460px)",padding:24}}><a href="/" style={{fontWeight:900,fontSize:24}}>PHYSICA</a><h1 style={{fontSize:25}}>Первичная настройка</h1><p className="muted small">Создайте единственную начальную учётную запись администратора. Нужен секрет настройки, сохранённый в Cloudflare.</p>
 <label className="label">Секрет настройки</label><input className="input" type="password" required autoComplete="off" value={setupSecret} onChange={e=>setSecret(e.target.value)}/>
 <label className="label" style={{marginTop:10}}>Имя администратора</label><input className="input" required maxLength={80} value={displayName} onChange={e=>setName(e.target.value)}/>
 <label className="label" style={{marginTop:10}}>Почта</label><input className="input" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
 <label className="label" style={{marginTop:10}}>Пароль (минимум 12 символов)</label><input className="input" type="password" minLength={12} maxLength={128} required autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/>
 {message&&<p role="status" className="small">{message}</p>}<button className="btn btn-primary" disabled={busy} style={{width:"100%",marginTop:14}}>{busy?"Создаём…":"Создать администратора"}</button></form></main>;
}
