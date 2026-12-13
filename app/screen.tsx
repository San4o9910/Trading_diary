"use client"
import {useEffect,useRef,useMemo,useState} from "react"
import {Check,ChartNoAxesCombined,ChevronRight,Eye,EyeOff,List,Plus,Settings,ShieldCheck,CalendarDays,TriangleAlert} from "lucide-react"
import {cash,utc,dayOf,day,rollup,prettyDay,tint,rText,type Trade} from "./journal"
import {Editor,SettingsPanel} from "./forms"
import {useJournal} from "./offline"
import Statistics from "./stats"

type Overlay={kind:"prefs"}|{kind:"trade",record?:Trade}|null
export default function Journal(){
 const {ready,book,local,refresh,issue,installed,restore}=useJournal()
 const [overlay,setOverlay]=useState<Overlay>(null)
 const [today,setToday]=useState("")
 const [hidden,setHidden]=useState(false)
 const [stats,setStats]=useState(false)
 const [limit,setLimit]=useState(40)
 const [toast,setToast]=useState("")
 const writing=useRef(false)
 useEffect(()=>{
   const tick=()=>setToday(dayOf(utc()))
   tick()
   const t=setInterval(tick,15000)
   document.addEventListener("visibilitychange",tick)
   return ()=>{clearInterval(t);document.removeEventListener("visibilitychange",tick)}
 },[])
 useEffect(()=>{
   if(!toast)return
   const id=setTimeout(()=>setToast(""),2400)
   return ()=>clearTimeout(id)
 },[toast])
 async function apply(type:string,value:unknown,label:string){
   if(writing.current)return
   writing.current=true
   try{
    await local(type,value)
    setOverlay(null);setToast(label);setToday(dayOf(utc()))
    if(type==="trade"){setStats(false);setLimit(40)}
   }finally{writing.current=false}
 }
 const summary=useMemo(()=>rollup(book),[book])
 const now=summary.days.get(today)??day(today)
 const groups=[...summary.days.values()].reverse()
 let remaining=limit
 const start=()=>{setToast("");setOverlay({kind:"trade"})}
 const close=()=>setOverlay(null)
 const money=(n:number,s=true)=>hidden?"••••":cash(n,s)
 return <main>
   <header className="top">
     <div className="brand"><img alt="" src="./favicon.svg" height="38" width="38"/><h1>Дневник трейдера</h1></div>
     <div className="tools">
       {today&&<span className="date"><CalendarDays size={17}/>{new Date(today+"T00:00Z").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"})}</span>}
       <button className="gear" title="Настройки" aria-label="Настройки" disabled={!ready} onClick={()=>setOverlay({kind:"prefs"})}><Settings size={21}/></button>
     </div>
   </header>
   <section aria-label="Сводка" className="hero">
     <div className="label">Баланс
       <button className="eye" aria-label={hidden?"Показать суммы":"Скрыть суммы"} onClick={()=>setHidden(x=>!x)}>{hidden?<EyeOff size={18}/>:<Eye size={18}/>}</button>
     </div>
     <div className={"balance"+(Math.abs(summary.balance)>999999999?" wide":"")}>{ready?money(summary.balance,false):"—"}</div>
     <div className="dayinfo">
       <div><span>Итог дня</span><strong className={hidden?"":tint(now.net)}>{ready?money(now.net):"—"}</strong></div>
       <div className="division"/>
       <div><span>Сделок за день</span><strong>{ready?now.items.length:"—"}<span className="denominator"> из {book.settings.maxTrades}</span></strong></div>
     </div>
   </section>
   {issue&&<div className="notice" role="alert">{issue}<button onClick={refresh}>Повторить</button></div>}
   {ready&&installed===false&&location.protocol!=="file:"&&<p className="syncbar">Для запуска без сети открой дневник в обычном режиме браузера при наличии интернета и обнови страницу.</p>}
   {ready&&now.reason&&<div className="notice"><ShieldCheck size={19}/><span>День завершён. {now.reason} по UTC.</span></div>}
   <section className="maincontent">
     <div className="toolbar">
       <nav aria-label="Разделы">
         <button aria-pressed={!stats} onClick={()=>setStats(false)}><List size={19}/>Сделки</button>
         <button aria-pressed={stats} onClick={()=>setStats(true)}><ChartNoAxesCombined size={19}/>Статистика</button>
       </nav>
       <button aria-label="+ Сделка" className="primary add" disabled={!ready} onClick={start}><Plus size={22} strokeWidth={2.5}/>Сделка</button>
     </div>
     {!ready? <div className="loading">{!issue?"Загружаю дневник…":"Дневник недоступен"}</div> :
     stats?<Statistics summary={summary} hidden={hidden} show={()=>setHidden(false)}/>:
     !summary.count?<div className="empty">
        <img src="./notebook.svg" width="140" height="113" alt=""/>
        <h2>Пока нет сделок</h2>
        <p>Нажми «+ Сделка», чтобы добавить первую.</p>
     </div>:<div className="timeline">
       {groups.map(slot=>{
         if(remaining<=0)return null
         const trades=[...slot.items].reverse().slice(0,remaining)
         remaining-=trades.length
         return <section className="day" key={slot.date}>
           <div className="daytop"><h2>{prettyDay(slot.date,today)}</h2><span className={hidden?"":tint(slot.net)}>{money(slot.net)}</span></div>
           <div className="rows">{trades.map(item=><button key={item.id} className="trade" onClick={()=>setOverlay({kind:"trade",record:item})}>
            <span className={"symbol "+(["BTC","ETH","SOL"].includes(item.market)?item.market.toLowerCase():"other")}>
              {item.market==="BTC"?<b>₿</b>:item.market==="SOL"?<i className="sol"/>:item.market==="ETH"?<svg viewBox="0 0 20 32" width="16" height="26" fill="currentColor"><path d="M10 0 0 16l10 6 10-6zM0 18l10 14 10-14-10 6Z"/></svg>:item.market.slice(0,2)}
            </span>
            <span className="description">
              <span className="line"><strong>{item.market}</strong><span className={"side "+item.side}>{item.side==="long"?"Лонг":"Шорт"}</span></span>
              <span className="secondary">{item.time.slice(11)} UTC{summary.over.has(item.id)&&<span className="warningmini"><TriangleAlert size={14}/>Сверх лимита</span>}{item.note&&!summary.over.has(item.id)&&<span className="previewNote"> · {item.note}</span>}</span>
            </span>
            <span className="outcome"><strong className={hidden?"":tint(item.cents)}>{money(item.cents)}</strong><span>{hidden?"••":rText(item.cents/item.risk)}</span></span>
            <ChevronRight className="chev" size={18}/>
           </button>)}</div>
         </section>
       })}
       {summary.count>limit&&<button className="more" onClick={()=>setLimit(n=>n+40)}>Показать ещё</button>}
     </div>}
   </section>
   {overlay?.kind==="trade"&&<Editor record={overlay.record} book={book} today={today} onClose={close} apply={apply}/>}
   {overlay?.kind==="prefs"&&<SettingsPanel installed={installed} restore={restore} book={book} onClose={close} apply={apply}/>}
   <div role="status" aria-live="polite">{toast&&<div className="toast"><Check size={18}/>{toast}</div>}</div>
 </main>
}
