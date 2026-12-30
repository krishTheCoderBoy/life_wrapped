export default function ResourceLink({value}:{value:unknown}){
 if(typeof value!=="string")return null;
 let url:URL;try{url=new URL(value)}catch{return null}
 if(url.protocol!=="https:")return null;
 const id=url.hostname==="youtu.be"?url.pathname.slice(1):["www.youtube.com","youtube.com"].includes(url.hostname)?url.searchParams.get("v"):null;
 return <div><a href={url.href} target="_blank" rel="noreferrer">Open learning resource ↗</a>{id&&/^[\w-]{11}$/.test(id)&&<details><summary>Watch tutorial</summary><iframe title="Saved learning tutorial" loading="lazy" allowFullScreen src={"https://www.youtube-nocookie.com/embed/"+id}/></details>}</div>
}