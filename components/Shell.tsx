"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Atom, Home, FlaskConical, BookOpen, BarChart3, User, LayoutDashboard, Users, Moon, Sun, GraduationCap, Briefcase, LogOut } from "lucide-react";
import { useUser } from "@/lib/useUser";
import { SUBJECT_RU } from "@/lib/api";

const NAV = [
  {href:"/student", label:"Главная", icon:Home},
  {href:"/lab", label:"Лаборатория", icon:FlaskConical},
  {href:"/learn", label:"Обучение", icon:BookOpen},
  {href:"/results", label:"Результаты", icon:BarChart3},
  {href:"/profile", label:"Профиль", icon:User},
];
const TEACHER_NAV = [
  {href:"/teacher", label:"Главная", icon:LayoutDashboard},
  {href:"/rooms", label:"Занятия", icon:Users},
  {href:"/lab", label:"Лабораторные", icon:FlaskConical},
  {href:"/learn", label:"Обучение", icon:BookOpen},
  {href:"/results", label:"Результаты", icon:BarChart3},
];

export default function Shell({children, role="student"}:{children:React.ReactNode; role?:"student"|"teacher"}){
  const path = usePathname();
  const { user, logout } = useUser();
  const [dark,setDark]=useState(false);
  const displayName = user?.fullName || (role==="teacher"?"Учитель":"Ученик");
  const initials = displayName.split(" ").slice(0,2).map(p=>p[0]||"").join("").toUpperCase();
  const subtitle = user
    ? (user.role==="admin"?"Администратор":user.role==="teacher"?`Учитель · ${SUBJECT_RU[user.subject||"physics"]}`:"Ученик")
    : "Не вошли в аккаунт";
  useEffect(()=>{ document.documentElement.dataset.theme = dark?"dark":"light"; },[dark]);
  const nav = role==="teacher"?TEACHER_NAV:NAV;
  const isActive=(h:string)=> path===h || path.startsWith(h+"/");
  return (
  <div style={{minHeight:"100vh",display:"flex"}}>
    {/* Desktop sidebar */}
    <aside className="hidden md:flex" style={{width:260,flexShrink:0,flexDirection:"column",background:"var(--surface)",borderRight:"1px solid var(--border)",padding:20,position:"sticky",top:0,height:"100vh"}}>
      <Link href="/" className="display" style={{display:"flex",alignItems:"center",gap:10,fontWeight:900,fontSize:22,letterSpacing:-.5}}>
        <span style={{width:40,height:40,borderRadius:12,background:"linear-gradient(135deg,#4F46E5,#EA580C)",display:"grid",placeItems:"center",color:"#fff"}}><Atom size={22}/></span> Lab_platform
      </Link>
      <div className="chip chip-blue" style={{marginTop:14,alignSelf:"flex-start"}}>{role==="teacher"?"Пространство учителя":"Пространство ученика"}</div>
      <nav style={{marginTop:22,display:"grid",gap:6}}>
        {nav.map(n=>(
          <Link key={n.href+n.label} href={n.href} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderRadius:12,fontWeight:600,background:isActive(n.href)?"#E0E7FF":"transparent",color:isActive(n.href)?"#4F46E5":"var(--text)"}}>
            <n.icon size={19}/>{n.label}
          </Link>
        ))}
      </nav>
      <div style={{marginTop:"auto",display:"grid",gap:8}}>
        <Link href={role==="teacher"?"/student":"/teacher"} className="btn btn-ghost" style={{width:"100%"}}>{role==="teacher"?<><GraduationCap size={18}/> Режим ученика</>:<><Briefcase size={18}/> Режим учителя</>}</Link>
        <button className="btn btn-ghost" onClick={()=>setDark(!dark)} style={{width:"100%"}}>{dark?<Sun size={18}/>:<Moon size={18}/>} {dark?"Светлая тема":"Тёмная тема"}</button>
        <div className="card" style={{padding:14,display:"flex",gap:10,alignItems:"center"}}>
          <div style={{width:40,height:40,borderRadius:999,background:"#4F46E5",color:"#fff",display:"grid",placeItems:"center",fontWeight:800}}>{initials}</div>
          <div style={{minWidth:0}}><div style={{fontWeight:800,fontSize:14,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{displayName}</div><div className="muted small">{subtitle}</div></div>
          <button onClick={logout} title="Выйти" style={{marginLeft:"auto",background:"none",border:"none",cursor:"pointer",color:"var(--muted)",padding:4}}><LogOut size={18}/></button>
        </div>
      </div>
    </aside>

    <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column"}}>
      {/* Mobile topbar */}
      <header className="md:hidden" style={{position:"sticky",top:0,zIndex:20,background:"var(--surface)",borderBottom:"1px solid var(--border)",padding:"12px 16px",display:"flex",alignItems:"center",gap:10}}>
        <span style={{width:34,height:34,borderRadius:10,background:"linear-gradient(135deg,#4F46E5,#EA580C)",display:"grid",placeItems:"center",color:"#fff"}}><Atom size={18}/></span>
        <b>Lab_platform</b><span className="chip chip-blue" style={{marginLeft:4}}>{role==="teacher"?"Учитель":"Ученик"}</span>
        <button onClick={()=>setDark(!dark)} className="btn btn-ghost" style={{marginLeft:"auto",padding:8}}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
        <Link href={role==="teacher"?"/student":"/teacher"} className="btn btn-ghost" style={{padding:8}}>{role==="teacher"?<GraduationCap size={18}/>:<Briefcase size={18}/>}</Link>
      </header>
      <main style={{flex:1,padding:"24px 20px 96px",maxWidth:1200,width:"100%",margin:"0 auto"}}>{children}</main>
      {/* Mobile bottom nav */}
      <nav className="md:hidden" style={{position:"fixed",bottom:0,left:0,right:0,zIndex:30,background:"var(--surface)",borderTop:"1px solid var(--border)",display:"grid",gridTemplateColumns:`repeat(${nav.length},1fr)`,padding:"8px 6px calc(8px + env(safe-area-inset-bottom))"}}>
        {nav.map(n=>(
          <Link key={n.href+n.label} href={n.href} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,fontSize:11,fontWeight:700,color:isActive(n.href)?"#4F46E5":"var(--muted)",padding:"6px 2px"}}>
            <n.icon size={22}/>{n.label}
          </Link>
        ))}
      </nav>
    </div>
  </div>);
}
