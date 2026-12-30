"use client";
import {useEffect,useState} from "react";
export default function RestTimer(){
 const [seconds,setSeconds]=useState(60),[end,setEnd]=useState(0),[remaining,setRemaining]=useState(0);
 useEffect(()=>{if(!end)return;const timer=setInterval(()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));setRemaining(left);if(!left)setEnd(0)},200);return()=>clearInterval(timer)},[end]);
 return <div className="toolbar"><label>Rest (seconds)<input type="number" min={5} max={900} value={seconds} onChange={e=>setSeconds(Math.min(900,Math.max(5,Number(e.target.value))))}/></label><button onClick={()=>{if(end){setEnd(0);setRemaining(0)}else{setRemaining(seconds);setEnd(Date.now()+seconds*1000)}}}>{end?"Stop rest · "+remaining+"s":"Start rest"}</button></div>
}