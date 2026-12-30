"use client";
import {FormEvent,useState} from "react";
import {api} from "@/lib/api";
export default function Onboarding({finish}:{finish:()=>void}){
 const [error,setError]=useState("");
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();try{await api("preferences","PUT",{...Object.fromEntries(new FormData(e.currentTarget)),workflows:[]});finish()}catch(e){setError((e as Error).message)}}
 return <section><h2>Set up your planner</h2><form className="entryform" onSubmit={save}><label>Local timezone<input name="timezone" required defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone}/></label><label>Preferred currency<input name="currency" defaultValue="INR" required pattern="[A-Z]{3}" maxLength={3}/></label><button>Save preferences</button> <button type="button" onClick={finish}>Skip for now</button></form>{error&&<p role="alert">{error}</p>}</section>
}