"use client";
import {useEffect,useState} from "react";
export default function ThemeControl(){
 const [dark,setDark]=useState(false);
 useEffect(()=>{const frame=requestAnimationFrame(()=>{const stored=localStorage.getItem("life-theme");const d=stored?stored==="dark":matchMedia("(prefers-color-scheme: dark)").matches;setDark(d);document.documentElement.dataset.theme=d?"dark":"light"});return()=>cancelAnimationFrame(frame)},[]);
 return <button className="theme" aria-pressed={dark} onClick={()=>{setDark(!dark);document.documentElement.dataset.theme=dark?"light":"dark";localStorage.setItem("life-theme",dark?"light":"dark")}}>{dark?"Light mode":"Dark mode"}</button>
}