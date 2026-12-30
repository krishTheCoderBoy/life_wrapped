"use client";
import {useState} from "react";
import {api,RecordItem} from "@/lib/api";
type Item={label:string;done:boolean};
export default function Checklist({row,reload}:{row:RecordItem;reload:()=>Promise<void>}){
 const [value,setValue]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const list:Item[]=Array.isArray(row.details.checklist)?row.details.checklist.filter(i=>typeof i?.label==="string"):[];
 async function save(items:Item[]){setBusy(true);try{await api("entries/"+row.id,"PUT",{...row,details:{...row.details,checklist:items}});await reload();setValue("");setError("")}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <details><summary>{row.kind==="trip"?"Packing list":row.kind==="goal"?"Milestones":"Checklist"} · {list.filter(i=>i.done).length}/{list.length}</summary>{list.map((i,index)=><label key={index}><input type="checkbox" checked={i.done} disabled={busy} onChange={()=>save(list.map((v,k)=>index===k?{...v,done:!v.done}:v))}/>{i.label}</label>)}<form onSubmit={e=>{e.preventDefault();if(value.trim())void save([...list,{label:value.trim(),done:false}])}}><label>Add item<input value={value} maxLength={120} onChange={e=>setValue(e.target.value)}/></label><button disabled={busy||!value.trim()}>Add item</button></form>{error&&<p role="alert">{error}</p>}</details>
}