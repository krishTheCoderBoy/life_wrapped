"use client";
import {useEffect,useRef,ReactNode} from "react";
import gsap from "gsap";
export default function LandscapeMotion({children}:{children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{const el=ref.current;if(!el)return;
 const media=gsap.matchMedia();media.add("(prefers-reduced-motion: no-preference) and (hover: hover)",()=>{
 const move=gsap.quickTo(el,"x",{duration:.6,ease:"power2.out"});
 const parent=el.parentElement;if(!parent)return;
 function pointer(e:PointerEvent){const b=parent!.getBoundingClientRect();move(((e.clientX-b.left)/b.width-.5)*12)}
 function leave(){move(0)}
 parent.addEventListener("pointermove",pointer);parent.addEventListener("pointerleave",leave);return()=>{parent.removeEventListener("pointermove",pointer);parent.removeEventListener("pointerleave",leave)}
 });return()=>media.revert()},[]);
 return <div className="landscape-motion" ref={ref}>{children}</div>
}