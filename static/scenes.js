import {tripMap} from './trip-map.js'
const $=s=>document.querySelector(s)
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
export function landmark(page){
 const scene={
 Garden:'<path fill="#e5fbff99" stroke="white" stroke-width="3" d="M30 86V47L81 14L132 47V86ZM30 47H132M81 14V86M55 31V86M107 31V86"/>'+series(5,i=>`<path fill="${i%2?'#15946b':'#67b45e'}" d="M${46+i*18} 52q-17 20 0 32q17 -12 0 -32"/>`)+'<path stroke="#cb8e59" stroke-width="6" d="M24 87H138"/>',
 Athlete:'<path stroke="white" stroke-width="5" fill="none" d="M26 85V20H140V85"/><rect x="19" y="12" width="128" height="24" fill="#e44065"/>'+series(24,i=>`<rect x="${23+i%12*10}" y="${14+Math.floor(i/12)*10}" width="10" height="10" fill="${(i+Math.floor(i/12))%2?'white':'#101737'}"/>`),
 Traveller:'<path d="M0 73H166M43 88V27M49 88V27M117 88V27M123 88V27" fill="none" stroke="#ed5768" stroke-width="3"/><path d="M0 72Q26 65 46 28Q83 81 120 28Q144 63 166 72" fill="none" stroke="#ed5768" stroke-width="2"/>',
 Yoga:series(5,i=>`<ellipse cx="66" cy="${80-i*13}" rx="${32-i*6}" ry="${9-i}" fill="${['#5446aa','#8e81d6','#f9f5ff','#c7b3f0','#ff97c1'][i]}"/>`)+'<path fill="#ffa8d3" d="M126 84Q103 82 100 66Q116 65 126 84Q134 62 154 65Q146 85 126 84"/><path fill="white" d="M126 84Q115 68 126 50Q139 70 126 84"/>',
 Goals:'<path fill="#5164b4" d="M0 84L54 31L95 84M45 84L108 9L166 84"/><path fill="white" d="M90 31L108 9L127 33L111 27L103 33L98 26Z"/>',
 Student:'<path fill="#fff" d="M20 85V46H140V85ZM60 85V35L80 16L100 35V85Z"/><path fill="#fa6853" d="M9 46L21 36H139L151 46ZM52 36L80 11L108 36Z"/><path d="M73 85V63Q80 51 87 63V85" fill="#445396"/><circle cx="80" cy="45" r="7" fill="#6f83ba"/>'
 }[page]
 return scene?`<svg class="landmark" aria-hidden="true" viewBox="0 0 166 96">${scene}</svg>`:''
}

