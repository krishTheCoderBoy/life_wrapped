"use client";
import ProfilePhoto from "./ProfilePhoto";
import {FormEvent,useState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {api} from "@/lib/api";
type User={name:string;email:string;verified:boolean};
export default function Profile(){
 const router=useRouter();
 const [user,setUser]=useState<User|null>(null),[status,setStatus]=useState("");
 useEffect(()=>{api<User>("account").then(setUser).catch(e=>setStatus(e.message))},[]);
 async function rename(e:FormEvent<HTMLFormElement>){e.preventDefault();try{await api("account","PUT",Object.fromEntries(new FormData(e.currentTarget)));setStatus("Profile saved.")}catch(e){setStatus((e as Error).message)}}
 async function remove(e:FormEvent<HTMLFormElement>){e.preventDefault();const password=new FormData(e.currentTarget).get("password");if(!confirm("Permanently delete this account and all planner records?"))return;try{await api("account","DELETE",{password});router.replace("/");router.refresh()}catch(e){setStatus((e as Error).message)}}
 return <section>{user&&<><ProfilePhoto/><form onSubmit={rename}><label>Display name<input name="name" required defaultValue={user.name}/></label><button>Save name</button></form><p>{user.email} · {user.verified?"Verified":"Unverified"}</p>{!user.verified&&<button onClick={()=>api("account/verification","POST").then(()=>setStatus("Check your email for the verification link.")).catch(e=>setStatus(e.message))}>Send verification email</button>}<p><a download="life-wrapped.json" href="/api/account/export">Export my data</a></p><details><summary>Delete account</summary><form onSubmit={remove}><label>Confirm password<input required type="password" name="password" autoComplete="current-password"/></label><button>Delete account permanently</button></form></details></>}<p role="status">{status}</p></section>
}