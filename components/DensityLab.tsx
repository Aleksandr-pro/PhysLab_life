"use client";
import { useMemo, useState } from "react";
import { MATERIALS } from "@/lib/data";
import { Scale, Beaker, Plus, Trash2, CheckCircle2, Circle, Download, Lightbulb } from "lucide-react";

type Row={m:number;v:number;rho:number};
export default function DensityLab(){
  const [matIdx,setMatIdx]=useState(0);
  const mat=MATERIALS[matIdx];
  const [mass,setMass]=useState(270); // g
  const [vol,setVol]=useState(100); // cm3
  const [stage,setStage]=useState(1); // 0..4
  const [rows,setRows]=useState<Row[]>([]);
  const [conclusion,setConclusion]=useState("");
  const [tab,setTab]=useState<"theory"|"measure"|"table"|"analysis">("measure");
  const [syncStatus]=useState("Локальная работа · сдача через назначенное задание");
  const [submitStatus,setSubmitStatus]=useState("");
  function syncPatch(_values:Record<string,unknown>){ /* local-only simulation state */ }

  const rho = Math.round((mass/1000)/(vol/1e6)); // kg/m3
  const error = mat.rho? Math.abs(rho-mat.rho)/mat.rho*100 : 0;
  const progress = Math.round(((stage+1)/5)*100);

  const points = useMemo(()=> rows.map(r=>({x:r.v,y:r.m})),[rows]);
  const maxX = Math.max(300,...points.map(p=>p.x))*1.1;
  const maxY = Math.max(1000,...points.map(p=>p.y))*1.1;
  const toXY=(x:number,y:number)=>({x:40+(x/maxX)*320,y:200-(y/maxY)*160});

  function addRow(){ const next=[...rows,{m:mass,v:vol,rho}]; setRows(next); syncPatch({rows:next}); }
  async function submitResult(){
    const params=new URLSearchParams(window.location.search);const assignmentId=params.get("assignment");
    const credential=sessionStorage.getItem("physica:student-code");
    if(!assignmentId||!credential){setSubmitStatus("Откройте назначенную работу из раздела «Мои работы» и введите личный код ученика.");return;}
    setSubmitStatus("Сохраняем работу…");
    try{
      const response=await fetch(`/api/student/assignments/${encodeURIComponent(assignmentId)}/submission`,{method:"POST",headers:{authorization:`Bearer ${credential}`,"content-type":"application/json"},body:JSON.stringify({payload:{material:mat.name,referenceDensity:mat.rho,mass,volume:vol,measuredRows:rows,conclusion:conclusion.slice(0,250),stage,calculatedDensity:rho,relativeErrorPercent:Number(error.toFixed(2))}})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Не удалось сохранить работу");
      setSubmitStatus("Работа отправлена учителю. Её можно обновить до закрытия проверки.");
    }catch(error){setSubmitStatus(error instanceof Error?error.message:"Ошибка сохранения работы");}
  }
  function downloadReport(){
    const text=`ЛАБОРАТОРНАЯ РАБОТА №3\nОпределение плотности вещества\nМатериал: ${mat.name} (эталон ${mat.rho} кг/м³)\n\nТаблица измерений:\n${rows.map((r,i)=>`${i+1}. m=${r.m} г, V=${r.v} см³, ρ=${r.rho} кг/м³`).join("\n")}\n\nВывод: ${conclusion||"—"}\nСредняя плотность: ${Math.round(rows.reduce((a,r)=>a+r.rho,0)/rows.length)} кг/м³`;
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"})); a.download="lab-density-report.txt"; a.click();
  }

  const stages=["Цель и теория","Оборудование","Измерения","Расчёты","Анализ и вывод"];

  return (
  <div className="lab-dark" style={{padding:20}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center",justifyContent:"space-between"}}>
      <div>
        <div className="chip chip-blue">ЛАБОРАТОРНАЯ РАБОТА № 3 · 7 класс · Механика · Интерактивная</div>
        <h2 style={{margin:"10px 0 4px",fontSize:26}}>Определение плотности вещества</h2>
        <div className="muted small">Цель: научиться определять плотность вещества по массе и объёму: ρ = m / V</div>
        <div className="small" role="status" style={{marginTop:6,color:"var(--muted)"}}>● {syncStatus}</div>
      </div>
      <div style={{minWidth:200,flex:1,maxWidth:320}}>
        <div style={{display:"flex",justifyContent:"space-between",fontSize:13}}><span>Прогресс работы</span><b>Выполнено {stage+1} из 5 этапов · {progress}%</b></div>
        <div className="progress" style={{marginTop:8,background:"#1E293B"}}><div style={{width:`${progress}%`}}/></div>
        <div style={{display:"flex",gap:6,marginTop:10,flexWrap:"wrap"}}>
          {stages.map((s,i)=>(
            <button key={s} onClick={()=>{setStage(i);syncPatch({stage:i});}} style={{display:"flex",alignItems:"center",gap:5,padding:"6px 9px",borderRadius:999,border:"1px solid #334155",background:i===stage?"#2563EB":"#0F172A",color:"#fff",fontSize:12,fontWeight:700}}>
              {i<=stage?<CheckCircle2 size={14}/>:<Circle size={14}/>} {i+1}. {s}
            </button>
          ))}
        </div>
      </div>
    </div>

    {/* Mobile tabs */}
    <div style={{display:"flex",gap:8,marginTop:18,overflowX:"auto",paddingBottom:4}}>
      {(["theory","measure","table","analysis"] as const).map(t=>(
        <button key={t} onClick={()=>setTab(t)} className="btn" style={{padding:"9px 14px",background:tab===t?"#06B6D4":"#1E293B",color:"#fff",whiteSpace:"nowrap"}}>{t==="theory"?"Теория":t==="measure"?"Измерения":t==="table"?"Таблица":"Анализ"}</button>
      ))}
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:16,marginTop:14}}>
      {/* Workspace */}
      <section className="card" style={{padding:18}}>
        <h3 style={{marginTop:0}}>1 · Рабочая область эксперимента</h3>
        <label className="label">Материал / тело</label>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
          {MATERIALS.map((m,i)=>(
            <button key={m.name} onClick={()=>{setMatIdx(i);syncPatch({matIdx:i});}} style={{padding:"9px 12px",borderRadius:12,border:"1px solid #334155",background:i===matIdx?"#2563EB":"#0F172A",color:"#fff",fontWeight:700}}>{m.name}</button>
          ))}
        </div>
        {/* Visual scene */}
        <div style={{background:"linear-gradient(180deg,#0F172A,#1E293B)",borderRadius:16,padding:18,border:"1px solid #334155"}}>
          <div style={{display:"flex",justifyContent:"space-around",alignItems:"flex-end",gap:12}}>
            <div style={{textAlign:"center"}}>
              <Scale size={36} color="#06B6D4"/>
              <div style={{background:"#111827",border:"1px solid #334155",borderRadius:10,padding:"8px 12px",marginTop:8,fontWeight:800}}>{mass} г</div>
              <div className="muted small">Весы</div>
            </div>
            <div style={{width:110,height:110,borderRadius:14,background:mat.color,border:"3px solid #E2E8F0",display:"grid",placeItems:"center",color:"#111827",fontWeight:900,boxShadow:"0 10px 24px rgba(0,0,0,.35)"}}>{mat.name}</div>
            <div style={{textAlign:"center"}}>
              <Beaker size={36} color="#38BDF8"/>
              <div style={{width:64,height:90,margin:"8px auto 0",border:"2px solid #38BDF8",borderRadius:"0 0 12px 12px",position:"relative",overflow:"hidden"}}>
                <div style={{position:"absolute",bottom:0,left:0,right:0,height:`${Math.min(92,vol/3)}%`,background:"rgba(56,189,248,.55)"}}/>
              </div>
              <div style={{fontWeight:800,marginTop:6}}>{vol} см³</div><div className="muted small">Мензурка</div>
            </div>
          </div>
        </div>
        <div style={{display:"grid",gap:14,marginTop:16}}>
          <div><div style={{display:"flex",justifyContent:"space-between"}}><label className="label">Масса m</label><b>{mass} г = {(mass/1000).toFixed(3)} кг</b></div><input type="range" min={50} max={1000} step={10} value={mass} onChange={e=>{const value=+e.target.value;setMass(value);syncPatch({mass:value});}}/></div>
          <div><div style={{display:"flex",justifyContent:"space-between"}}><label className="label">Объём V</label><b>{vol} см³ = {(vol/1e6).toFixed(6)} м³</b></div><input type="range" min={20} max={300} step={5} value={vol} onChange={e=>{const value=+e.target.value;setVol(value);syncPatch({vol:value});}}/></div>
        </div>
        <div className="card" style={{padding:14,marginTop:14,background:"#0F172A"}}>
          <div className="muted small">Плотность (расчёт)</div>
          <div style={{fontSize:30,fontWeight:900,color:"#06B6D4"}}>ρ = {rho} кг/м³</div>
          <div className="small">Эталон для {mat.name}: {mat.rho} кг/м³ · Отклонение: {error.toFixed(1)}%</div>
          <div style={{marginTop:10,display:"flex",gap:8,flexWrap:"wrap"}}>
            <button className="btn btn-cyan" onClick={addRow}><Plus size={18}/> Записать измерение</button>
            <button className="btn btn-ghost" onClick={()=>{const next=rows.slice(0,-1);setRows(next);syncPatch({rows:next});}} disabled={!rows.length}><Trash2 size={18}/> Удалить строку</button>
          </div>
        </div>
      </section>

      {/* Right panels - tabbed on mobile, stacked on desktop via grid */}
      <div style={{display:"grid",gap:16}}>
        {(tab==="theory"||tab==="measure") && (
        <section className="card" style={{padding:18}}>
          <h3 style={{marginTop:0}}>2 · Панель измерений и теория</h3>
          <p className="small">Плотность показывает, какая масса приходится на единицу объёма. Измеряем массу весами, объём — мензуркой (по вытесненной воде), затем делим.</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginTop:12}}>
            <div className="card" style={{padding:12,background:"#0F172A"}}><div className="muted small">m</div><b>{mass} г</b></div>
            <div className="card" style={{padding:12,background:"#0F172A"}}><div className="muted small">V</div><b>{vol} см³</b></div>
            <div className="card" style={{padding:12,background:"#0F172A"}}><div className="muted small">ρ</div><b style={{color:"#06B6D4"}}>{rho} кг/м³</b></div>
          </div>
          <div style={{display:"flex",gap:8,marginTop:12,alignItems:"flex-start"}}><Lightbulb size={18} color="#F59E0B"/><p className="small" style={{margin:0}}>Подсказка помощника: измените объём при той же массе — плотность изменится обратно пропорционально. Попробуйте 2–3 разных объёма и запишите в таблицу.</p></div>
        </section>)}

        {(tab==="table"||tab==="measure") && (
        <section className="card" style={{padding:18}}>
          <h3 style={{marginTop:0}}>3 · Таблица результатов</h3>
          <div style={{overflowX:"auto"}}><table>
            <thead><tr><th>№</th><th>m, г</th><th>V, см³</th><th>ρ, кг/м³</th></tr></thead>
            <tbody>{rows.map((r,i)=>(<tr key={i}><td>{i+1}</td><td>{r.m}</td><td>{r.v}</td><td><b>{r.rho}</b></td></tr>))}</tbody>
          </table></div>
          <div className="small muted" style={{marginTop:8}}>Средняя плотность: <b>{rows.length?Math.round(rows.reduce((a,r)=>a+r.rho,0)/rows.length):0} кг/м³</b></div>
        </section>)}

        {(tab==="analysis"||tab==="table") && (
        <section className="card" style={{padding:18}}>
          <h3 style={{marginTop:0}}>4 · Анализ и график m(V)</h3>
          <svg viewBox="0 0 380 220" style={{width:"100%",background:"#0F172A",borderRadius:14,border:"1px solid #334155"}}>
            <line x1="40" y1="200" x2="360" y2="200" stroke="#475569"/><line x1="40" y1="200" x2="40" y2="40" stroke="#475569"/>
            {points.length>1 && <polyline points={points.map(p=>{const c=toXY(p.x,p.y);return `${c.x},${c.y}`}).join(" ")} fill="none" stroke="#06B6D4" strokeWidth="3"/>}
            {points.map((p,i)=>{const c=toXY(p.x,p.y);return <g key={i}><circle cx={c.x} cy={c.y} r="6" fill="#2563EB" stroke="#fff" strokeWidth="2"/><text x={c.x} y={c.y-10} fill="#E2E8F0" fontSize="11" textAnchor="middle">{p.y}г</text></g>})}
            <text x="200" y="216" fill="#94A3B8" fontSize="12" textAnchor="middle">V, см³ →</text>
            <text x="14" y="120" fill="#94A3B8" fontSize="12" transform="rotate(-90 14 120)" textAnchor="middle">m, г</text>
          </svg>
          <p className="small muted">График строится автоматически по таблице. Прямая зависимость m(V) подтверждает постоянство плотности для одного вещества.</p>
          <label className="label">Вывод</label>
          <textarea className="input" rows={3} maxLength={250} value={conclusion} onChange={e=>{setConclusion(e.target.value);syncPatch({conclusion:e.target.value});}} placeholder="Например: плотность алюминия составила … кг/м³, что совпадает с табличной …"/>
          <div style={{display:"flex",gap:8,marginTop:12,flexWrap:"wrap"}}>
            <button className="btn btn-primary" onClick={()=>{setStage(4);syncPatch({stage:4});}}><CheckCircle2 size={18}/> Завершить этап</button>
            <button className="btn btn-ghost" onClick={downloadReport}><Download size={18}/> Скачать отчёт</button>
            <button className="btn btn-primary" onClick={()=>void submitResult()}>Отправить учителю</button>
          </div>
          {submitStatus&&<p role="status" className="small muted">{submitStatus}</p>}
        </section>)}
      </div>
    </div>
  </div>);
}
