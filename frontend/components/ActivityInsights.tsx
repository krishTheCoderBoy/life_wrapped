"use client";
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import type {RecordItem} from "@/lib/api";
import {localDate} from "@/lib/summary";
const number=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
export default function ActivityInsights({kind,rows}:{kind:string;rows:RecordItem[]}){
 if(!rows.length)return null;
 if(kind==="journal"){
 const year=new Date().getFullYear(),jan=new Date(year,0,1),moods=new Map(rows.map(r=>[r.day,String(r.details.mood||"Recorded")]));
 const colors:Record<string,string>={happy:"#d7a949",calm:"#76a38f",sad:"#819abd",tired:"#aba0c4",angry:"#c87668"};
 return <section><h2>{year} in pixels</h2><div className="pixels">{Array.from({length:Math.round((new Date(year+1,0,1).getTime()-jan.getTime())/86400000)},(_,i)=>{const day=localDate(new Date(year,0,i+1)),mood=moods.get(day);return <span key={day} title={day+" · "+(mood||"No entry")} style={{background:mood?(colors[mood.toLowerCase()]||"#b7a270"):"#dce1d7"}}/>})}</div></section>
 }
 if(kind==="expense"){
 const totals=new Map<string,Map<string,number>>();
 for(const row of rows){const currency=String(row.details.currency||"INR").toUpperCase(),category=String(row.details.category||"Uncategorized"),group=totals.get(currency)||new Map<string,number>();group.set(category,(group.get(category)||0)+number(row.details.amount));totals.set(currency,group)}
 return <section><h2>Recorded spending</h2>{Array.from(totals,([currency,group])=><div key={currency}><strong>{currency}</strong><Chart data={Array.from(group,([label,value])=>({label,value}))} unit={currency}/></div>)}</section>
 }
 if(kind==="sport"||kind==="workout"){
 const sessions=rows.filter(r=>r.status==="completed"),minutes=sessions.reduce((total,r)=>total+number(r.details.duration),0);
 const week=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return {label:d.toLocaleDateString(undefined,{weekday:"short"}),value:sessions.filter(r=>r.day===localDate(d)).reduce((sum,r)=>sum+number(r.details.duration),0)}});
 return <section><h2>Training history</h2><p>{sessions.length} completed sessions · {minutes} logged minutes</p><Chart data={week} unit="minutes"/></section>
 }
 if(kind==="wellness"){const groups=new Map<string,RecordItem[]>();for(const r of rows){const key=r.title+" · "+String(r.details.unit||"units");groups.set(key,[...(groups.get(key)||[]),r])}return <section><h2>Health history</h2>{Array.from(groups,([label,items])=><div key={label}><strong>{label}</strong><Chart unit={label} data={items.sort((a,b)=>a.day.localeCompare(b.day)).slice(-30).map(r=>({label:r.day.slice(5),value:number(r.details.amount)}))}/></div>)}</section>}
 if(kind==="goal"||kind==="book")return <section><h2>{kind==="goal"?"Milestone progress":"Learning progress"}</h2>{rows.map(r=><div key={r.id}><span>{r.title} · {number(r.details.progress)}%</span><progress max={100} value={number(r.details.progress)} /></div>)}</section>;
 return null
}
function Chart({data,unit}:{data:{label:string;value:number}[];unit:string}){
 return <div style={{width:"100%",height:195}}><ResponsiveContainer><BarChart data={data}><CartesianGrid vertical={false} stroke="#c6d1c1"/><XAxis dataKey="label" tick={{fontSize:11}}/><YAxis width={40}/><Tooltip/><Bar dataKey="value" name={unit} fill="#507c68" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>
}