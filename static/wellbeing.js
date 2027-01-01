const groups=[['Vegetables',3,'#0ca371'],['Protein',2,'#eb4869'],['Grains',2,'#f5a700'],['Fruit',2,'#8061ff']]
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
const $=s=>document.querySelector(s)
export function stepGoal(by){
 return Math.max(1,Number(by('wellness').find(r=>r.details.metric==='stepGoal')?.details.amount)||8000)
}
export function wellbeing({by,today,localDate,panel,esc}){
 const daily=by('wellness',today())
 const totals=groups.map(([name,max])=>Math.min(max,daily.filter(t=>t.details.metric==='portion'&&t.details.category===name).length))
 const total=totals.reduce((a,b)=>a+b,0)
 const plate=panel("Today's plate",`<p>${total} of 9 portions · Tap a section to add one</p>
 <div class="food-chart">${groups.map(([name,max,color],i)=>`<button style="--h:${color};--size:${100*totals[i]/max}%" aria-label="Add ${name}" data-food="${i}" title="${name} ${totals[i]}/${max}" ${totals[i]>=max?'disabled':''}><i></i></button>`).join('')}<b>${Math.round(total/9*100)}%</b></div>
 ${groups.map(([name,max,color],i)=>`<div class="food-row" style="--h:${color}"><button data-food="${i}" ${totals[i]>=max?'disabled':''}>● ${name}</button> <span>${totals[i]}/${max}</span><button aria-label="Remove one ${name}" data-less="${i}" ${!totals[i]?'disabled':''}>−</button><div><i style="width:${totals[i]*100/max}%"></i></div></div>`).join('')}`)
 const index=(new Date().getDay()+6)%7
 const week=days.map((_,i)=>{const d=new Date();d.setDate(d.getDate()+i-index);return localDate(d)})
 const values=week.map(d=>by('wellness',d).filter(r=>String(r.details.unit).toLowerCase()==='steps').reduce((sum,r)=>sum+Number(r.details.amount||0),0))
 const goal=stepGoal(by),peak=Math.max(goal*1.2,...values),count=values[index]
 const steps=panel('Steps',`<p>${count>=goal?'Goal reached!':(goal-count).toLocaleString()+' more to go'}</p><span class="step-count">${count.toLocaleString()}</span> / ${goal.toLocaleString()} steps
 <svg class="walk-art" viewBox="0 0 330 100" role="img" aria-label="Walking progress">
 <path fill="#cde9d2" d="M0 76Q64 65 160 76T330 67V100H0Z"/>
 <g stroke="#65716a" stroke-width="2"><path d="M154 55V37m10 20V40"/><circle cx="154" cy="37" r="7" fill="#53a16a"/><circle cx="164" cy="40" r="6" fill="#419063"/></g>
 <path d="M80 38V25H94V38Z" fill="white"/><path d="M76 25L87 16L98 25" fill="coral"/><path d="M86 38v-6" stroke="#455eea" stroke-width="4"/>
 <path d="M311 26V4l14 5-14 5" stroke="#bc8538" fill="#ffbb38"/>
 <path id="trail" d="M12 78C65 85 65 13 151 48S221 72 271 43Q296 22 317 26" fill="none" stroke="white" stroke-width="8" stroke-linecap="round"/>
 <use href="#trail" style="display:none"/>
 <path id="walked" fill="none" stroke="#06a475" stroke-width="3" stroke-linecap="round"/>
 <g id="walker" data-fraction="${Math.min(1,count/goal)}"><circle cy="-17" r="4" fill="#faab72"/><path stroke="#364ad5" stroke-width="4" d="M-4 -20h9"/><path stroke="#09a379" stroke-width="6" d="M0 -13v7"/><path stroke="#253556" stroke-width="2.5" fill="none" d="M-4 0L0 -6L5 0M-5 -8l5 -4 5 4"/></g></svg>
 <div class="walk-bars"><small style="bottom:${100*goal/peak}%">Goal ${goal.toLocaleString()}</small>${values.map((v,i)=>`<div title="${days[i]} · ${v.toLocaleString()} steps"><i style="height:${100*v/peak}%;--h:${i===index?'#09aa7a':v>=goal?'#6fd8b0':'#ceeade'}"></i><span>${days[i]}</span></div>`).join('')}</div>`,'<div><button class="secondary" id="walk-goal">Goals</button> <button class="secondary" id="walk-add">+ Log a walk</button></div>')
 const meals=by('wellness').filter(r=>r.details.metric==='meal'&&week.includes(r.day)).sort((a,b)=>a.day.localeCompare(b.day))
 const ingredients=[...new Set(meals.flatMap(m=>String(m.details.notes||'').split(',').map(s=>s.trim()).filter(Boolean)))]
 const menu=panel("This week’s meals",`<p>Seven days, one shopping list</p>
 <div class="meal-list">${meals.map(r=>`<button class="secondary" data-edit="${esc(r.id)}">${days[week.indexOf(r.day)]} · ${esc(r.title)}</button>`).join('')||'<p>Plan a meal and its ingredients will appear here.</p>'}
 <button class="primary" id="meal-add">+ Add</button></div>${ingredients.length?'<h3>Shopping list</h3>'+ingredients.map(x=>'<p>• '+esc(x)+'</p>').join(''):''}`)
 const nights=Array.from({length:7},(_,i)=>{
  const d=new Date();d.setDate(d.getDate()+i-6)
  return Number(by('wellness',localDate(d)).find(r=>r.details.metric==='sleep')?.details.amount)||0
 })
 const sleep=panel('Sleep',`<p>Set your bedtime and wake-up time</p><div class="sleep-dial"><b></b></div>
 <form id="bedtime" class="form-grid"><label>Bed<input name="bed" type="time" required></label><label>Wake<input name="wake" type="time" required></label></form>
 <div class="night-card">Last 7 nights<svg viewBox="0 0 280 75"><polyline points="${nights.map((h,i)=>`${16+i*41},${62-Math.min(12,h)*4}`).join(' ')}" stroke="#94a5ff" fill="none"/>${nights.map((h,i)=>`<circle cx="${16+i*41}" cy="${62-Math.min(12,h)*4}" r="5" fill="${h?'#ffdf88':'#7282bb'}"><title>${h} hours</title></circle>`).join('')}</svg>
 <form id="sleep-log">Last night<input required type="number" min="0" max="24" step=".1" aria-label="Hours slept" placeholder="Hours"><button>Log</button></form></div>`)
 return {steps,plate,menu,sleep}
}
export function bindWellbeing({data,today,api,load,render,toast}){
 const trail=$('#trail')
 if(!trail)return
 const walker=$('#walker'),walked=$('#walked'),len=trail.getTotalLength(),start=performance.now()
 walked.setAttribute('d',trail.getAttribute('d'))
 function frame(now){
  const f=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/900)
  const n=len*Number(walker.dataset.fraction)*(1-(1-f)**3),pt=trail.getPointAtLength(n)
  walker.setAttribute('transform',`translate(${pt.x} ${pt.y})`)
  walked.setAttribute('stroke-dasharray',n+' '+len)
  if(f<1&&trail.isConnected)requestAnimationFrame(frame)
 }
 frame(start)
 let busy=false
 async function write(details,title,id,day=today()){
  if(busy)return
  busy=true
  try{
   await api('/entries'+(id?'/'+id:''),!details?'DELETE':id?'PUT':'POST',details?{kind:'wellness',title,day,status:'completed',details}:undefined)
   $('#editor').close()
   await load();render()
  }catch(e){toast(e.message)}finally{busy=false}
 }
 document.querySelectorAll('[data-food]').forEach(b=>b.onclick=()=>{
  const category=groups[b.dataset.food][0]
  write({metric:'portion',category,amount:1,unit:'portion'},category)
 })
 document.querySelectorAll('[data-less]').forEach(b=>b.onclick=()=>{
  const r=data.find(r=>r.kind==='wellness'&&r.day===today()&&r.details.metric==='portion'&&r.details.category===groups[b.dataset.less][0])
  if(r)write(null,null,r.id)
 })
 function open(title,fields,submit){
  const dialog=$('#editor')
  dialog.innerHTML=`<form><h2>${title}</h2>${fields}<div class="dialog-actions"><button class="primary">Save</button><button type="button" class="secondary">Cancel</button></div></form>`
  dialog.querySelector('.secondary').onclick=()=>dialog.close()
  dialog.querySelector('form').onsubmit=e=>{e.preventDefault();submit(Object.fromEntries(new FormData(e.target)))}
  dialog.showModal()
 }
 const bedtime=$('#bedtime'),pref=data.find(r=>r.kind==='wellness'&&r.details.metric==='bedtime')
 bedtime.elements.bed.value=pref?.details.bed||'22:50'
 bedtime.elements.wake.value=pref?.details.wake||'06:50'
 function duration(){
  const mins=(bedtime.elements.wake.valueAsNumber-bedtime.elements.bed.valueAsNumber)/60000
  const n=(mins+1440)%1440
  $('.sleep-dial b').textContent=Math.floor(n/60)+'h '+n%60+'m'
 }
 duration()
 bedtime.onchange=()=>{
  if(!bedtime.checkValidity())return
  duration()
  write({metric:'bedtime',bed:bedtime.elements.bed.value,wake:bedtime.elements.wake.value},'Sleep plan',pref?.id)
 }
 bedtime.onsubmit=e=>e.preventDefault()
 $('#sleep-log').onsubmit=e=>{
  e.preventDefault()
  const old=data.find(r=>r.kind==='wellness'&&r.details.metric==='sleep'&&r.day===today())
  write({metric:'sleep',amount:e.target.querySelector('input').valueAsNumber,unit:'hours'},'Sleep',old?.id)
 }
 for(const goal of [false,true])$(goal?'#walk-goal':'#walk-add').onclick=()=>{
  const row=data.find(r=>r.kind==='wellness'&&r.details.metric==='stepGoal')
  open(goal?'Daily steps goal':'Log a walk',`<label>Steps<input name="steps" required type="number" min="1" max="100000" value="${goal?Number(row?.details.amount)||8000:1000}"></label>`,v=>write({metric:goal?'stepGoal':'steps',amount:+v.steps,unit:goal?'daily target':'steps'},goal?'Daily step goal':'Walk',goal?row?.id:null))
 }
 $('#meal-add').onclick=()=>open('Plan a meal',`<label>Meal<input name="meal" required maxlength="120"></label><label>Day<input type="date" name="day" required value="${today()}"></label><label>Ingredients, separated by commas<textarea name="notes"></textarea></label>`,v=>write({metric:'meal',notes:v.notes},v.meal,null,v.day))
}
