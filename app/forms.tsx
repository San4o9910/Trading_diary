import {useEffect,useRef,useState, type FormEvent, type ReactNode} from "react"
import {HardDrive,ChevronDown,Download,Minus,Plus,ShieldCheck,Trash2,X} from "lucide-react"
import {utc,amount,decimal,dayOf,rollup,isDate,type Book,type Trade} from "./journal"
type Props={book:Book;onClose:()=>void;apply:(type:string,data:unknown,message:string)=>Promise<void>}

function Modal({title,busy,close,children}:{title:string;busy:boolean;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   const el=ref.current!
   el.showModal()
   const target=el.querySelector<HTMLInputElement>("[data-first]")
   if(target){target.focus({preventScroll:true});target.select()}
   const old=document.body.style.overflow
   document.body.style.overflow="hidden"
   function resize(){
     const v=window.visualViewport
     if(!v)return
     el.style.setProperty("--vh",v.height+"px")
     el.style.setProperty("--offset",v.offsetTop+"px")
   }
   resize()
   window.visualViewport?.addEventListener("resize",resize)
   window.visualViewport?.addEventListener("scroll",resize)
   return ()=>{
    el.close()
    document.body.style.overflow=old
    window.visualViewport?.removeEventListener("resize",resize)
    window.visualViewport?.removeEventListener("scroll",resize)
   }
 },[])
 return <dialog aria-labelledby="modal-heading" ref={ref} onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===ref.current&&!busy)close()}}>
   <section className="sheet">
    <header className="modalhead"><h2 id="modal-heading">{title}</h2><button type="button" disabled={busy} className="close" aria-label="Закрыть" onClick={close}><X size={21}/></button></header>
    {children}
   </section>
 </dialog>
}

function useSave(apply:Props["apply"]){
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState("")
 async function save(kind:string,data:unknown,message:string){
  if(busy)return
  setError("");setBusy(true)
  try{await apply(kind,data,message)}
  catch(e){setError(e instanceof TypeError?"Проверь интернет и повтори сохранение.":(e as Error).message);setBusy(false)}
 }
 return {busy,error,setError,save}
}
const markets=["BTC","SOL","ETH"]
function uid(){
 if(typeof crypto.randomUUID==="function")return crypto.randomUUID()
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=bytes[6]&15|64;bytes[8]=bytes[8]&63|128
 return Array.from(bytes,(x,i)=>([4,6,8,10].includes(i)?"-":"")+x.toString(16).padStart(2,"0")).join("")
}

