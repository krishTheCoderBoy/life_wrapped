"use client";
import {useRef,useState,useEffect} from "react";
type Recognition={lang:string;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void};
export default function VoiceInput({fill}:{fill:(value:string)=>void}){
 const ref=useRef<Recognition|null>(null),[status,setStatus]=useState(""),[active,setActive]=useState(false);
 useEffect(()=>()=>{if(ref.current){ref.current.onend=null;ref.current.onresult=null;ref.current.onerror=null;ref.current.abort()}},[]);
 function mic(){if(active){ref.current?.abort();return}const w=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};const C=w.SpeechRecognition||w.webkitSpeechRecognition;if(!C){setStatus("Voice input is unavailable in this browser. Type your request below.");return}
 const r=new C();ref.current=r;r.lang=navigator.language;r.onresult=e=>{fill(Array.from(e.results).map(a=>a[0].transcript).join(" "));setStatus("Review the transcript, then send.")};r.onerror=e=>setStatus("Voice input: "+e.error);r.onend=()=>setActive(false);try{r.start();setActive(true);setStatus("Listening?")}catch{setStatus("Microphone unavailable.")}}
 return <div><button type="button" onClick={mic} aria-pressed={active}>{active?"Stop listening":"Voice mode"}</button><p role="status">{status}</p></div>
}