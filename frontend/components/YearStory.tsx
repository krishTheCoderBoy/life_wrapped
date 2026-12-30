"use client";
import {useState} from "react";
import {motion,AnimatePresence} from "framer-motion";
import Landscape from "./Landscape";
import type {RecordItem} from "@/lib/api";
const chapters=[{title:"The year in motion",kinds:["task","event","habit"],hour:8},{title:"Training days",kinds:["workout","sport","wellness"],hour:13},{title:"What you learned",kinds:["book","goal"],hour:18},{title:"Days to remember",kinds:["journal","trip","person"],hour:22}];
export default function YearStory({rows}:{rows:RecordItem[]}){
 const [index,setIndex]=useState(0),c=chapters[index],items=rows.filter(r=>c.kinds.includes(r.kind)).sort((a,b)=>b.day.localeCompare(a.day));
 return <section aria-label="Year story"><div className="story"><Landscape hour={c.hour}/><AnimatePresence mode="wait"><motion.div className="story-copy" key={index} initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-9}}><h2>{c.title}</h2><p>{items.length} recorded entries</p>{items.slice(0,3).map(i=><p key={i.id}>{i.day} · {i.title}</p>)}</motion.div></AnimatePresence></div><nav className="toolbar"><button disabled={index===0} onClick={()=>setIndex(index-1)}>Previous chapter</button><button disabled={index===chapters.length-1} onClick={()=>setIndex(index+1)}>Next chapter</button></nav></section>
}