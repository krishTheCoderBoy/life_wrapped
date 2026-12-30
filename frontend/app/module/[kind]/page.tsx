import {notFound} from "next/navigation";
import {modules} from "@/lib/modules";
import ModuleEditor from "@/components/ModuleEditor";
export default async function Page({params}:{params:Promise<{kind:string}>}){
 const {kind}=await params,m=modules.find(x=>x.kind===kind);
 if(!m)notFound();
 return <ModuleEditor module={m}/>
}