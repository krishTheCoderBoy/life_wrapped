import {RecordItem} from "@/lib/api";
import {localDate} from "@/lib/summary";
export default function PreviewStats({kind,rows}:{kind:string;rows:RecordItem[]}){
 if(!rows.length)return null;
 const today=localDate(new Date()),start=new Date();start.setDate(start.getDate()-6);
 const week=rows.filter(r=>r.day>=localDate(start)&&r.day<=today),done=week.filter(r=>r.status==="completed"),next=rows.filter(r=>r.day>=today&&r.status!=="completed").sort((a,b)=>a.day.localeCompare(b.day))[0];
 if(kind==="workout"||kind==="sport")return <><p>{done.length} sessions completed in seven days · {done.reduce((s,r)=>s+(Number(r.details.duration)||0),0)} min</p>{next&&<p>Next · {next.title} · {next.day}</p>}</>;
 if(kind==="goal"||kind==="book"){const r=rows[rows.length-1];return <p>{r.title} · {Number(r.details.progress)||0}%</p>}
 return <p>{week.length} entries in the past seven days</p>
}