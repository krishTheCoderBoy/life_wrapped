"use client";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
export default function ProfilePhoto(){
 const [photo,setPhoto]=useState(""),[error,setError]=useState("");
 useEffect(()=>{api<{image:string}>("account/image").then(r=>setPhoto(r.image)).catch(e=>setError(e.message))},[]);
 async function upload(file?:File){if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>512000){setError("Choose a JPEG, PNG or WebP image under 500 KB.");return}
 const reader=new FileReader();reader.onload=async()=>{const image=String(reader.result);try{await api("account/image","PUT",{image});setPhoto(image);setError("")}catch(e){setError((e as Error).message)}};reader.readAsDataURL(file)}
 return <div>{photo&&<div role="img" aria-label="Profile photo" style={{width:72,height:72,borderRadius:"50%",backgroundSize:"cover",backgroundPosition:"center",backgroundImage:"url("+photo+")"}}/>}<label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>upload(e.target.files?.[0])}/></label>{error&&<p role="alert">{error}</p>}</div>
}