export const sceneView={
 prepare(ctx){
  if(ctx.page==='Goals'&&previous!=='Goals')tab='Goals'
  previous=ctx.page
  const screen={Garden:garden,Athlete:race,Goals:plans,Traveller:tripMap}[ctx.page]?.(ctx)
  this.html=screen?.html||''
  this.bind=screen?.bind||(()=>{})
 }
}
function garden({by,esc,today,localDate,api,load,render,toast,editor}){
 const plants=by('note').filter(r=>r.details.group==='plant')
 const thirst=r=>!r.details.watered||Date.parse(today())-Date.parse(r.details.watered)>=Number(r.details.interval||1)*86400000
 const dry=plants.filter(thirst)
 const html=`<section class="plot"><div class="plot-head"><div><h2>Today</h2><p id="harvest"></p></div><button id="water-bed" ${dry.length?'':'disabled'}>&#128167; ${dry.length?'Water '+dry.length+' thirsty plant'+(dry.length===1?'':'s'):'All watered'}</button></div>
 <div class="plot-sun"></div><div class="garden-scroll"><div class="beds" style="--size:${Math.max(8,plants.length+1)}">
 ${series(Math.max(8,plants.length+1),i=>{const r=plants[i];return `<button data-plant="${i}">${r?'<img class="growth-photo" alt=""><small></small>'+(thirst(r)?'<i aria-label="Needs water">&#128167;</i>':''):'<span>+</span>'}<b>${esc(r?.title||'Empty')}</b></button>`})}</div></div>
 <label><strong>Slide to see it grow</strong><input aria-label="Preview growth in days" type="range" min="0" max="${plants.reduce((days,r)=>Math.max(days,Math.ceil((Date.parse(r.details.harvest)-Date.parse(today()))/86400000)||0),90)}" value="0"><output>Today</output></label></section>`
 return {html,bind(){
  const slider=$('.plot input')
  slider.oninput=()=>{
   const date=new Date();date.setDate(date.getDate()+Number(slider.value))
   const day=localDate(date)
   $('.plot output').textContent=+slider.value?day:'Today'
   const ripe=plants.filter(r=>r.details.harvest<=day)
   $('#harvest').textContent=ripe.length?'Ready to pick: '+ripe.map(r=>r.title).join(', '):plants.length?'Nothing to pick yet.':'Choose an empty spot to plant something.'
   plants.forEach((r,i)=>{
    const ratio=(Date.parse(day)-Date.parse(r.day))/Math.max(86400000,Date.parse(r.details.harvest)-Date.parse(r.day))
    const img=document.querySelector(`[data-plant="${i}"] img`)
    const stage=day>=r.details.harvest?3:ratio>=.5?2:ratio>0?1:0
    const label=['Planted','Sprouting','Growing','Ready to pick'][stage]
    if(img.dataset.stage!==String(stage)){
     img.dataset.stage=stage
     const crop=['tomato','basil','lettuce','rose'].find(name=>r.title.toLowerCase().includes(name))
     const photo=stage<2?['green','sprout'][stage]:crop||(/carrot/i.test(r.title)?'seedling':'leaf')
     img.src='/photos/'+photo+'.jpg'
     img.nextElementSibling.textContent=label
     img.alt=label
     img.parentElement.title=label+' - '+r.title
     if(!matchMedia('(prefers-reduced-motion:reduce)').matches)img.animate([{transform:'translateY(20px) scale(.4)',opacity:.1},{transform:'translateY(-3px) scale(1.04)',opacity:1},{transform:'none'}],{duration:750,easing:'ease-out'})
    }
    img.style.height=(72+Math.round(80*Math.max(0,Math.min(1,ratio||0))))+'px' 
   })
  }
  slider.oninput()
  document.querySelectorAll('[data-plant]').forEach(b=>b.onclick=()=>{
   const r=plants[b.dataset.plant]
   if(r)editor('note',r)
   else document.querySelector('input[name=harvest]').form.elements.title.focus()
  })
  $('#water-bed').onclick=async e=>{
   const btn=e.currentTarget;btn.disabled=true;$('.plot').classList.add('watering')
   try{
    for(const r of dry)await api('/entries/'+r.id,'PUT',{...r,details:{...r.details,watered:today()}})
    await new Promise(resolve=>setTimeout(resolve,700))
    toast('Garden watered')
   }catch(err){toast(err.message)}
   finally{await load();render()}
  }
 }}
}
function race({by,api,load,render,toast,esc}){
 const races=by('event').filter(r=>r.details.group==='race'&&r.details.distance>0&&r.details.minutes>0)
 const last=by('sport').filter(r=>r.details.km>0&&r.details.duration>0&&r.status==='completed').sort((a,b)=>b.day.localeCompare(a.day))[0]
 const html=`<section class="track-view"><div><select aria-label="Race">${races.map(r=>`<option>${esc(r.title)} · ${Number(r.details.distance)} km</option>`).join('')||'<option>5K preview</option>'}</select>
 <output></output><p></p><label>Slide to set your goal<input type="range" step="0.25" aria-label="Target minutes"></label><button class="secondary">${races.length?'Save target':'Set up race'}</button></div>
 <div><svg viewBox="0 0 400 236"><rect x="2" y="2" width="396" height="232" rx="116" fill="#f55b72"/>
 ${series(7,i=>`<rect x="${2+10*i}" y="${2+10*i}" width="${396-i*20}" height="${232-i*20}" rx="${116-i*10}" fill="${i===6?'#20b27f':'none'}" stroke="#fffc"/>`)}
 <path id="course" d="M200 204H118A86 86 0 0 1 118 32H282A86 86 0 0 1 282 204Z" fill="none"/>
 ${series(12,i=>`<rect x="${200+i%2*5}" y="${174+i*5}" width="5" height="5" fill="white"/>`)}
 <circle id="race-now" r="9" fill="#122049" stroke="white" stroke-width="4"/><circle id="race-target" r="10" fill="#ffc54a" stroke="white" stroke-width="3"/></svg>
 <small>● Your goal &nbsp; ○ Latest run pace</small></div></section>`
 return {html,bind(){
  const select=$('.track-view select'),slider=$('.track-view input'),course=$('#course')
  let distance,record,pace
  select.onchange=()=>{
   record=races[select.selectedIndex];distance=Number(record?.details.distance||5)
   pace=last?last.details.duration/last.details.km*distance:0
   slider.min=Math.min(distance*2,record?.details.minutes||10)
   slider.max=Math.max(distance*15,record?.details.minutes||30)
   slider.value=record?.details.minutes||30;slider.oninput()
  }
  slider.oninput=()=>{
   const n=+slider.value,seconds=Math.round(n*60)
   $('.track-view output').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
   $('.track-view p').textContent=pace?`${Math.abs(distance-distance*n/pace).toFixed(2)} km ${n<pace?'ahead of':'behind'} your latest pace at the finish.`:'Log a run below to compare your pace.'
   $('#race-now').style.opacity=pace?1:0
  }
  select.onchange()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function animate(t){
   if(!course.isConnected)return
   const phase=reduced?.72:(t%10000)/10000
   for(const [id,ratio] of [['race-target',1],['race-now',pace?Number(slider.value)/pace:0]]){
    const p=course.getPointAtLength(course.getTotalLength()*(phase*ratio%1))
    $('#'+id).setAttribute('cx',p.x);$('#'+id).setAttribute('cy',p.y)
   }
   if(!reduced)requestAnimationFrame(animate)
  }
  animate(0)
  $('.track-view button').onclick=async()=>{
   if(!record){const f=$('input[name=minutes]').form;f.elements.minutes.value=slider.value;f.elements.title.focus();return}
   try{await api('/entries/'+record.id,'PUT',{...record,details:{...record.details,minutes:+slider.value}});await load();render();toast('Race goal saved')}catch(e){toast(e.message)}
  }
 }}
}

