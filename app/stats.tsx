import {useState} from "react"
import {cash,tint,rText,rollup} from "./journal"
export default function Statistics({summary:s,hidden,show}:{summary:ReturnType<typeof rollup>;hidden:boolean;show:()=>void}){
 const [index,setIndex]=useState<number|null>(null)
 if(!s.count)return <div className="empty"><img alt="" src="./notebook.svg" width="140" height="113"/><h2>Пока нет статистики</h2><p>График появится после первой сделки.</p></div>
 if(hidden)return <div className="empty"><h2>Суммы скрыты</h2><button className="export" onClick={show}>Показать статистику</button></div>
 const lo=s.series.reduce((a,b)=>Math.min(a,b),0),hi=s.series.reduce((a,b)=>Math.max(a,b),0)
 const y=(v:number)=>hi===lo?90:160-140*(v-lo)/(hi-lo)
 const xy=s.series.map((v,i)=>[1000*i/s.count,y(v)])
 const points=xy.map(pair=>pair.join(",")).join(" ")
 const p=index==null?s.count:Math.min(index,s.count)
 const rate=(t:number,n:number)=>n?Math.round(t/n*1000)/10+" %":"—"
 const tone=s.net<0?"var(--red)":"var(--mint)"
 return <div className="stats">
  <div className="graph">
   <div className="graphtop"><h2>{index===null?"Чистый итог":p===0?"На старте":"После сделки №"+p}</h2><b className={tint(s.series[p])}>{cash(s.series[p])}</b></div>
   <div className="plot" onPointerLeave={()=>setIndex(null)}>
    <svg viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden="true">
     <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stopColor={tone} stopOpacity=".23"/><stop offset="1" stopColor={tone} stopOpacity=".01"/></linearGradient></defs>
     <path d={"M"+points+" L1000,180H0Z"} fill="url(#fill)"/>
     <path d={"M0,"+y(0)+"H1000"} stroke="#94a7ba80" strokeDasharray="5 6" vectorEffect="non-scaling-stroke"/>
     <polyline points={points} fill="none" stroke={tone} strokeWidth="2.7" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    </svg>
    <div className="marker" style={{left:xy[p][0]/10+"%",top:xy[p][1]/1.8+"%",background:tone}}/>
    <input type="range" min="0" max={s.count} value={p} aria-label="Накопленный результат по сделкам" aria-valuetext={cash(s.series[p])}
      onChange={e=>setIndex(+e.target.value)} onBlur={()=>setIndex(null)}
      onPointerMove={e=>{const b=e.currentTarget.getBoundingClientRect();setIndex(Math.max(0,Math.min(s.count,Math.round((e.clientX-b.left)/b.width*s.count))))}} />
   </div>
   <div className="chartaxis"><span>Старт</span><span>Сделка №{s.count}</span></div>
  </div>
  <div className="metrics">
   {[["Всего сделок",s.count],["Прибыльных",rate(s.wins,s.count).replace(".",",")],["Итог в R",rText(s.totalR)],["Макс. просадка",cash(s.draw,false)],["По плану",s.yes+s.no?s.yes+" из "+(s.yes+s.no):"Без оценок"],["Сверх лимита",s.over.size]].map(([label,v])=><div key={label}><span>{label}</span><strong>{v}</strong></div>)}
  </div>
 </div>
}
