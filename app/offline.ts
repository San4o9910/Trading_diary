import {useCallback,useEffect,useRef,useState} from "react"
import {defaults,type Book,type Prefs,type Trade} from "./journal"

const empty=():Book=>({settings:{...defaults},trades:[]})
const key=new URL(".",window.location.href).pathname
let connection:Promise<IDBDatabase>|undefined
function openDatabase(){
 if(!connection){
  connection=new Promise<IDBDatabase>((ok,fail)=>{
   const open=indexedDB.open("br15-standalone",1)
   open.onupgradeneeded=()=>open.result.createObjectStore("journal")
   open.onsuccess=()=>ok(open.result)
   open.onerror=()=>fail(new Error("Браузер не разрешил сохранять данные."))
  })
  connection.catch(()=>{connection=undefined})
 }
 return connection
}
async function transact(fn?:(s:Book)=>Book){
 const d=await openDatabase()
 return new Promise<Book>((ok,fail)=>{
  const t=d.transaction("journal",fn?"readwrite":"readonly")
  const table=t.objectStore("journal")
  const read=table.get(key)
  let result:Book
  read.onsuccess=()=>{
   try{
    const source=read.result??empty()
    result=fn?fn(source):source
    if(fn)table.put(result,key)
   }catch(e){fail(e);t.abort()}
  }
  t.oncomplete=()=>ok(result)
  t.onabort=()=>fail(new Error("Запись не сохранена. Проверь свободное место на устройстве."))
 })
}

export function useJournal(){
 const [book,setBook]=useState<Book>(empty)
 const [ready,setReady]=useState(false)
 const [issue,setIssue]=useState("")
 const [installed,setInstalled]=useState<boolean|null>(null)
 const channel=useRef<BroadcastChannel|null>(null)
 const refresh=useCallback(async()=>{
  try{
   setBook(await transact())
   setReady(true);setIssue("")
  }catch{setIssue("Нет доступа к хранилищу. Разреши сайту сохранять данные и открой дневник снова.")}
 },[])
 async function update(fn:(s:Book)=>Book){
  setBook(await transact(fn))
  setIssue("");channel.current?.postMessage("refresh")
 }
 async function local(type:string,value:unknown){
  await update(s=>{
   const changed=()=>new Error("Запись изменилась в другом окне. Открой её заново.")
   if(type==="settings"){
    const input=value as Prefs
    if(input.version!==s.settings.version)throw changed()
    return {...s,settings:{...input,version:input.version+1}}
   }
   const input=value as Trade
   const old=s.trades.find(t=>t.id===input.id)
   if(input.version!==(old?.version??0))throw changed()
   const trades=s.trades.filter(x=>x.id!==input.id)
   if(type==="trade")trades.push({...input,note:input.note.trim(),version:input.version+1,created:old?.created??Date.now()})
   return {...s,trades}
  })
 }
 async function restore(book:Book){
   await update(s=>{
    if(s.trades.length)throw new Error("Для импорта нужен пустой дневник.")
    return book
   })
 }
 useEffect(()=>{
  if(typeof BroadcastChannel!=="undefined"){
    const c=new BroadcastChannel("journal-"+key);channel.current=c
    c.onmessage=refresh
  }
  const visible=()=>{if(!document.hidden)void refresh()}
  void refresh()
  document.addEventListener("visibilitychange",visible)
  return ()=>{
    channel.current?.close();channel.current=null
    document.removeEventListener("visibilitychange",visible)
  }
 },[refresh])
 useEffect(()=>{
  if(!("serviceWorker" in navigator)||location.protocol==="file:"){setInstalled(false);return}
  let cancelled=false
  const timer=setTimeout(()=>{if(!cancelled)setInstalled(false)},18000)
  void navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"})
    .catch(()=>navigator.serviceWorker.getRegistration("./"))
    .then(async reg=>{
     if(!reg)throw new Error()
     await navigator.serviceWorker.ready
     const stored=await caches.match(new URL("./index.html",location.href).href,{ignoreVary:true})
     if(!cancelled)setInstalled(!!stored)
    }).catch(()=>{if(!cancelled)setInstalled(false)}).finally(()=>clearTimeout(timer))
  return ()=>{clearTimeout(timer);cancelled=true}
 },[])
 return {ready,book,local,refresh,issue,installed,restore}
}
