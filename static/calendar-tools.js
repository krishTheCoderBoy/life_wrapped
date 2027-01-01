// Local and UTC events only. Skip unsupported timezone and recurrence rules explicitly.
export function readCalendar(text,localDate){
 const entries=[]
 let skipped=0
 for(const part of text.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)){
  const fields=part.split('END:VEVENT')[0].split(/\r?\n/)
  const field=name=>fields.find(s=>s.startsWith(name+':')||s.startsWith(name+';'))?.split(':').slice(1).join(':')
  const parse=value=>{
   const m=/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(value)
   if(!m)return null
   const d=new Date(m[1]+'-'+m[2]+'-'+m[3]+'T'+(m[4]||'00')+':'+(m[5]||'00')+':00'+(m[7]||''))
   return Number.isFinite(+d)?d:null
  }
  const start=parse(field('DTSTART')),end=parse(field('DTEND'))
  const title=field('SUMMARY')?.replace(/\\([,;])/g,'$1').trim().slice(0,160)
  if(!title||!start||field('RRULE')||field('STATUS')==='CANCELLED'||fields.some(s=>/^DT(START|END);.*TZID=/.test(s))){skipped++;continue}
  const details={notes:field('LOCATION')||''}
  if(field('DTSTART').includes('T')){
   details.time=start.toTimeString().slice(0,5)
   if(end>start)details.duration=Math.round((end-start)/60000)
  }
  entries.push({kind:'event',title,day:localDate(start),status:'pending',details})
 }
 return {entries,skipped}
}

export function calendarTools({data,today,localDate,esc,api,load,render,toast,user,week,selectedDay}){
 const key='lw-templates:'+user.email
 const templates=()=>JSON.parse(localStorage.getItem(key)||'[]')
 const dialog=document.getElementById('editor')
 const events=()=>data.filter(r=>['event','task','habit','sport','workout','bill','trip'].includes(r.kind))
 const items=day=>events().filter(r=>r.day===day).sort((a,b)=>(a.details.time||'99').localeCompare(b.details.time||'99'))
 function print(days){
  const sheet=document.createElement('section')
  sheet.id='print-planner'
  sheet.innerHTML=days.map(day=>`<article><h2>${esc(day)}</h2>${items(day).map(t=>`<p>${esc(t.details.time||'Anytime')} &nbsp; ${esc(t.title)} · ${esc(t.status)}</p>`).join('')||'<p>Open day</p>'}</article>`).join('')
  document.body.append(sheet)
  try{window.print()}finally{sheet.remove()}
 }
 function preview(records,skipped=0){
  const unique=r=>JSON.stringify([r.kind,r.title,r.day,r.details.time||''])
  const known=new Set(data.map(unique))
  const fresh=records.filter(r=>{const id=unique(r);if(known.has(id))return false;known.add(id);return true})
  dialog.innerHTML=`<div class="panel-head"><h2>Review entries</h2><button class="plain" aria-label="Close">&times;</button></div>
   <p>${fresh.length} new · ${records.length-fresh.length} already listed · ${skipped} unsupported</p>
   ${skipped?'<p>Recurring events, named time zones, cancellations and incomplete records are skipped.</p>':''}
   <div class="restore-list">${fresh.map(r=>`<p>${esc(r.day)} · ${esc(r.details.time||'Anytime')} &nbsp; ${esc(r.title)}</p>`).join('')}</div>
   <button class="primary" ${fresh.length?'':'disabled'}>Add entries</button>`
  if(!dialog.open)dialog.showModal()
  dialog.querySelector('.plain').onclick=()=>dialog.close()
  dialog.querySelector('.primary').onclick=async e=>{
   e.target.disabled=true
   let saved=0
   try{
    for(const entry of fresh){await api('/entries','POST',entry);saved++}
    toast('Added '+saved+' entries')
   }catch(err){toast(saved+' saved. '+err.message)}
   finally{dialog.close();await load();render()}
  }
 }
 function manager(){
  const list=templates(),current=items(today()).filter(r=>['task','event'].includes(r.kind))
  dialog.innerHTML=`<div class="panel-head"><h2>Day templates</h2><button class="plain">Close</button></div>
  <p>Save today's ${current.length} tasks and events on this device.</p>
  <form class="tool-form"><input required maxlength="60" placeholder="Template name"><button class="primary" ${current.length?'':'disabled'}>Save</button></form>
  <label>Use on<input type="date" value="${today()}"></label>
  ${list.map((t,i)=>`<div class="tool-line"><b>${esc(t.name)}</b><button data-use="${i}" class="secondary">Use</button><button data-remove="${i}" class="plain">Remove</button></div>`).join('')}`
  if(!dialog.open)dialog.showModal()
  dialog.querySelector('.plain').onclick=()=>dialog.close()
  const save=()=>{localStorage.setItem(key,JSON.stringify(list));manager()}
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   list.push({name:e.target.querySelector('input').value,items:current.map(({kind,title,details:{time,duration,category}})=>({kind,title,details:{time,duration,category}}))})
   save()
  }
  dialog.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{
   const day=dialog.querySelector('[type=date]').value
   if(day)preview(list[b.dataset.use].items.map(x=>({...x,status:'pending',day})))
  })
  dialog.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{list.splice(+b.dataset.remove,1);save()})
 }
 document.querySelectorAll('[data-print]').forEach(b=>b.onclick=()=>{
  if(b.dataset.print==='today')return print([today()])
  const start=new Date(selectedDay+'T12:00')
  start.setDate(start.getDate()-(start.getDay()+6)%7)
  print(week.map((_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return localDate(d)}))
 })
 const templatesButton=document.getElementById('templates')
 if(templatesButton)templatesButton.onclick=manager
 for(const id of ['import-cal','restore-json']){
  const field=document.getElementById(id)
  if(!field)continue
  field.onchange=async()=>{
   const file=field.files[0];field.value=''
   if(!file)return
   try{
    if(file.size>3000000)throw Error('Choose a file under 3 MB.')
    const text=await file.text()
    if(id==='import-cal'){
     const {entries,skipped}=readCalendar(text,localDate)
     preview(entries,skipped)
    }else{
     const raw=JSON.parse(text)
     if(!Array.isArray(raw))throw Error('Choose a planner entries export.')
     const rows=[]
     for(const r of raw){
      if(!r?.details||typeof r.title!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.day)||r.details.pdf_attachment||r.details.photo_attachment)continue
      const details={}
      for(const [name,v] of Object.entries(r.details)){
       if(['repeat','occurrences','__proto__','prototype','constructor','link_task','link_goal','link_habit'].includes(name))continue
       if(['string','number','boolean'].includes(typeof v))details[name]=v
      }
      rows.push({kind:r.kind,title:r.title,day:r.day,status:r.status,details})
     }
     preview(rows,raw.length-rows.length)
    }
   }catch(e){toast(e.message)}
  }
 }
}