export function Editor({book,record,apply,onClose,today}:Props&{record?:Trade;today:string}){
 const [id]=useState(()=>record?.id||uid())
 const [kind,setKind]=useState<"profit"|"loss"|"flat">(record?(record.cents<0?"loss":record.cents===0?"flat":"profit"):"profit")
 const [value,setValue]=useState(record?.cents?decimal(Math.abs(record.cents)):"")
 const [market,setMarket]=useState(record?.market||"BTC")
 const [custom,setCustom]=useState(!markets.includes(market))
 const [side,setSide]=useState<Trade["side"]>(record?.side||"long")
 const [time,setTime]=useState(record?.time||utc())
 const [risk,setRisk]=useState(decimal(record?.risk??book.settings.risk))
 const [plan,setPlan]=useState<Trade["plan"]>(record?.plan||"unset")
 const [note,setNote]=useState(record?.note||"")
 const [extra,setExtra]=useState(false)
 const [remove,setRemove]=useState(false)
 const field=useRef<HTMLInputElement>(null)
 const {busy,error,setError,save}=useSave(apply)
 const day=rollup(book).days.get(dayOf(time))
 const selectedMarket=market.toUpperCase().trim()
 const submit=(e:FormEvent)=>{
  e.preventDefault()
  const abs=kind==="flat"?0:amount(value)
  if(abs===null){setError("Укажи результат в долларах, например 27,47.");field.current?.focus();return}
  if(!/^[A-Z0-9][A-Z0-9./_-]{0,17}$/.test(selectedMarket)){setError("Укажи тикер актива латиницей, например XRP.");return}
  if(!isDate(time)||time>utc(Date.now()+300000)){setExtra(true);setError("Укажи дату и время по UTC не позже текущего момента.");return}
  const riskCents=amount(risk)
  if(!riskCents){setExtra(true);setError("Укажи риск больше нуля.");return}
  save("trade",{id,market:selectedMarket,side,cents:kind==="loss"?-abs:abs,time,plan,note,risk:riskCents,version:record?.version||0},record?"Изменения сохранены":"Сделка добавлена")
 }
 function edit(raw:string){
  setError("")
  const x=raw.trim().replace(/\s/g,"").replace(/\$$/,"")
  if(/^[-−–]/.test(x))setKind("loss")
  if(x.startsWith("+"))setKind("profit")
  setValue(x.replace(/^[-+−–]/,""))
 }
 function choose(result:typeof kind){
   setError("");setKind(result)
   if(result!=="flat")requestAnimationFrame(()=>field.current?.focus())
 }
 const status=!!day?.reason&&!record&&!!day.items.length&&time>=day.items.at(-1)!.time
 return <Modal title={remove?"Удалить сделку?":record?"Изменить сделку":"Новая сделка"} close={onClose} busy={busy}>
  {remove&&record?<div className="confirm">
    <p>Запись {record.market} за {record.time.slice(0,10).split("-").reverse().join(".")} исчезнет из дневника. Баланс и статистика пересчитаются.</p>
    {error&&<div className="formerror" role="alert">{error}</div>}
    <div className="pair"><button className="mutedbtn" disabled={busy} onClick={()=>{setRemove(false);setError("")}}>Отмена</button>
    <button className="redbtn" disabled={busy} onClick={()=>save("delete",{id:record.id,version:record.version},"Сделка удалена")}>Удалить</button></div>
  </div>:<form onSubmit={submit} noValidate>
   <div className="body">
    {status&&<p className="warning"><ShieldCheck size={18}/>{dayOf(time)===today?"На сегодня лимит исчерпан.":"В этот день лимит исчерпан."} Уже совершённую сделку можно записать.</p>}
    <div className="seg result" role="group" aria-label="Результат сделки">
      <button type="button" className="plus" aria-pressed={kind==="profit"} onClick={()=>choose("profit")}><Plus size={16}/>Прибыль</button>
      <button type="button" className="minus" aria-pressed={kind==="loss"} onClick={()=>choose("loss")}><Minus size={16}/>Убыток</button>
      <button type="button" aria-pressed={kind==="flat"} onClick={()=>choose("flat")}>В ноль</button>
    </div>
    <label className="total">
      <span>Результат после комиссий</span>
      <span className={"suminput "+(kind==="flat"?"":kind==="profit"?"gain":"loss")}>
       <input ref={field} data-first value={kind==="flat"?"0,00":value} readOnly={kind==="flat"} placeholder="0,00" inputMode="decimal" maxLength={14} onChange={e=>edit(e.target.value)} onFocus={e=>e.target.select()} autoComplete="off" enterKeyHint="done" aria-label="Результат после комиссий, доллары"/>
       <span>$</span>
      </span>
    </label>
    <fieldset><legend>Актив</legend>
     <div className="seg">
     {markets.map(m=><button type="button" key={m} aria-pressed={market===m&&!custom} onClick={()=>{setCustom(false);setMarket(m)}}>{m}</button>)}
     <button type="button" aria-pressed={custom} onClick={()=>{if(!custom)setMarket("");setCustom(true)}}>Другой</button>
     </div>
     {custom&&<input className="ticker" autoFocus maxLength={18} aria-label="Тикер" autoComplete="off" autoCapitalize="characters" placeholder="Например, XRP" value={market} onChange={e=>setMarket(e.target.value.toUpperCase())}/>}
    </fieldset>
    <fieldset><legend>Направление</legend><div className="seg">
      <button type="button" aria-pressed={side==="long"} onClick={()=>setSide("long")}>Лонг</button>
      <button type="button" aria-pressed={side==="short"} onClick={()=>setSide("short")}>Шорт</button>
    </div></fieldset>
    <button type="button" className="disclosure" aria-expanded={extra} aria-controls="details" onClick={()=>setExtra(!extra)}>Дата и детали <ChevronDown size={18}/></button>
    <div hidden={!extra} id="details" className="extra">
      <label>Дата и время входа, UTC<input type="datetime-local" value={time} onChange={e=>setTime(e.target.value)}/></label>
      <label>Риск на сделку (1 R), $<input inputMode="decimal" value={risk} onChange={e=>setRisk(e.target.value)} maxLength={12}/></label>
      <fieldset><legend>Соблюдал регламент?</legend><div className="seg">
       {(["yes","no","unset"] as const).map((v,i)=><button key={v} type="button" aria-pressed={plan===v} onClick={()=>setPlan(v)}>{["Да","Нет","Без оценки"][i]}</button>)}
      </div></fieldset>
      <label>Заметка<textarea placeholder="Что стоит запомнить?" maxLength={800} rows={3} value={note} onChange={e=>setNote(e.target.value)}/></label>
    </div>
   </div>
   <div className="foot">
     {error&&<div className="formerror" role="alert">{error}</div>}
     <div className="actions">
     {record&&<button type="button" className="remove" aria-label="Удалить сделку" disabled={busy} onClick={()=>{setError("");setRemove(true)}}><Trash2 size={20}/></button>}
     <button type="submit" className="primary" disabled={busy}>{busy?"Сохраняю…":"Сохранить"}</button>
     </div>
   </div>
  </form>}
 </Modal>
}

