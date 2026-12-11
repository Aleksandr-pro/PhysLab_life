import Link from "next/link";
import { Atom, FlaskConical, GraduationCap, Briefcase, QrCode, Play, ArrowRight, CheckCircle2, Sparkles, BarChart3, Users } from "lucide-react";
import { LABS, CURRICULUM } from "@/lib/data";

export default function Home(){
  return (
  <div>
    <header style={{position:"sticky",top:0,zIndex:20,background:"rgba(255,255,255,.9)",backdropFilter:"blur(10px)",borderBottom:"1px solid var(--border)"}}>
      <div style={{maxWidth:1200,margin:"0 auto",padding:"14px 20px",display:"flex",alignItems:"center",gap:12}}>
        <Link href="/" style={{display:"flex",alignItems:"center",gap:10,fontWeight:900,fontSize:20}}><span style={{width:38,height:38,borderRadius:12,background:"linear-gradient(135deg,#2563EB,#06B6D4)",display:"grid",placeItems:"center",color:"#fff"}}><Atom size={20}/></span>PHYSICA</Link>
        <nav className="hidden md:flex" style={{gap:18,marginLeft:24,fontWeight:600,fontSize:14}}>
          <Link href="/learn">Обучение</Link><Link href="/lab">Лаборатория</Link><Link href="/teacher/classes">Классы и работы</Link><Link href="/teacher">Учителям</Link>
        </nav>
        <div style={{marginLeft:"auto",display:"flex",gap:8}}>
          <Link href="/student" className="btn btn-ghost">Войти как ученик</Link>
          <Link href="/login" className="btn btn-primary">Вход для учителя <ArrowRight size={16}/></Link>
        </div>
      </div>
    </header>

    <section style={{maxWidth:1200,margin:"0 auto",padding:"56px 20px 32px",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:32,alignItems:"center"}}>
      <div>
        <span className="chip chip-blue"><Sparkles size={14}/> Интерактивная образовательная платформа по физике</span>
        <h1 style={{fontSize:"clamp(36px,6vw,64px)",lineHeight:1.02,letterSpacing:-1.5,margin:"18px 0"}}>Учи физику<br/>через <span style={{color:"#2563EB"}}>эксперимент</span>,<br/>а не переписывание.</h1>
        <p className="muted" style={{fontSize:18,lineHeight:1.6}}>PHYSICA объединяет теорию, виртуальные лаборатории, практические задания и живые занятия по QR-коду — для учеников 5–11 классов и учителей физики.</p>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:22}}>
          <Link href="/lab/density" className="btn btn-primary" style={{padding:"14px 22px"}}><Play size={18}/> Открыть лабораторию</Link>
          <Link href="/login" className="btn btn-ghost" style={{padding:"14px 22px"}}><QrCode size={18}/> Кабинет учителя</Link>
        </div>
        <div style={{display:"flex",gap:22,marginTop:28,flexWrap:"wrap"}}>
          {[["5–11","классы"],["5","лабораторных тем"],["0–10","баллов за работу"],["Все","сдачи под контролем"]].map(([a,b])=>(
            <div key={b}><div style={{fontSize:24,fontWeight:900,color:"#2563EB"}}>{a}</div><div className="muted small">{b}</div></div>
          ))}
        </div>
      </div>
      <div className="lab-dark" style={{padding:20}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><b>Пример симуляции</b><span className="chip chip-blue">Не данные ученика</span></div>
        <div style={{fontSize:22,fontWeight:900,marginTop:10}}>Определение плотности вещества</div>
        <div className="muted small">7 класс · Механика · Весы и мензурка</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginTop:16}}>
          {[["m","270 г"],["V","100 см³"],["ρ","2700 кг/м³"]].map(([k,v])=>(
            <div key={k} className="card" style={{padding:14,textAlign:"center"}}><div className="muted small">{k}</div><b style={{fontSize:18,color:"#06B6D4"}}>{v}</b></div>
          ))}
        </div>
        <div className="progress" style={{marginTop:16,background:"#1E293B"}}><div style={{width:"40%"}}/></div>
        <div className="small" style={{marginTop:8}}>Выполнено 2 из 5 этапов · 40%</div>
        <Link href="/lab/density" className="btn btn-cyan" style={{width:"100%",marginTop:14}}>Продолжить эксперимент <ArrowRight size={16}/></Link>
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
            <span style={{width:46,height:46,borderRadius:14,background:"#EFF6FF",color:"#2563EB",display:"grid",placeItems:"center"}}><c.icon size={24}/></span>
            <h3 style={{margin:"14px 0 8px"}}>{c.title}</h3><p className="muted small" style={{lineHeight:1.6}}>{c.desc}</p>
            <Link href={c.href} style={{fontWeight:800,color:"#2563EB",display:"inline-flex",gap:6,alignItems:"center",marginTop:8}}>{c.cta} <ArrowRight size={16}/></Link>
          </div>
        ))}
      </div>
    </section>

    <section style={{maxWidth:1200,margin:"0 auto",padding:"24px 20px"}}>
      <h2 style={{fontSize:30,letterSpacing:-.5}}>Работы класса — под контролем</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,marginTop:16}}>
        {[
          {icon:Briefcase,t:"1. Учитель создаёт класс",d:"Добавляет настоящий список учеников и выдаёт каждому персональный код входа."},
          {icon:QrCode,t:"2. Назначает практическую или лабораторную",d:"Выбирает класс, тип работы, инструкцию и срок сдачи."},
          {icon:Users,t:"3. Ученики выполняют работу",d:"Сдают её из кабинета ученика. Учитель видит отдельно сдавших и ожидающих."},
          {icon:BarChart3,t:"4. Проверяет и ставит балл",d:"Открывает отчёт каждого ученика, оставляет отзыв и выставляет оценку до 10 баллов."},
        ].map(s=>(
          <div key={s.t} className="card" style={{padding:20}}><s.icon size={24} color="#2563EB"/><h3 style={{margin:"12px 0 8px",fontSize:17}}>{s.t}</h3><p className="muted small" style={{lineHeight:1.6}}>{s.d}</p></div>
        ))}
      </div>
      <div style={{textAlign:"center",marginTop:20}}><Link href="/teacher/classes" className="btn btn-primary">Открыть классы и работы <ArrowRight size={16}/></Link></div>
    </section>

    <section style={{maxWidth:1200,margin:"0 auto",padding:"24px 20px 48px"}}>
      <h2 style={{fontSize:30,letterSpacing:-.5}}>Учебная структура 5–11 классов</h2>
      <p className="muted">Физика → Класс → Раздел → Тема → Теория · Формулы · Примеры · Задачи · Лабораторные · Тесты. Не зависит от одного учебника.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}>
        {CURRICULUM.map(g=>(<Link key={g.grade} href="/learn" className="chip chip-blue" style={{padding:"10px 16px",fontSize:14}}>{g.grade} класс · {g.sections.length} раздела</Link>))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:16,marginTop:20}}>
        {LABS.map(l=>(
          <Link key={l.id} href={l.status==="ready"?(l.id==="oscillations"?"/lab/oscillations":"/lab/density"):"/lab"} className="card card-hover" style={{padding:20}}>
            <div style={{display:"flex",justifyContent:"space-between"}}><span className="chip">№ {l.num} · {l.grade} класс</span><span className={`chip ${l.status==="ready"?"chip-green":"chip-amber"}`}>{l.status==="ready"?"Интерактивная":"Скоро"}</span></div>
            <h3 style={{margin:"12px 0 6px"}}>{l.title}</h3><p className="muted small">{l.desc}</p>
            <div className="small" style={{marginTop:10,display:"flex",gap:6,alignItems:"center"}}><CheckCircle2 size={14} color="#16A34A"/> {l.section} · {l.duration}</div>
          </Link>
        ))}
      </div>
    </section>

    <footer style={{borderTop:"1px solid var(--border)",padding:"28px 20px",textAlign:"center"}} className="muted small">
      PHYSICA · Интерактивная цифровая научно-образовательная платформа · Mobile-first · Этап 1: основа платформы (сайт)
    </footer>
  </div>);
}
