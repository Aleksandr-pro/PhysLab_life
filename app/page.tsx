import Link from "next/link";
import { Atom, FlaskConical, GraduationCap, Briefcase, QrCode, Play, ArrowRight, CheckCircle2, Sparkles, BarChart3, Users } from "lucide-react";
import { LABS, GRADES } from "@/lib/data";
import { contentForGrade } from "@/lib/content/physics-11";
import SceneBand from "@/components/scenes/SceneBand";

export default function Home(){
  return (
  <div>
    <header style={{position:"sticky",top:0,zIndex:20,background:"rgba(255,255,255,.9)",backdropFilter:"blur(10px)",borderBottom:"1px solid var(--border)"}}>
      <div style={{maxWidth:1200,margin:"0 auto",padding:"14px 20px",display:"flex",alignItems:"center",gap:12}}>
        <Link href="/" className="display" style={{display:"flex",alignItems:"center",gap:10,fontWeight:900,fontSize:20}}><span style={{width:38,height:38,borderRadius:12,background:"linear-gradient(135deg,#4F46E5,#EA580C)",display:"grid",placeItems:"center",color:"#fff"}}><Atom size={20}/></span>Lab_platform</Link>
        <nav className="hidden md:flex" style={{gap:18,marginLeft:24,fontWeight:600,fontSize:14}}>
          <Link href="/learn">Обучение</Link><Link href="/lab">Лаборатория</Link><Link href="/rooms">Занятия</Link><Link href="/teacher">Учителям</Link>
        </nav>
        <div style={{marginLeft:"auto",display:"flex",gap:8}}>
          <Link href="/student" className="btn btn-ghost">Войти как ученик</Link>
          <Link href="/teacher" className="btn btn-primary">Для учителя <ArrowRight size={16}/></Link>
        </div>
      </div>
    </header>

    <section style={{position:"relative",maxWidth:1200,margin:"0 auto",padding:"56px 20px 32px",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:32,alignItems:"center"}}>
      <div aria-hidden style={{position:"absolute",inset:"-40px 0 auto",height:420,pointerEvents:"none",background:"radial-gradient(560px 280px at 12% 10%, rgba(99,102,241,.16), transparent 70%), radial-gradient(480px 260px at 88% 30%, rgba(249,115,22,.14), transparent 70%)"}}/>
      <div style={{position:"relative"}}>
        <span className="chip chip-blue"><Sparkles size={14}/> Интерактивная образовательная платформа по физике</span>
        <h1 style={{fontSize:"clamp(36px,6vw,64px)",lineHeight:1.02,letterSpacing:-1.5,margin:"18px 0"}}>Учи физику<br/>через <span style={{color:"#EA580C"}}>эксперимент</span>,<br/>а не переписывание.</h1>
        <p className="muted" style={{fontSize:18,lineHeight:1.6}}>Lab_platform объединяет теорию, виртуальные лаборатории, практические задания и живые занятия по QR-коду — для учеников 5–11 классов и учителей физики, химии, биологии и географии.</p>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:22}}>
          <Link href="/lab/density" className="btn btn-cyan" style={{padding:"14px 22px"}}><Play size={18}/> Открыть лабораторию</Link>
          <Link href="/rooms" className="btn btn-ghost" style={{padding:"14px 22px"}}><QrCode size={18}/> Создать занятие</Link>
        </div>
        <div style={{display:"flex",gap:22,marginTop:28,flexWrap:"wrap"}}>
          {[["5–11","классы"],["5","лабораторий в каталоге"],["23 → 6+6+6+5","автогруппы"],["QR","подключение за 10 сек"]].map(([a,b])=>(
            <div key={b}><div className="display" style={{fontSize:24,fontWeight:900,color:"#4F46E5"}}>{a}</div><div className="muted small">{b}</div></div>
          ))}
        </div>
      </div>
      <div className="lab-dark" style={{position:"relative",padding:0,overflow:"hidden"}}>
        <div style={{position:"relative",height:"clamp(220px,28vw,300px)"}}>
          <SceneBand variant="visualization" />
          <div style={{position:"absolute",top:14,left:14,right:14,display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}>
            <b style={{fontSize:14}}>3D-сцена · атом</b>
            <span className="chip chip-green" style={{background:"rgba(240,253,244,.92)"}}>● Live</span>
          </div>
        </div>
        <div style={{padding:20}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><b>Лаборатория №3</b><span className="chip chip-blue">7 класс</span></div>
        <div style={{fontSize:22,fontWeight:900,marginTop:10}}>Определение плотности вещества</div>
        <div className="muted small">7 класс · Механика · Весы и мензурка</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginTop:16}}>
          {[["m","270 г"],["V","100 см³"],["ρ","2700 кг/м³"]].map(([k,v])=>(
            <div key={k} className="card" style={{padding:14,textAlign:"center"}}><div className="muted small">{k}</div><b style={{fontSize:18,color:"#EA580C"}}>{v}</b></div>
          ))}
        </div>
        <div className="progress" style={{marginTop:16,background:"#1E293B"}}><div style={{width:"40%"}}/></div>
        <div className="small" style={{marginTop:8}}>Выполнено 2 из 5 этапов · 40%</div>
        <Link href="/lab/density" className="btn btn-cyan" style={{width:"100%",marginTop:14}}>Продолжить эксперимент <ArrowRight size={16}/></Link>
        </div>
      </div>
    </section>

    <section style={{maxWidth:1200,margin:"0 auto",padding:"24px 20px"}}>
      <h2 style={{fontSize:30,letterSpacing:-.5}}>Три пространства — одна система</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:16,marginTop:16}}>
        {[
          {icon:GraduationCap,title:"Пространство ученика",desc:"Обучение, лабораторные, задания, результаты. Главный экран показывает, что делать сейчас.",href:"/student",cta:"Открыть кабинет ученика"},
          {icon:Briefcase,title:"Пространство учителя",desc:"Создание занятий, управление классами, проверка работ и аналитика процесса, а не только оценки.",href:"/teacher",cta:"Открыть панель учителя"},
          {icon:FlaskConical,title:"Научная лаборатория",desc:"Симуляции на физических законах: оборудование, измерения, таблицы, расчёты и графики.",href:"/lab",cta:"В лабораторию"},
        ].map(c=>(
          <div key={c.title} className="card card-hover" style={{padding:22}}>
            <span style={{width:46,height:46,borderRadius:14,background:"#E0E7FF",color:"#4F46E5",display:"grid",placeItems:"center"}}><c.icon size={24}/></span>
            <h3 style={{margin:"14px 0 8px"}}>{c.title}</h3><p className="muted small" style={{lineHeight:1.6}}>{c.desc}</p>
            <Link href={c.href} style={{fontWeight:800,color:"#4F46E5",display:"inline-flex",gap:6,alignItems:"center",marginTop:8}}>{c.cta} <ArrowRight size={16}/></Link>
          </div>
        ))}
      </div>
    </section>

    <section style={{maxWidth:1200,margin:"0 auto",padding:"24px 20px"}}>
      <h2 style={{fontSize:30,letterSpacing:-.5}}>Занятие по принципу Kahoot — за несколько шагов</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,marginTop:16}}>
        {[
          {icon:Briefcase,t:"1. Учитель создаёт занятие",d:"Класс → тип → лабораторная → режим (индивидуальный/групповой) → «Создать занятие»."},
          {icon:QrCode,t:"2. Комната и QR-код",d:"Большой QR и короткий код. Ученик сканирует, вводит имя — без обязательной регистрации."},
          {icon:Users,t:"3. Автогруппы и работа",d:"23 ученика и 4 группы → 6+6+6+5. Общая или индивидуальная лаборатория, мониторинг учителя в реальном времени."},
          {icon:BarChart3,t:"4. Отчёт и аналитика",d:"Таблица, расчёты, график и вывод собираются автоматически. Учитель видит процесс, ошибки и затруднения."},
        ].map(s=>(
          <div key={s.t} className="card" style={{padding:20}}><s.icon size={24} color="#4F46E5"/><h3 style={{margin:"12px 0 8px",fontSize:17}}>{s.t}</h3><p className="muted small" style={{lineHeight:1.6}}>{s.d}</p></div>
        ))}
      </div>
      <div style={{textAlign:"center",marginTop:20}}><Link href="/rooms" className="btn btn-primary">Попробовать создание занятия <ArrowRight size={16}/></Link></div>
    </section>

    <section style={{maxWidth:1200,margin:"0 auto",padding:"24px 20px 48px"}}>
      <h2 style={{fontSize:30,letterSpacing:-.5}}>Учебная структура 5–11 классов</h2>
      <p className="muted">Физика → Класс → Раздел → Тема → Теория · Формулы · Примеры · Задачи · Лабораторные · Тесты. Не зависит от одного учебника.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}>
        {GRADES.map(g=>{
          const c=contentForGrade(g);
          return <Link key={g} href="/learn" className="chip chip-blue" style={{padding:"10px 16px",fontSize:14}}>{c?`${g} класс · ${c.chapters[0].num} глава`:`${g} класс`}</Link>;
        })}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:16,marginTop:20}}>
        {LABS.map(l=>(
          <Link key={l.id} href={l.href} className="card card-hover" style={{padding:20}}>
            <div style={{display:"flex",justifyContent:"space-between"}}><span className="chip">№ {l.num} · {l.grade} класс</span><span className={`chip ${l.status==="ready"?"chip-green":"chip-blue"}`}>{l.status==="ready"?"Интерактивная":"Руководство"}</span></div>
            <h3 style={{margin:"12px 0 6px"}}>{l.title}</h3><p className="muted small">{l.desc}</p>
            <div className="small" style={{marginTop:10,display:"flex",gap:6,alignItems:"center"}}><CheckCircle2 size={14} color="#16A34A"/> {l.section} · {l.duration}</div>
          </Link>
        ))}
      </div>
    </section>

    <footer style={{borderTop:"1px solid var(--border)",padding:"28px 20px",textAlign:"center"}} className="muted small">
      Lab_platform · Интерактивная цифровая научно-образовательная платформа · Mobile-first
    </footer>
  </div>);
}
