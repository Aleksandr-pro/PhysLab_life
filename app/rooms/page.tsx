"use client";
import Link from "next/link";
import Shell from "@/components/Shell";
import QrCode from "@/components/QrCode";
import { useMemo, useState } from "react";
import { makeGroups, distribute, roomCode } from "@/lib/groups";
import { STUDENTS_MOCK } from "@/lib/data";
import { LABS } from "@/lib/data";
import { QrCode as QrIcon, Users, Play, Lock, Move, Clock, LogIn, RefreshCw } from "lucide-react";

export default function Rooms(){
  const [code,setCode]=useState("K7X2P9");
  const [groupCount,setGroupCount]=useState(4);
  const [studentCount,setStudentCount]=useState(23);
  const [mode,setMode]=useState<"group"|"individual">("group");
  const [method,setMethod]=useState("Автоматический");
  const [joined,setJoined]=useState(STUDENTS_MOCK.slice(0,12));
  const [name,setName]=useState("");
  const [joinCode,setJoinCode]=useState("");
  const [session,setSession]=useState("");
  const [locked,setLocked]=useState(false);
  const [apiMessage,setApiMessage]=useState("");
  const [teacherToken,setTeacherToken]=useState("");
  const [busy,setBusy]=useState(false);

  async function createRoom(){
    setBusy(true); setApiMessage("");
    try {
      const response=await fetch("/api/rooms",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({title:"Занятие по физике",labId:"density",teacherName:"Учитель"})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Не удалось создать комнату");
      setCode(data.code); setTeacherToken(data.teacherToken); setApiMessage("Комната создана на сервере Cloudflare и сохранена в D1.");
    } catch { setCode(roomCode()); setApiMessage("API пока недоступен: показан демо-код. Запустите Cloudflare API."); }
    finally { setBusy(false); }
  }

  async function joinRoom(){
    setBusy(true); setApiMessage("");
    try {
      const response=await fetch(`/api/rooms/${encodeURIComponent(joinCode)}/join`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Не удалось подключиться");
      setSession(data.resumeToken); setJoined(current=>[...current,data.name]); setApiMessage("Подключено к комнате на сервере; сессию можно восстановить по этому токену.");
    } catch(error) { setApiMessage(error instanceof Error?error.message:"Ошибка подключения"); }
    finally { setBusy(false); }
  }

  const sizes = distribute(studentCount, groupCount);
  const groups = useMemo(()=>makeGroups(STUDENTS_MOCK.slice(0,studentCount), groupCount),[studentCount,groupCount]);

  return (
  <Shell role="teacher">
    <h1 style={{fontSize:30,letterSpacing:-.5,margin:"4px 0"}}>Занятия и комнаты</h1>
    <p className="muted">Одна комната — много рабочих пространств. Учитель создаёт занятие за несколько шагов, ученики подключаются по QR без обязательной регистрации.</p>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16,marginTop:18}}>
      {/* Create */}
      <div className="card" style={{padding:20}}>
        <h3 style={{marginTop:0}}>1 · Создание занятия учителем</h3>
        <label className="label">Класс</label>
        <select className="input"><option>7 «А»</option><option>8 «Б»</option><option>9 «А»</option></select>
        <label className="label" style={{marginTop:12}}>Тип занятия</label>
        <select className="input"><option>Лабораторная</option><option>Практическая</option><option>Тест</option><option>Контрольная</option></select>
        <label className="label" style={{marginTop:12}}>Лабораторная работа</label>
        <select className="input">{LABS.map(l=>(<option key={l.id}>№{l.num} · {l.title}</option>))}</select>
        <label className="label" style={{marginTop:12}}>Режим работы</label>
        <div style={{display:"flex",gap:8}}>
          {(["group","individual"] as const).map(m=>(<button key={m} onClick={()=>setMode(m)} className="btn" style={{flex:1,background:mode===m?"#2563EB":"var(--surface2)",color:mode===m?"#fff":"var(--text)"}}>{m==="group"?"Групповой":"Индивидуальный"}</button>))}
        </div>
        {mode==="group" && <>
          <label className="label" style={{marginTop:12}}>Способ распределения</label>
          <select className="input" value={method} onChange={e=>setMethod(e.target.value)}>
            <option>Автоматический</option><option>Самостоятельный</option><option>Учительский</option><option>Смешанный</option>
          </select>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:12}}>
            <div><label className="label">Количество групп</label><input type="number" min={1} max={10} className="input" value={groupCount} onChange={e=>setGroupCount(+e.target.value||1)}/></div>
            <div><label className="label">Подключилось учеников</label><input type="number" min={1} max={40} className="input" value={studentCount} onChange={e=>setStudentCount(+e.target.value||1)}/></div>
          </div>
          <div className="card" style={{padding:12,marginTop:12,background:"var(--surface2)"}}>
            <div className="small"><b>Автораспределение:</b> {studentCount} учеников / {groupCount} групп → <b style={{color:"#2563EB"}}>{sizes.join(" + ")}</b></div>
            <div className="small muted">Система учитывает реальное число подключённых, а не предполагаемое. Пример: 23 и 4 → 6+6+6+5.</div>
          </div>
        </>}
        <button className="btn btn-primary" style={{width:"100%",marginTop:16}} disabled={busy} onClick={createRoom}><Play size={18}/> {busy?"Подождите…":"Создать занятие на сервере"}</button>
        {apiMessage && <p role="status" className="small" style={{marginBottom:0}}>{apiMessage}</p>}
        {teacherToken && <p className="small muted">Секрет учителя получен. Не делитесь им публично.</p>}
      </div>

      {/* QR / live */}
      <div className="card" style={{padding:20}}>
        <h3 style={{marginTop:0}}>2 · Комната для подключения</h3>
        <div style={{display:"flex",gap:16,flexWrap:"wrap",alignItems:"center"}}>
          <QrCode value={`https://physica.example/join/${code}`} size={170}/>
          <div>
            <div className="muted small">Короткий код комнаты</div>
            <div style={{fontSize:36,fontWeight:900,letterSpacing:3,color:"#2563EB"}}>{code}</div>
            <div className="small">Подключено: <b>{joined.length}</b> · Режим: {mode==="group"?"групповой":"индивидуальный"}</div>
            <button className="btn btn-ghost" style={{marginTop:10}} onClick={()=>setCode(roomCode())}><RefreshCw size={16}/> Новый код</button>
          </div>
        </div>
        <div style={{display:"flex",gap:8,marginTop:16,flexWrap:"wrap"}}>
          <button className="btn btn-primary"><Play size={16}/> Начать занятие</button>
          <button className="btn btn-ghost" onClick={()=>setLocked(!locked)}><Lock size={16}/> {locked?"Разблокировать группы":"Заблокировать состав"}</button>
          <button className="btn btn-ghost"><Clock size={16}/> Продлить время</button>
        </div>
        <h4 style={{margin:"18px 0 8px"}}>Участники ({joined.length})</h4>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",maxHeight:110,overflow:"auto"}}>
          {joined.map(n=>(<span key={n} className="chip">{n}</span>))}
        </div>
        <button className="btn btn-ghost" style={{marginTop:10,width:"100%"}} onClick={()=>{const next=STUDENTS_MOCK[joined.length]; if(next) setJoined([...joined,next]);}}>＋ Добавить следующего ученика (демо)</button>

        <h4 style={{margin:"18px 0 8px"}}>Группы в реальном времени</h4>
        <div style={{display:"grid",gap:8}}>
          {groups.map((g,i)=>(
            <div key={i} className="card" style={{padding:12,background:"var(--surface2)"}}>
              <div style={{display:"flex",justifyContent:"space-between"}}><b>Группа {i+1}</b><span className="small muted">{g.length} уч. · {locked?"состав заблокирован":"можно перемещать"}</span></div>
              <div className="small" style={{marginTop:6}}>{g.join(", ")||"—"}</div>
              <div className="progress" style={{marginTop:8}}><div style={{width:`${[80,60,40,20,50,30,70,10][i]||30}%`}}/></div>
            </div>
          ))}
        </div>
        <p className="muted small" style={{marginTop:10}}><Move size={13}/> Группа ≠ физическое место в классе: пересадка учеников не разрушает виртуальную команду. Учитель может назначить группе рабочую зону.</p>
      </div>
    </div>

    {/* Student join */}
    <div className="card" style={{padding:20,marginTop:16}}>
      <h3 style={{marginTop:0}}><LogIn size={18}/> Подключение ученика (гостевое)</h3>
      <p className="muted small">Ученик сканирует QR, вводит имя и подключается. Временная учётная запись живёт в пределах занятия. При отключении — возврат по идентификатору сессии. Постоянная регистрация для истории — опционально.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:10,marginTop:12}}>
        <div><label className="label">Код комнаты</label><input className="input" placeholder="K7X2P9" value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())}/></div>
        <div><label className="label">Имя ученика</label><input className="input" placeholder="Например, Айдар" value={name} onChange={e=>setName(e.target.value)}/></div>
        <div style={{display:"flex",alignItems:"flex-end"}}><button className="btn btn-primary" style={{width:"100%"}} disabled={busy||!name.trim()||!joinCode.trim()} onClick={joinRoom}><Users size={16}/> Подключиться</button></div>
      </div>
      {session && <div className="chip chip-green" style={{marginTop:12}}>Подключено! Идентификатор сессии: <b>{session}</b> · Сохраните его для возврата в рабочую область. <Link href="/lab/density" style={{fontWeight:800,color:"#2563EB"}}>Перейти в лабораторию →</Link></div>}
      <div style={{overflowX:"auto",marginTop:16}}><table>
        <thead><tr><th>Способ распределения</th><th>Принцип</th></tr></thead>
        <tbody>{[["Автоматический","Система равномерно делит учеников"],["Самостоятельный","Ученики выбирают группу"],["Учительский","Учитель назначает группы"],["Смешанный","Ученики выбирают, оставшихся распределяет система"]].map(r=>(<tr key={r[0]}><td><b>{r[0]}</b></td><td>{r[1]}</td></tr>))}</tbody>
      </table></div>
    </div>
  </Shell>);
}
