"use client";
import {useEffect,useState,FormEvent} from "react";
import Profile from "@/components/Profile";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {api} from "@/lib/api";
type Prefs={timezone:string;currency:string;workflows:string[]};
type Notice={kind:string;created:number;body:string};
const labels:Record<string,string>={morning:"Morning briefing",afternoon:"Afternoon check-in",evening:"Evening reflection",sunday:"Sunday Letter",reminders:"Scheduled reminders",hydration:"Water breaks (every two hours, 9 am to 7 pm)"};
export default function Account(){
 const router=useRouter();
 const [prefs,setPrefs]=useState<Prefs|null>(null),[notices,setNotices]=useState<Notice[]>([]),[error,setError]=useState(""),[status,setStatus]=useState("");
 useEffect(()=>{Promise.all([api<Prefs>("preferences"),api<Notice[]>("notifications")]).then(([p,n])=>{setPrefs(p);setNotices(n)}).catch(e=>setError(e.message))},[]);
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setError("");try{setPrefs(await api<Prefs>("preferences","PUT",{timezone:f.get("timezone"),currency:f.get("currency"),workflows:f.getAll("workflow")}));setStatus("Preferences saved.")}catch(e){setError((e as Error).message)}}
 return <main className="editor"><header><Link href="/">← Daily landscape</Link></header><h1>Account</h1><Profile/>{error&&<p role="alert">{error}</p>}
 {prefs&&<form className="entryform" onSubmit={save}><label>Timezone<input name="timezone" required defaultValue={prefs.timezone} list="zones"/></label><datalist id="zones">{[Intl.DateTimeFormat().resolvedOptions().timeZone,"UTC","Asia/Kolkata","Europe/London","America/New_York"].filter((z,i,a)=>a.indexOf(z)===i).map(z=><option key={z}>{z}</option>)}</datalist><label>Currency<input name="currency" required maxLength={3} pattern="[A-Z]{3}" defaultValue={prefs.currency}/></label><fieldset><legend>Scheduled briefings</legend>{Object.entries(labels).map(([key,label])=><label key={key} style={{display:"flex",alignItems:"center"}}><input type="checkbox" name="workflow" value={key} defaultChecked={prefs.workflows.includes(key)}/>{label}</label>)}</fieldset><button>Save preferences</button><p role="status">{status}</p></form>}
 <section><h2>Notifications</h2>{notices.length?notices.map(n=><article key={n.kind+n.created}><div><strong>{labels[n.kind]}</strong><p>{n.body}</p></div></article>):<p>Your briefings will appear here.</p>}</section>
 <button onClick={async()=>{try{await api("logout","POST");router.replace("/");router.refresh()}catch(e){setError((e as Error).message)}}}>Sign out</button></main>
}