let goalId='',tab='Goals',previous=''
function plans(ctx){
 const {by,esc,heading,panel,editor,review,row,week,today,nav,api,load,render,toast}=ctx
 const goals=by('goal'),trips=by('trip'),all=[...trips,...by('event')]
 const current=goals.find(r=>r.id===goalId)||goals[0]
 const progress=g=>g.status==='completed'?100:Math.max(0,Math.min(100,+g.details.progress||0))
 const steps=Array.isArray(current?.details.steps)?current.details.steps:[]
 const avg=Math.round(goals.reduce((v,g)=>v+progress(g),0)/(goals.length||1))
 const hero=heading('Plans','Plans',goals.length+(goals.length===1?' goal':' goals')+' this year',`<div class="plan-tabs">${['Goals','Trips','This week','Review'].map(t=>`<button data-plan-tab="${t}" aria-pressed="${t===tab}">${t}</button>`).join('')}</div>`)
 const flag=(g,i)=>`<button data-goal="${i}" aria-pressed="${g===current}" style="--x:${12+66*i/Math.max(1,Math.min(goals.length,5)-1)}%;--y:${80-51*i/Math.max(1,Math.min(goals.length,5)-1)}%;--flag:${['#10a67b','#7955ec','#2497ee','#eb4968','#f9a300'][i%5]}"><span>${progress(g)}% · ${esc(g.title)}</span></button>`
 const counts=Array(12).fill(0)
 goals.forEach(g=>{if(Array.isArray(g.details.steps))g.details.steps.forEach(s=>{if(s.done&&s.finished?.slice(0,4)===today().slice(0,4))counts[+s.finished.slice(5,7)-1]++})})
 let total=0
 const points=counts.map((n,i)=>`${i*40+20},${182-165*(total+=n)/Math.max(1,counts.reduce((a,b)=>a+b,0))}`).join(' ')
 const goalsView=`<div class="climb"><div class="mountains"><b>△ ${avg}% of the way up</b>
 <svg viewBox="0 0 600 390" preserveAspectRatio="none"><path d="M0 239L80 260L202 180L420 390H0" fill="#a6c6db"/>
 <path d="M0 363L303 170L520 46L600 126V390H0" fill="#7286ad"/><path d="M453 84L520 46L562 88L547 96L525 77L510 90L486 77Z" fill="white"/>
 <path d="M0 340Q160 320 260 345T600 339V390H0Z" fill="#75ad77"/>
 <path d="M0 344Q175 268 293 188T517 54" stroke="#d5deed" stroke-width="9" fill="none"/><path d="M0 344Q175 268 293 188T517 54" stroke="white" stroke-dasharray="6 8" fill="none" stroke-width="3"/>
 <path stroke="#364764" stroke-width="2" d="M520 46V12"/><path d="M520 12L552 20L520 28Z" fill="#ffbf32"/></svg>
 ${goals.slice(0,5).map(flag).join('')}</div><div class="summit-detail"><h2>Goals ${today().slice(0,4)}</h2>
 <div class="goal-picks">${goals.map(flag).join('')}<button data-add="goal">+ New goal</button></div>
 ${current?`<div class="tool-line"><strong>${esc(current.title)}</strong><button class="secondary" data-edit="${esc(current.id)}">Open</button></div>
 <p>${esc(current.details.notes||'')}</p><progress max="100" value="${progress(current)}"></progress>
 ${steps.map((s,i)=>`<div class="step-line"><button data-milestone="${i}" aria-pressed="${!!s.done}">${s.done?'✓':'○'} ${esc(s.name)}</button>${s.done?'':`<button class="link" data-schedule-step="${i}">Plan</button>`}</div>`).join('')}
 <form id="new-step"><input required maxlength="140" aria-label="Milestone" placeholder="Add a milestone"><button class="primary">+</button></form>
 <button id="finish-goal" class="secondary">${progress(current)===100?'Reopen goal':'Complete goal'}</button>`:'<p>Add a goal to begin your climb.</p>'}</div></div>
 <div class="split">${panel('At a glance',goals.map((g,i)=>`<button class="goal-summary" data-goal="${i}"><i style="--pct:${progress(g)}%">${progress(g)}%</i>${esc(g.title)}</button>`).join('')||'No goals yet')}
 ${panel('Milestones this year',`<svg viewBox="0 0 480 210" class="step-graph">${counts.map((n,i)=>`<rect x="${10+40*i}" y="${182-165*n/Math.max(1,...counts)}" width="20" height="${165*n/Math.max(1,...counts)}" rx="4" fill="${i===new Date().getMonth()?'#ef5579':'#8760f5'}"><title>${n} milestones</title></rect><text x="${20+40*i}" y="202" text-anchor="middle" fill="currentColor" font-size="11">${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i]}</text>`).join('')}<polyline points="${points}" stroke="#364cee" stroke-width="2" fill="none"/></svg>`)}</div>`
 const tripsView=panel('Trips & events',`<div class="postcards">${all.sort((a,b)=>a.day.localeCompare(b.day)).map(r=>`<article><small>${r.day}</small><h2>${esc(r.title)}</h2><p>${esc(r.details.destination||'')} · ${Math.round((Date.parse(r.day)-Date.parse(today()))/86400000)} days away</p><button class="secondary" data-edit="${esc(r.id)}">Edit</button>${r.kind==='trip'?`<button data-trip-open="${esc(r.id)}" class="secondary">Itinerary</button>`:''}</article>`).join('')||'<p>Add a trip or event to start a countdown.</p>'}</div>`,'<div><button class="primary" data-add="trip">+ Trip</button> <button class="secondary" data-add="event">+ Event</button></div>')
 const weekView=panel('This week',`<div class="week-drop">${week.map((d,i)=>`<div data-week-day="${d}"><b>${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]} ${d.slice(-2)}</b>${[...all,...by('task')].filter(t=>t.day===d).map(t=>`<button draggable="true" data-drag="${esc(t.id)}">${esc(t.title)}</button>`).join('')}</div>`).join('')}</div>`,'<button id="calendar-week" class="link">Calendar →</button>')
 return {html:hero+({Goals:goalsView,Trips:tripsView,'This week':weekView}[tab]),bind(){
  document.querySelectorAll('[data-plan-tab]').forEach(b=>b.onclick=()=>{if(b.dataset.planTab==='Review')return review();tab=b.dataset.planTab;render()})
  document.querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>{goalId=goals[b.dataset.goal].id;render()})
  document.querySelectorAll('[data-trip-open]').forEach(b=>b.onclick=()=>{sessionStorage.setItem('trip-open',b.dataset.tripOpen);nav('Traveller')})
  if($('#calendar-week'))$('#calendar-week').onclick=ctx.showWeek
  document.querySelectorAll('[data-week-day]').forEach(el=>{
   el.ondragover=e=>e.preventDefault()
   el.ondrop=async e=>{
    e.preventDefault()
    const t=[...all,...by('task')].find(x=>x.id===e.dataTransfer.getData('text/plain'))
    if(t)await persist(ctx,t,{day:el.dataset.weekDay})
   }
  })
  if(!$('#new-step'))return
  function save(next,force){
   const n=force??(next.length?Math.round(next.filter(s=>s.done).length/next.length*100):0)
   return persist(ctx,current,{status:n===100?'completed':n?'in_progress':'pending',details:{...current.details,steps:next,progress:n}}).then(ok=>{
    if(ok&&n===100&&progress(current)<100){toast('Goal reached! '+current.title);celebrate()}
   })
  }
  $('#new-step').onsubmit=e=>{e.preventDefault();const name=e.target.querySelector('input').value.trim();if(name)save([...steps,{name,done:false}])}
  $('#finish-goal').onclick=()=>{
   const done=progress(current)<100
   if(!done&&steps.length)return save(steps.map((s,i)=>i===steps.length-1?{...s,done:false,finished:null}:s))
   save(steps.map(s=>({...s,done:true,finished:s.finished||today()})),done?100:0)
  }
  document.querySelectorAll('[data-milestone]').forEach(b=>b.onclick=()=>save(steps.map((s,i)=>i===+b.dataset.milestone?{...s,done:!s.done,finished:s.done?null:today()}:s)))
  document.querySelectorAll('[data-schedule-step]').forEach(b=>b.onclick=()=>{editor('task');$('#entry-form').elements.title.value=steps[b.dataset.scheduleStep].name;$('#entry-form').elements.category.value='Goal'})
 }}
}
function celebrate(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 for(let i=0;i<48;i++){
  const el=document.createElement('i')
  el.className='cheer'
  el.style.backgroundColor=`hsl(${i*43},85%,65%)`
  document.body.append(el)
  el.animate([{transform:'translate(0,0)'},{transform:`translate(${Math.random()*100-50}vw,${Math.random()*-55}vh) rotate(320deg)`,offset:.46},{transform:`translate(${Math.random()*110-55}vw,55vh) rotate(600deg)`,opacity:0}],{duration:1300+i*12}).onfinish=()=>el.remove()
 }
}
export async function persist(ctx,r,changes){
 try{await ctx.api('/entries/'+r.id,'PUT',{...r,...changes});await ctx.load();ctx.render();return true}
 catch(e){ctx.toast(e.message);return false}
}
