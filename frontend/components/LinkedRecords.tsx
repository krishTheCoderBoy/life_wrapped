import type {RecordItem} from "@/lib/api";
export default function LinkedRecords({rows,record}:{rows:RecordItem[];record:Partial<RecordItem>}){
 return <>{[["goal","Linked goal"],["task","Linked task"],["habit","Linked habit"]].filter(([kind])=>kind!==record.kind).map(([kind,label])=><label key={kind}>{label}<select name={"link_"+kind} defaultValue={String(record.details?.["link_"+kind]||"")}><option value="">None</option>{rows.filter(r=>r.kind===kind&&r.id!==record.id).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>)}</>
}