function csv(book:Book){
 const rows=[["Дата и время UTC","Актив","Сторона","Чистый результат $","Риск $","Итог R","По плану","Заметка"]]
 for (const t of [...book.trades].sort((a,b)=>a.time.localeCompare(b.time)||a.created-b.created)){
   rows.push([t.time.replace("T"," "),t.market,t.side==="long"?"Лонг":"Шорт",decimal(t.cents),decimal(t.risk),(t.cents/t.risk).toFixed(4).replace(".",","),t.plan==="yes"?"Да":t.plan==="no"?"Нет":"",/^[=+@\-]/.test(t.note.trimStart())?"'"+t.note:t.note])
 }
 const text="\uFEFF"+rows.map(row=>row.map(field=>'"'+field.replaceAll('"','""')+'"').join(";")).join("\r\n")
 const link=document.createElement("a")
 link.href=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}))
 link.download="BR15-"+dayOf(utc())+".csv"
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

function backup(book:Book){
 const link=document.createElement("a")
 link.href=URL.createObjectURL(new Blob([JSON.stringify({format:"br15.1",...book})],{type:"application/json"}))
 link.download="BR15-"+dayOf(utc())+".json"
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function parseBackup(text:string):Book{
 const data=JSON.parse(text)
 const positive=(n:number)=>Number.isSafeInteger(n)&&n>0&&n<=99999999999
 const p=data.settings
 if(data.format!=="br15.1"||![p.capital,p.risk,p.maxLoss,p.maxTrades].every(positive)||p.maxTrades>500||!Array.isArray(data.trades))throw Error()
 const settings={capital:p.capital,risk:p.risk,maxLoss:p.maxLoss,maxTrades:p.maxTrades,version:1}
 const ids=new Set<string>()
 const trades=data.trades.map((t:Trade)=>{
  if(typeof t.id!=="string"||!/^[a-f0-9-]{36}$/i.test(t.id)||ids.has(t.id)||!["long","short"].includes(t.side)||
    !["yes","no","unset"].includes(t.plan)||!positive(t.risk)||!Number.isSafeInteger(t.cents)||Math.abs(t.cents)>99999999999||
    typeof t.market!=="string"||!/^[A-Z0-9][A-Z0-9._/-]{0,17}$/.test(t.market)||typeof t.note!=="string"||t.note.length>800||
    typeof t.time!=="string"||!isDate(t.time)||!Number.isSafeInteger(t.created))throw Error()
  ids.add(t.id)
  const {id,time,market,side,note,risk,cents,plan,created}=t
  return {id,time,market,side,note,risk,cents,plan,created,version:1}
 })
 return {settings,trades}
}
export function SettingsPanel({installed,restore,book,apply,onClose}:Props&{installed:boolean|null;restore:(b:Book)=>Promise<void>}){
 const upload=useRef<HTMLInputElement>(null)

 const [prev]=useState(book.settings)
 const [inputs,setInputs]=useState({capital:decimal(prev.capital),risk:decimal(prev.risk),maxLoss:decimal(prev.maxLoss),maxTrades:String(prev.maxTrades)})
 const {error,setError,save,busy}=useSave(apply)
 function submit(e:FormEvent){
  e.preventDefault()
  const capital=amount(inputs.capital),risk=amount(inputs.risk),maxLoss=amount(inputs.maxLoss),maxTrades=Number(inputs.maxTrades)
  if(!capital||!risk||!maxLoss){setError("Суммы должны быть больше нуля. Укажи до двух знаков после запятой.");return}
  if(!/^\d+$/.test(inputs.maxTrades)||maxTrades<1||maxTrades>500){setError("Лимит сделок должен быть целым числом от 1 до 500.");return}
  save("settings",{capital,risk,maxLoss,maxTrades,version:prev.version},"Настройки сохранены")
 }
 return <Modal title="Настройки" busy={busy} close={onClose}>
  <form noValidate onSubmit={submit}>
   <div className="body settingsbody">
    <p>Регламент BR-15 · День по UTC</p>
    {(["capital","risk","maxLoss","maxTrades"] as const).map((k,i)=><label className="setting" key={k}>
      {["Стартовый баланс, $","Риск на сделку, $","Лимит потерь в день, $","Сделок за день"][i]}
      <input inputMode={k==="maxTrades"?"numeric":"decimal"} value={inputs[k]} maxLength={12} onChange={e=>setInputs({...inputs,[k]:e.target.value})}/>
    </label>)}
    <p>Новый риск применяется к следующим сделкам. Дневные лимиты пересчитываются за все дни.</p>
    <div className="installState"><HardDrive size={19}/><strong>{installed?"Доступен без интернета":installed===null?"Подготовка офлайн-режима…":"Данные на устройстве"}</strong></div>
    <p className="explainer">Сделки хранятся в этом браузере. Сохрани копию перед сменой устройства или очисткой данных.</p>
    <button className="export" type="button" onClick={()=>backup(book)}><Download size={18}/>Сохранить копию JSON</button>
    {!book.trades.length&&<>
      <input hidden ref={upload} type="file" accept=".json,application/json" onChange={async e=>{
       const file=e.target.files?.[0];e.target.value=""
       if(!file)return
       let parsed:Book
       try{if(file.size>30000000)throw Error();parsed=parseBackup(await file.text())}catch{setError("Проверь, что выбрана копия JSON из дневника BR-15.");return}
       try{await restore(parsed);onClose()}catch(e){setError((e as Error).message)}
      }}/>
      <button type="button" className="export" onClick={()=>upload.current?.click()}>Загрузить копию JSON</button>
    </>}
    {book.trades.length>0&&<button type="button" className="export" onClick={()=>csv(book)}><Download size={18}/>Скачать сделки в CSV</button>}
   </div>
   <div className="foot">{error&&<div className="formerror" role="alert">{error}</div>}
     <button type="submit" className="primary" disabled={busy}>{busy?"Сохраняю…":"Сохранить"}</button>
   </div>
  </form>
 </Modal>
}
