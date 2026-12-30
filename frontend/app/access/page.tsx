"use client";
import {FormEvent,useEffect,useState} from "react";
import Link from "next/link";
import {api} from "@/lib/api";
export default function Access(){
 const [token,setToken]=useState(""),[mode,setMode]=useState("recovery"),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const frame=requestAnimationFrame(()=>{const [action,value]=location.hash.slice(1).split("/");if(value&&["reset","verify"].includes(action)){setMode(action);setToken(value);history.replaceState(null,"",location.pathname)}});return()=>cancelAnimationFrame(frame)},[]);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);try{await api("account/"+mode,"POST",mode==="recovery"?data:{...data,token});setMessage(mode==="recovery"?"If your address is registered, check your inbox.":mode==="verify"?"Your email is verified.":"Password updated. Sign in with your new password.");setMode("done")}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}
 return <main className="editor"><header><Link href="/">← Sign in</Link></header><h1>{mode==="verify"?"Verify your email":mode==="done"?"Account access":"Reset password"}</h1>{mode!=="done"&&<form className="entryform" onSubmit={submit}>{mode==="recovery"&&<label>Email<input type="email" name="email" required/></label>}{mode==="reset"&&<label>New password<input type="password" name="password" minLength={8} autoComplete="new-password" required/></label>}<button disabled={busy}>{mode==="recovery"?"Send reset link":mode==="verify"?"Verify email":"Save password"}</button></form>}<p role="status">{message}</p></main>
}