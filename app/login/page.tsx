"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage(){
  const router=useRouter();
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent){
    event.preventDefault(); setBusy(true); setMessage("");
    try{
      const response=await fetch("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,password})});
      const data=await response.json(); if(!response.ok)throw new Error(data.error||"Не удалось войти");
      localStorage.removeItem("physica:account-token");
      localStorage.setItem("physica:account",JSON.stringify(data.account));
      router.replace(data.account.mustChangePassword?"/change-password":data.account.role==="admin"?"/admin":"/teacher");
    }catch(error){setMessage(error instanceof Error?error.message:"Сервер недоступен");}
    finally{setBusy(false);}
  }
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:20,background:"var(--bg)"}}><form className="card" onSubmit={submit} style={{width:"min(100%,420px)",padding:24}}>
    <a href="/" style={{fontWeight:900,fontSize:24}}>PHYSICA</a><h1 style={{fontSize:26}}>Вход для учителя</h1>
    <p className="muted">Аккаунт выдаёт администратор платформы.</p>
    <label className="label" htmlFor="email">Рабочая почта</label><input id="email" className="input" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/>
    <label className="label" htmlFor="password" style={{marginTop:12}}>Пароль</label><input id="password" className="input" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/>
    {message&&<p role="alert" className="small" style={{color:"#DC2626"}}>{message}</p>}
    <button className="btn btn-primary" disabled={busy} style={{width:"100%",marginTop:18}}>{busy?"Проверяем…":"Войти"}</button>
  </form></main>;
}
