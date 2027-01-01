const minutes=value=>{
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value||''))return null
 const [h,m]=value.split(':').map(Number)
 return h*60+m
}
export function endOf(start,duration){
 const n=minutes(start)
 if(n===null)return ''
 const end=Math.min(1440,n+Math.max(1,Math.round(Number(duration)||30)))
 return String(Math.floor(end/60)%24).padStart(2,'0')+':'+String(end%60).padStart(2,'0')
}
export function rangeFields(d={},id='',required=false){
 const start=minutes(d.time)===null?'':d.time
 const end=minutes(d.end_time)===null?endOf(start,d.duration):d.end_time
 const field=(name,label,value)=>`<label>${label}<input type="time" ${required?'required':''} ${id?'id="proposal-'+name+'-'+id+'"':'name="'+name+'"'} value="${value}"></label>`
 return `<div class="clock-pair" data-length="${Number(d.duration)||30}">${field('time','Start time',start)}${field('end_time','End time',end)}</div>`
}
export function rangeValues(time,end_time){
 if(!time&&!end_time)return {}
 const start=minutes(time),end=minutes(end_time)
 if(start===null||end===null)throw Error('Choose both a start and an end time.')
 const duration=(end===0?1440:end)-start
 if(duration<=0||duration===1440)throw Error('Choose a later end time. Midnight ends the day.')
 return {time,end_time,duration}
}
export function withRange(details,time,end){
 const next={...details}
 if(!time&&!end){
  if(details.time)delete next.duration
  delete next.time
  delete next.end_time
  return next
 }
 return {...next,...rangeValues(time,end)}
}
document.addEventListener('change',event=>{
 const pair=event.target.closest('.clock-pair')
 if(!pair)return
 const [start,end]=pair.querySelectorAll('input')
 if(event.target===start&&(!start.value||!end.value||end.value!=='00:00'&&end.value<=start.value))end.value=endOf(start.value,pair.dataset.length)
})
export function presetStart(time){
 const form=document.querySelector('#entry-form')
 form.elements.time.value=time
 form.elements.end_time.value=endOf(time,form.querySelector('.clock-pair').dataset.length)
}
