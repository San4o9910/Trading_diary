export type Prefs = {capital:number; risk:number; maxLoss:number; maxTrades:number; version:number}
export type Trade = {
 id:string; time:string; market:string; side:"long"|"short"; cents:number; risk:number; note:string
 plan:"unset"|"yes"|"no"; version:number; created:number
}
export type Book = {trades:Trade[]; settings:Prefs}
export const defaults:Prefs={capital:1000000, risk:2500, maxLoss:5000, maxTrades:2, version:0}
export function utc(when=Date.now()){return new Date(when).toISOString().slice(0,16)}
export function dayOf(when:string){return when.slice(0,10)}
export function isDate(value:string){
  const n=Date.parse(value+"Z")
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) && Number.isFinite(n) && utc(n)===value && value>="1900-01-01"
}
export function amount(str:string):number|null{
  const v=str.trim().replace(/\s/g,"").replace(",",".")
  if(!/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(v))return null
  return Math.round(Number(v)*100)
}
export const decimal=(n:number)=>String(n/100).replace(".",",")
const formatter=new Intl.NumberFormat("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2})
export const sign=(n:number,plus=true)=>n<0?"−":n>0&&plus?"+":""
export function cash(n:number,plus=true){return sign(n,plus)+formatter.format(Math.abs(n)/100)+"\u00a0$"}
export function tint(n:number){return n>0?"gain":n<0?"loss":""}
export function rText(r:number){return sign(r)+Math.abs(r).toFixed(2).replace(".",",")+"\u00a0R"}
export function prettyDay(d:string,today:string){
  if(d===today)return "Сегодня"
  if(d===dayOf(utc(Date.parse(today+"T00:00Z")-86400000)))return "Вчера"
  return new Date(d+"T00:00Z").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:d.slice(0,4)===today.slice(0,4)?undefined:"numeric",timeZone:"UTC"})
}
export function day(date:string){return {date,net:0,items:[] as Trade[],reason:""}}
export function rollup(data:Book){
  const {trades,settings}=data
  let net=0, wins=0, reds=0, totalR=0, yes=0, no=0, draw=0, peak=0
  const days=new Map<string,ReturnType<typeof day>>()
  const series=[0], over=new Set<string>()
  const rows=[...trades].sort((a,b)=>a.time.localeCompare(b.time)||a.created-b.created||a.id.localeCompare(b.id))
  for(const tr of rows){
    const d=dayOf(tr.time), slot=days.get(d)??day(d)
    if(slot.reason)over.add(tr.id)
    slot.net+=tr.cents
    slot.items.push(tr)
    if(!slot.reason){
      if(slot.net<=-settings.maxLoss)slot.reason="Достигнут лимит потерь"
      else if(slot.items.length>=settings.maxTrades)slot.reason="Достигнут лимит сделок"
    }
    days.set(d,slot)
    net+=tr.cents
    totalR+=tr.cents/tr.risk
    series.push(net)
    if(tr.cents>0)wins++
    if(tr.cents<0)reds++
    if(tr.plan==="yes")yes++
    if(tr.plan==="no")no++
    peak=Math.max(peak,net)
    draw=Math.max(draw,peak-net)
  }
  return {net,wins,reds,yes,no,draw,days,series,over,totalR,count:rows.length,balance:settings.capital+net}
}
