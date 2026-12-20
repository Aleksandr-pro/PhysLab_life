import Link from "next/link";
import { Atom, FlaskConical, GraduationCap, Briefcase, QrCode, Play, CheckCircle2, BarChart3, Users } from "lucide-react";
import { LABS, GRADES } from "@/lib/data";
import { contentForGrade } from "@/lib/content/physics-11";
import SceneBand from "@/components/scenes/SceneBand";

export default function Home(){
  return (
  <div>
    <header style={{position:"sticky",top:0,zIndex:20,background:"rgba(255,255,255,.9)",backdropFilter:"blur(10px)",borderBottom:"1px solid var(--border)"}}>
      <div style={{maxWidth:1200,margin:"0 auto",padding:"10px 20px",display:"flex",alignItems:"center",gap:12}}>
        <Link href="/" className="display" style={{display:"flex",alignItems:"center",gap:10,fontWeight:900,fontSize:20}}><span style={{width:36,height:36,borderRadius:6,background:"#4F46E5",display:"grid",placeItems:"center",color:"#fff"}}><Atom size={19}/></span>Lab_platform</Link>
        <nav className="hidden md:flex" style={{gap:18,marginLeft:24,fontWeight:600,fontSize:14}}>
          <Link href="/learn">Обучение</Link><Link href="/lab">Лаборатория</Link><Link href="/rooms">Занятия</Link><Link href="/teacher">Учителям</Link>
        </nav>
        <div style={{marginLeft:"auto",display:"flex",gap:8}}>
          <Link href="/student" className="btn btn-ghost">Войти как ученик</Link>
          <Link href="/teacher" className="btn btn-primary">Для учителя</Link>
        </div>
      </div>
    </header>

    <section id="hero" style={{maxWidth:1200,margin:"0 auto",padding:"48px 24px 32px",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(320px,100%),1fr))",gap:28,alignItems:"center"}}>
      <div>
        <h1 style={{fontSize:"clamp(26px,3.6vw,40px)",lineHeight:1.06,letterSpacing:-1.2,margin:"0 0 16px"}}>Учи физику через эксперимент, а не переписывание</h1>
        <p className="muted" style={{fontSize:15.5,lineHeight:1.6,maxWidth:560}}>Lab_platform объединяет теорию, виртуальные лаборатории, практические задания и живые занятия по QR-коду для учеников 5–11 классов и учителей физики, химии, биологии и географии.</p>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:20}}>
          <Link href="/lab/density" className="btn btn-cyan"><Play size={17}/> Открыть лабораторию</Link>
          <Link href="/rooms" className="btn btn-ghost"><QrCode size={17}/> Создать занятие</Link>
        </div>
        <div style={{display:"flex",gap:28,marginTop:26,paddingTop:18,borderTop:"1px solid var(--border)",flexWrap:"wrap"}}>
          {[["5–11", "классы"], [String(LABS.length), "лабораторные работы в каталоге"], ["QR", "подключение без регистрации"]].map(([a, b]) => (
            <div key={b}><div className="display" style={{fontSize:16,fontWeight:800}}>{a}</div><div className="muted small">{b}</div></div>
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
        <div style={{padding:16}}>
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
        <Link href="/lab/density" className="btn btn-cyan" style={{width:"100%",marginTop:14}}>Продолжить эксперимент</Link>
        </div>
      </div>
    </section>

    <section id="spaces" style={{maxWidth:1200,margin:"0 auto",padding:"32px 20px"}}>
      <h2>Три пространства, одна система</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:24,marginTop:16}}>
        {[
          {icon:GraduationCap,title:"Пространство ученика",desc:"Обучение, лабораторные, задания, результаты. Главный экран показывает, что делать сейчас.",href:"/student",cta:"Открыть кабинет ученика"},
          {icon:Briefcase,title:"Пространство учителя",desc:"Создание занятий, управление классами, проверка работ и аналитика процесса, а не только оценки.",href:"/teacher",cta:"Открыть панель учителя"},
          {icon:FlaskConical,title:"Научная лаборатория",desc:"Симуляции на физических законах: оборудование, измерения, таблицы, расчёты и графики.",href:"/lab",cta:"В лабораторию"},
        ].map(c=>(
          <div key={c.title}>
            <span style={{width:34,height:34,borderRadius:6,background:"#E0E7FF",color:"#4F46E5",display:"grid",placeItems:"center"}}><c.icon size={18}/></span>
            <h3 style={{margin:"12px 0 6px"}}>{c.title}</h3><p className="muted small" style={{lineHeight:1.6,margin:0}}>{c.desc}</p>
            <Link href={c.href} style={{fontWeight:700,color:"#4F46E5",display:"inline-flex",gap:6,alignItems:"center",marginTop:8,fontSize:14}}>{c.cta}</Link>
          </div>
        ))}
      </div>
    </section>

    <section id="rooms" style={{maxWidth:1200,margin:"0 auto",padding:"32px 20px"}}>
      <h2>Занятие по принципу Kahoot: четыре шага</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:24,marginTop:16}}>
        {[
          {icon:Briefcase,t:"1. Учитель создаёт занятие",d:"Выбирает свой класс и лабораторную работу, задаёт число групп и нажимает «Создать занятие»."},
          {icon:QrCode,t:"2. Комната и QR-код",d:"QR и короткий код ведут на страницу занятия. Ученик вводит имя, регистрация не нужна."},
          {icon:Users,t:"3. Группы и работа",d:"Список класса делится на группы равномерно, подключившиеся видны учителю в реальном времени."},
          {icon:BarChart3,t:"4. Работа и оценка",d:"Этапы лабораторной отмечаются по ходу, отчёт сохраняется, оценку 0–10 ставит учитель."},
        ].map(s=>(
          <div key={s.t}><s.icon size={18} color="#4F46E5"/><h3 style={{margin:"10px 0 6px"}}>{s.t}</h3><p className="muted small" style={{lineHeight:1.6,margin:0}}>{s.d}</p></div>
        ))}
      </div>
      <div style={{textAlign:"center",marginTop:20}}><Link href="/rooms" className="btn btn-primary">Попробовать создание занятия</Link></div>
    </section>

    <section id="structure" style={{maxWidth:1200,margin:"0 auto",padding:"32px 20px"}}>
      <h2>Учебная структура 5–11 классов</h2>
      <p className="muted">Физика → Класс → Раздел → Тема → Теория · Формулы · Примеры · Задачи · Лабораторные · Тесты. Не зависит от одного учебника.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}>
        {GRADES.map(g=>{
          const c=contentForGrade(g);
          return <Link key={g} href="/learn" className="chip chip-blue" style={{padding:"10px 16px",fontSize:14}}>{c?`${g} класс · ${c.chapters[0].num} глава`:`${g} класс`}</Link>;
        })}
      </div>
    </section>

    <section id="lab" style={{maxWidth:1200,margin:"0 auto",padding:"32px 20px 48px"}}>
      <h2>Каталог лабораторных</h2>
      <p className="muted">Работы с полным контентом: этапы, измерения, расчёт и вывод.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:24,marginTop:16}}>
        {LABS.map(l=>(
          <Link key={l.id} href={l.href} className="card card-hover" style={{padding:16}}>
            <div style={{display:"flex",justifyContent:"space-between"}}><span className="chip">№ {l.num} · {l.grade} класс</span><span className={`chip ${l.status==="ready"?"chip-green":"chip-blue"}`}>{l.status==="ready"?"Интерактивная":"Руководство"}</span></div>
            <h3 style={{margin:"12px 0 6px"}}>{l.title}</h3><p className="muted small">{l.desc}</p>
            <div className="small" style={{marginTop:10,display:"flex",gap:6,alignItems:"center"}}><CheckCircle2 size={14} color="#16A34A"/> {l.section} · {l.duration}</div>
          </Link>
        ))}
      </div>
    </section>

    <footer style={{borderTop:"1px solid var(--border)",padding:"28px 20px 36px",textAlign:"center"}} className="muted small">
      <div style={{display:"flex",gap:20,justifyContent:"center",flexWrap:"wrap",marginBottom:12,fontWeight:600}}>
        <Link href="/learn">Обучение</Link>
        <Link href="/lab">Лаборатория</Link>
        <Link href="/rooms">Занятия</Link>
        <Link href="/login">Вход</Link>
      </div>
      Lab_platform · Образовательная платформа для 5–11 классов · © 2026
    </footer>
  </div>);
}
