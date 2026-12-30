"use client";
import {RecordItem} from "@/lib/api";
const trackTypes=["Course","Book","Skill roadmap","Learning session","Interview preparation","Coding practice","Personal project","Tutorial"];
export {trackTypes};
export default function LearningDashboard({rows,create}:{rows:RecordItem[];create:(type:string)=>void}){
 return <section><h2>Learning library</h2><div className="learning">{trackTypes.map(type=>{const items=rows.filter(r=>(r.details.type||"Book")===type);return <button key={type} onClick={()=>create(type)}><strong>{type}</strong><span>{items.length} saved · Add</span></button>})}</div></section>
}