import {presetStart} from './time-range.js'
export function planning({user,by,editor,today,dayMinute,esc,api,load,render,toast}){
 const key=()=> 'lw-hours:'+user().email
 const hours=()=> (localStorage.getItem(key())||'08:00,21:00').split(',')
 const time=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')
 const duration=t=>Math.max(1,Math.ceil(Number(t.details.duration)||30))
 const ordered=()=>by('task',today()).filter(t=>t.status!=='completed').sort((a,b)=>Number(!!b.details.starred)-Number(!!a.details.starred))
 const unscheduled=()=>ordered().filter(t=>dayMinute(t.details.time)===null)
 function availability(exclude=[]){
  const [start,stop]=hours().map(dayMinute),now=new Date()
  const from=Math.max(start,now.getHours()*60+now.getMinutes()+1)
  const free=Array.from({length:1440},(_,i)=>i>=from&&i<stop)
  for(const kind of ['task','event','workout','habit','sport','trip','bill']){
   for(const t of by(kind,today())){
    const n=dayMinute(t.details.time)
    if(n!==null&&!exclude.includes(t.id)&&t.status!=='completed')free.fill(false,n,n+duration(t))
   }
  }
  return free
 }
 function start(drafts=[]){
  const tasks=unscheduled()
  if(tasks.length&&!drafts.length)return preview(tasks)
  const dialog=document.querySelector('#editor')
  dialog.innerHTML=`<form id="day-priorities">
   <div class="panel-head"><h2>Plan my day</h2><button type="button" class="plain" aria-label="Close">&times;</button></div>
   <p>${ordered().length?'Your remaining tasks already have times.':'No tasks are waiting for a time.'} Add priorities below and I will fit them around your schedule.</p>
   <label>Your priorities<textarea required rows="5" maxlength="2000" placeholder="One per line, for example&#10;Review interview notes&#10;Go for a walk">${esc(drafts.map(t=>t.title).join('\n'))}</textarea></label>
   <label>Time per task<select>${[5,10,15,20,30,45,60,90,120].map(n=>`<option value="${n}" ${n===(drafts[0]?.details.duration||30)?'selected':''}>${n} minutes</option>`).join('')}</select></label>
   <p role="alert"></p><button class="primary">Preview schedule</button></form>`
  const form=dialog.querySelector('form')
  form.querySelector('.plain').onclick=()=>dialog.close()
  form.onsubmit=e=>{
   e.preventDefault()
   const titles=form.querySelector('textarea').value.split('\n').map(t=>t.trim()).filter(Boolean)
   if(!titles.length||titles.length>20||titles.some(t=>t.length>160)){
    form.querySelector('[role=alert]').textContent='Enter 1 to 20 tasks, up to 160 characters per line.'
    return
   }
   preview(titles.map(title=>({title,day:today(),kind:'task',status:'pending',details:{duration:Number(form.querySelector('select').value)}})))
  }
  if(!dialog.open)dialog.showModal()
  form.querySelector('textarea').focus()
 }
 function preview(items,delay=0){
  const free=availability(items.map(t=>t.id))
  const changes=items.map(t=>{
   const old=dayMinute(t.details.time),length=duration(t)
   let n=old===null?0:old+delay
   while(n+length<=1440){
    const clash=free.slice(n,n+length).indexOf(false)
    if(clash===-1){
     free.fill(false,n,n+length)
     const details={...t.details,time:time(n),duration:length}
     if(details.end_time)details.end_time=time(n+length)
     return {...t,details}
    }
    n+=clash+1
   }
   return null
  })
  const dialog=document.querySelector('#editor')
  const drafts=items.filter(t=>!t.id)
  const blocked=(delay||drafts.length)&&changes.includes(null)
  dialog.innerHTML=`<form id="plan-preview"><div class="panel-head"><h2>${delay?'Running late':'Plan my day'}</h2><button class="plain" type="button" aria-label="Close">&times;</button></div>
  <p class="muted">${hours().join(' – ')} · ${delay?'Fixed events stay where they are.':'Unscheduled tasks use the next available time. Only the listed times will be saved.'}</p>
  ${delay?`<div class="tool-actions">${[15,30,45,60].map(n=>`<button type="button" class="${delay===n?'primary':'secondary'}" data-delay="${n}">${n}m</button>`).join('')}</div>`:''}
  ${items.map((t,i)=>`<div class="focus-line"><span>${esc(t.title)}</span><b>${changes[i]?changes[i].details.time+' · '+duration(t)+' min':'No space today'}</b></div>`).join('')||'<p>No remaining tasks to move.</p>'}
  <p role="alert">${changes.includes(null)?(blocked?'Not enough free time. Try fewer or shorter tasks, or change your planning hours in Settings.':'Tasks without space will remain unscheduled. Check planning hours in Settings.'):''}</p>
  ${drafts.length?'<button type="button" class="secondary" id="edit-draft">Edit priorities</button>':''}
  <button class="primary" ${blocked||!changes.some(Boolean)?'disabled':''}>Apply schedule</button></form>`
  if(drafts.length)dialog.querySelector('#edit-draft').onclick=()=>start(drafts)
  dialog.querySelectorAll('[data-delay]').forEach(b=>b.onclick=()=>preview(items,+b.dataset.delay))
  dialog.querySelector('.plain').onclick=()=>dialog.close()
  dialog.querySelector('form').onsubmit=async e=>{
   e.preventDefault()
   const button=e.target.querySelector(':scope > button.primary')
   if(button.disabled)return
   button.disabled=true
   dialog.querySelectorAll('[data-delay],#edit-draft').forEach(b=>b.disabled=true)
   let saved=0
   try{
    for(const change of changes.filter(Boolean).reverse()){
     if(change.id)await api('/entries/'+change.id,'PUT',change)
     else await api('/entries','POST',change)
     saved++
    }
    await load();dialog.close();render();toast('Scheduled '+saved+(saved===1?' task':' tasks'))
   }catch(error){
    dialog.querySelector('[role=alert]').textContent=`${saved} saved. ${error.message}`
    if(saved){await load();dialog.close();render();toast(saved+' saved. '+error.message)}else {
     button.disabled=false
     dialog.querySelectorAll('[data-delay],#edit-draft').forEach(b=>b.disabled=false)
    }
   }
  }
  if(!dialog.open)dialog.showModal()
 }
 const fmt=n=>n?[(n>=60?Math.floor(n/60)+'h':''),n%60?n%60+'m':''].filter(Boolean).join(' '):'0m'
 let lastMinute='',slots=[]
 function refresh(){
  const now=new Date(),clock=now.getHours()*60+now.getMinutes()
  if(clock===lastMinute)return
  lastMinute=clock
  const free=availability()
  document.querySelectorAll('[data-period]').forEach(period=>{
   const start=+period.dataset.period,end=start+360
   const marker=period.querySelector('.minute-line')
   marker.hidden=clock<start||clock>=end
   marker.style.left=(clock-start)/3.6+'%'
   marker.firstElementChild.textContent=time(clock)
   period.querySelector('small').textContent=clock>=end?'done':fmt(free.slice(start,end).filter(Boolean).length)+' free'
  })
  const current=slots.find(t=>t.start<=clock&&clock<t.start+t.duration)
  const summary=document.getElementById('now-title')
  if(summary)summary.textContent=current?', now '+current.r.title:''
 }
 function summary(timed,occupied,bars){
  slots=timed
  lastMinute=''
  const tasks=unscheduled()
  const periods=timed.some(t=>t.start<360)?[0,360,720,1080]:[360,720,1080]
  const lanes=periods.map(start=>{
   const ends=[]
   const blocks=timed.map(({r,start:n,duration},i)=>{
    const left=Math.max(start,n),right=Math.min(start+360,n+duration)
    if(left>=right)return ''
    let lane=ends.findIndex(t=>t<=left)
    if(lane<0)lane=ends.length
    ends[lane]=right
    return `<button class="agenda-block" data-start="${n}" data-end="${n+duration}" data-edit="${esc(r.id)}" ${r.kind!=='task'?'data-fixed':''} title="${esc(r.title)} &middot; ${time(n)}&ndash;${time(n+duration)}" style="--block:${['#4358ed','#ed4c6e','#8050ee','#00a487','#e59409'][i%5]};left:${(left-start)/3.6}%;width:${(right-left)/3.6}%;top:${27+lane*62}px">
    <b>${esc(r.title)}</b><span>${time(n)}&ndash;${time(n+duration)}</span></button>`
   }).join('')
   return `<div class="period-row" data-period="${start}"><div><i>${['&#9790;','&#9788;','&#9728;','&#9790;'][start/360]}</i><b>${['Night','Morning','Afternoon','Evening'][start/360]}</b><small></small></div>
    <div class="period-track" style="height:${32+Math.max(1,ends.length)*62}px">
    ${Array.from({length:6},(_,i)=>`<button class="hour-cell" data-hour-slot="${start+i*60}" aria-label="Add event at ${time(start+i*60)}">${time(start+i*60)}</button>`).join('')}${blocks}<div class="minute-line" hidden><b></b></div></div></div>`
  }).join('')
  return `<section class="panel day-board"><div class="day-title"><div><h2>Your day</h2><span>${fmt(occupied.reduce((a,b)=>a+b,0))} planned<b id="now-title"></b></span></div>
  <button class="secondary" id="shift-day">&#9201; Running late</button>
  <details class="more-menu"><summary>More &#8964;</summary><div><button data-add="event">+ Event</button><button id="templates">Day templates</button><button id="toggle-load">Busy hours</button><button id="jump-session">Focus timer</button><button data-print="today">Print today</button><button data-print="week">Print this week</button></div></details></div>
  <div class="day-chips"><b>${tasks.length} to plan</b>${tasks.map((t,i)=>`<button data-slot="${esc(t.id)}" ${i>1?'hidden':''}>${esc(t.title)}</button>`).join('')}
  ${tasks.length>2?`<button class="link" id="more-tasks">${tasks.length-2} more</button>`:''}
  <button class="primary" id="plan-day" >&#10023; Plan my day</button></div>
  <div class="day-lanes"><div>${lanes}</div></div><div id="busy-view" hidden>${bars}</div></section>`
 }
 function settings(){
  const [start,end]=hours()
  return `<form id="plan-hours"><p>Set the hours Plan my day can use on this device.</p><div class="form-grid"><label>Start planning at<input type="time" required name="start" value="${esc(start)}"></label><label>Stop planning at<input type="time" required name="stop" value="${esc(end)}"></label></div><button class="primary">Save hours</button></form>`
 }
 function bind(){
  const form=document.querySelector('#plan-hours')
  if(form)form.onsubmit=e=>{
   e.preventDefault()
   const {start,stop}=form.elements
   if(start.value>=stop.value)return toast('Choose a later stop time.')
   localStorage.setItem(key(),start.value+','+stop.value)
   toast('Planning hours saved')
  }
  const plan=document.querySelector('#plan-day')
  if(!plan)return
  refresh()
  const more=document.querySelector('#more-tasks')
  if(more)more.onclick=()=>{
   document.querySelectorAll('[data-slot]').forEach(el=>el.hidden=false)
   more.remove()
  }
  const menu=document.querySelector('.day-board details')
  menu.onclick=e=>{if(e.target.closest('button'))menu.open=false}
  document.querySelector('#toggle-load').onclick=()=>{
   const bars=document.querySelector('#busy-view')
   bars.hidden=!bars.hidden
  }
  document.querySelectorAll('.period-track').forEach(track=>{
   track.querySelectorAll('[data-hour-slot]').forEach(cell=>cell.onclick=()=>{
    editor('event');presetStart(time(+cell.dataset.hourSlot))
   })
   track.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-planner'))e.preventDefault()}
   track.ondrop=e=>{
    e.preventDefault()
    const id=e.dataTransfer.getData('application/x-planner'),item=ordered().find(t=>t.id===id)
    if(!item)return
    const rect=track.getBoundingClientRect()
    const start=+track.parentElement.dataset.period+15*Math.max(0,Math.min(23,Math.floor(24*(e.clientX-rect.left)/rect.width)))
    editor('task',item);presetStart(time(start))
   }
  })
  plan.onclick=()=>start()
  document.querySelector('#shift-day').onclick=()=>preview(ordered().filter(t=>dayMinute(t.details.time)!==null).sort((a,b)=>a.details.time.localeCompare(b.details.time)),30)
  document.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>preview(unscheduled().filter(t=>t.id===b.dataset.slot)))
 }
 return {bind,summary,settings,refresh,start}
}
