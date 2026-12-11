"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Atom, Home, FlaskConical, BookOpen, BarChart3, User, LayoutDashboard, Users, Moon, Sun, Bell, GraduationCap, Briefcase, LogOut, FileText } from "lucide-react";

const NAV = [
  {href:"/student", label:"Главная", icon:Home},
  {href:"/student/assignments", label:"Мои работы", icon:FileText},
  {href:"/lab", label:"Лаборатория", icon:FlaskConical},
  {href:"/learn", label:"Обучение", icon:BookOpen},
  {href:"/results", label:"Результаты", icon:BarChart3},
  {href:"/profile", label:"Профиль", icon:User},
];
const TEACHER_NAV = [
  {href:"/teacher", label:"Главная", icon:LayoutDashboard},
  {href:"/teacher/classes", label:"Классы и работы", icon:Users},
  {href:"/lab", label:"Лабораторные", icon:FlaskConical},
  {href:"/learn", label:"Обучение", icon:BookOpen},
  {href:"/results", label:"Результаты", icon:BarChart3},
];

export default function Shell({children, role="student"}:{children:React.ReactNode; role?:"student"|"teacher"}){
  const path = usePathname();
  const router=useRouter();
  const [dark,setDark]=useState(false);
  const [accountName,setAccountName]=useState("");
  useEffect(()=>{ document.documentElement.dataset.theme = dark?"dark":"light"; const stored=localStorage.getItem("physica:account"); if(stored){try{const account=JSON.parse(stored);setAccountName(typeof account.displayName==="string"?account.displayName:"");}catch{localStorage.removeItem("physica:account");}} },[dark]);
  async function logout(){try{await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});}finally{localStorage.removeItem("physica:account");localStorage.removeItem("physica:account-token");router.replace("/login");}}
  const nav = role==="teacher"?TEACHER_NAV:NAV;
  const isActive=(h:string)=> path===h || path.startsWith(h+"/");
  return (
  <div style={{minHeight:"100vh",display:"flex"}}>
    {/* Desktop sidebar */}
    <aside className="hidden md:flex" style={{width:260,flexShrink:0,flexDirection:"column",background:"var(--surface)",borderRight:"1px solid var(--border)",padding:20,position:"sticky",top:0,height:"100vh"}}>
      <Link href="/" style={{display:"flex",alignItems:"center",gap:10,fontWeight:900,fontSize:22,letterSpacing:-.5}}>
        <span style={{width:40,height:40,borderRadius:12,background:"linear-gradient(135deg,#2563EB,#06B6D4)",display:"grid",placeItems:"center",color:"#fff"}}><Atom size={22}/></span> PHYSICA
      </Link>
      <div className="chip chip-blue" style={{marginTop:14,alignSelf:"flex-start"}}>{role==="teacher"?"Пространство учителя":"Пространство ученика"}</div>
      <nav style={{marginTop:22,display:"grid",gap:6}}>
        {nav.map(n=>(
          <Link key={n.href+n.label} href={n.href} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderRadius:12,fontWeight:600,background:isActive(n.href)?"#EFF6FF":"transparent",color:isActive(n.href)?"#2563EB":"var(--text)"}}>
            <n.icon size={19}/>{n.label}
          </Link>
        ))}
      </nav>
      <div style={{marginTop:"auto",display:"grid",gap:8}}>
        {accountName&&<button className="btn btn-ghost" onClick={()=>void logout()} style={{width:"100%"}}><LogOut size={18}/> Выйти из аккаунта</button>}
        <Link href={role==="teacher"?"/student":"/teacher"} className="btn btn-ghost" style={{width:"100%"}}>{role==="teacher"?<><GraduationCap size={18}/> Режим ученика</>:<><Briefcase size={18}/> Режим учителя</>}</Link>
        <button className="btn btn-ghost" onClick={()=>setDark(!dark)} style={{width:"100%"}}>{dark?<Sun size={18}/>:<Moon size={18}/>} {dark?"Светлая тема":"Тёмная тема"}</button>
        <div className="card" style={{padding:14,display:"flex",gap:10,alignItems:"center"}}>
          <div style={{width:40,height:40,borderRadius:999,background:"#2563EB",color:"#fff",display:"grid",placeItems:"center",fontWeight:800}}>{role==="teacher"?"АК":"А"}</div>
          <div><div style={{fontWeight:800,fontSize:14}}>{accountName|| (role==="teacher"?"Учитель":"Ученик")}</div><div className="muted small">{role==="teacher"?"Учитель":"Участник занятия"}</div></div>
          <Bell size={18} className="muted" style={{marginLeft:"auto"}}/>
        </div>
      </div>
    </aside>

    <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column"}}>
      {/* Mobile topbar */}
      <header className="md:hidden" style={{position:"sticky",top:0,zIndex:20,background:"var(--surface)",borderBottom:"1px solid var(--border)",padding:"12px 16px",display:"flex",alignItems:"center",gap:10}}>
        <span style={{width:34,height:34,borderRadius:10,background:"linear-gradient(135deg,#2563EB,#06B6D4)",display:"grid",placeItems:"center",color:"#fff"}}><Atom size={18}/></span>
        <b>PHYSICA</b><span className="chip chip-blue" style={{marginLeft:4}}>{role==="teacher"?"Учитель":"Ученик"}</span>
        <button onClick={()=>setDark(!dark)} className="btn btn-ghost" style={{marginLeft:"auto",padding:8}}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
        <Link href={role==="teacher"?"/student":"/teacher"} className="btn btn-ghost" style={{padding:8}}>{role==="teacher"?<GraduationCap size={18}/>:<Briefcase size={18}/>}</Link>
        {accountName&&<button onClick={()=>void logout()} aria-label="Выйти из аккаунта" className="btn btn-ghost" style={{padding:8}}><LogOut size={18}/></button>}
      </header>
      <main style={{flex:1,padding:"24px 20px 96px",maxWidth:1200,width:"100%",margin:"0 auto"}}>{children}</main>
      {/* Mobile bottom nav */}
      <nav className="md:hidden" style={{position:"fixed",bottom:0,left:0,right:0,zIndex:30,background:"var(--surface)",borderTop:"1px solid var(--border)",display:"grid",gridTemplateColumns:`repeat(${nav.length},1fr)`,padding:"8px 6px calc(8px + env(safe-area-inset-bottom))"}}>
        {nav.map(n=>(
          <Link key={n.href+n.label} href={n.href} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,fontSize:11,fontWeight:700,color:isActive(n.href)?"#2563EB":"var(--muted)",padding:"6px 2px"}}>
            <n.icon size={22}/>{n.label}
          </Link>
        ))}
      </nav>
    </div>
  </div>);
}
