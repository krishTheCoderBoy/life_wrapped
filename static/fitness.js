const colors={Chest:'#eb4869',Shoulders:'#df9400',Arms:'#805aff',Core:'#0aa473',Legs:'#3852ec',Back:'#2196e4'}
function targets(r){
 const saved=r.details.targets ?? r.details['muscle group']
 if(saved!=null)return String(saved).split(',').map(t=>t.trim())
 const name=r.title.toLowerCase()
 return Object.keys(colors).filter(k=>({
 Chest:/chest|push.?up|bench/, Shoulders:/shoulder|overhead|press/, Arms:/arm|curl|press|push.?up|row|pull.?up/,
 Core:/core|plank|crunch|sit.?up/, Legs:/leg|squat|lunge|calf/, Back:/back|row|pull.?up|deadlift/
 })[k].test(name))
}
export function targetFields(d,title){
 const selected=targets({details:d,title})
 return `<fieldset class="target-fields"><legend>Target muscles</legend>${Object.keys(colors).map(k=>`<label style="--tone:${colors[k]}"><input type="checkbox" name="muscle" value="${k}" ${selected.includes(k)?'checked':''}>${k}</label>`).join('')}</fieldset>`
}
function bodyMap(active){
 const parts={
 Back:'M44 52Q60 45 76 52L70 62H50Z',
 Shoulders:'M22 68Q22 51 42 54L46 65Q31 65 29 77Q22 76 22 68 M98 68Q98 51 78 54L74 65Q89 65 91 77Q98 76 98 68',
 Chest:'M37 75Q37 64 58 67V94Q37 99 37 84Z M83 75Q83 64 62 67V94Q83 99 83 84Z',
 Core:'M42 107Q42 97 51 98H69Q78 97 78 107V142Q78 151 60 152Q42 151 42 142Z',
 Arms:'M19 83Q26 73 32 81L29 123Q22 133 17 122Z M16 133Q22 126 27 134L22 174Q14 182 12 172Z M101 83Q94 73 88 81L91 123Q98 133 103 122Z M104 133Q98 126 93 134L98 174Q106 182 108 172Z',
 Legs:'M37 164Q47 153 58 164L56 216Q49 227 40 218Z M41 231Q49 221 56 231L54 268Q47 276 42 268Z M83 164Q73 153 62 164L64 216Q71 227 80 218Z M79 231Q71 221 64 231L66 268Q73 276 78 268Z'
 }
 return `<aside class="muscles"><small>TARGETS</small><svg viewBox="0 0 120 280" role="img" aria-label="Muscle targets: ${active.join(', ')||'none'}"><g fill="#eff2fa" stroke="#ccd3e9"><circle cx="60" cy="26" r="18"/><path d="M51 43H69L91 61L83 155Q60 163 37 155L29 61Z"/></g>
 ${Object.entries(parts).map(([k,path])=>`<path fill="${active.includes(k)?colors[k]:'#dbe1ef'}" d="${path}"><title>${k}</title></path>`).join('')}
 <path stroke="white" d="M60 102V148M45 116H75M45 132H75"/></svg><div>${Object.keys(colors).map(k=>`<span style="--tone:${active.includes(k)?colors[k]:'#8e96ae'}">${k}</span>`).join('')}</div></aside>`
}
const sets=r=>Math.min(100,Math.max(1,Math.floor(Number(r.details.sets)||1)))
const ticks=r=>Array.from({length:sets(r)},(_,i)=>r.status==='completed'||(r.status==='in_progress'&&r.details.ticks?.includes(i)))
export function chart(values,labels,goal=0){
 const max=Math.max(1,goal,...values)
 return `<div class="color-bars">${values.map((v,i)=>`<div title="${labels[i]}: ${v}"><b>${v.toLocaleString()}</b><div><i style="height:${100*v/max}%"></i></div>${labels[i]}</div>`).join('')}</div>`
}
export function health({by,today,localDate,panel,esc},gymOnly){
 const exercises=by('workout',today()),active=Object.keys(colors).filter(k=>exercises.some(r=>targets(r).includes(k)))
 const all=exercises.flatMap(ticks), done=all.filter(Boolean).length
 const gym=panel('Gym',`<div class="training"><small>${done} of ${all.length} sets today</small><progress max="${all.length||1}" value="${done}"></progress>
 <div class="routine"><div>${exercises.map((r,n)=>`<div class="exercise"><button data-edit="${esc(r.id)}"><b>${esc(r.title)}</b><small>${sets(r)} sets ${r.details.reps?'x '+Number(r.details.reps):''} &middot; ${esc(targets(r).join(', ')||'Choose targets')}</small></button><div>${ticks(r).map((on,i)=>`<button data-set="${i}" data-workout="${esc(r.id)}" aria-label="${esc(r.title)} set ${i+1}" aria-pressed="${on}">${on?'&#10003;':i+1}</button>`).join('')}</div></div>`).join('')||'<p>Add an exercise for today and choose the muscles you want to train.</p>'}</div>${bodyMap(active)}</div></div>`,'<button class="link" data-add="workout">+ Exercise</button>')
 if(gymOnly)return gym
 const dates=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()+i-6);return d})
 const values=dates.map(d=>by('wellness',localDate(d)).filter(r=>String(r.details.unit).toLowerCase()==='steps').reduce((a,r)=>a+(Number(r.details.amount)||0),0))
 const water=by('wellness',today()).filter(r=>r.details.metric==='hydration').reduce((a,r)=>a+(Number(r.details.amount)||0),0)
 const rings=[['Water',water,2000,'#2094e4'],['Steps',values[6],8000,'#09a275'],['Sets',done,all.length,'#eb4869']]
 const summary=`<div class="health-rings">${rings.map(([label,value,max,tone])=>`<div><i style="--tone:${tone};--fill:${max?Math.min(100,value*100/max):0}%">${max?Math.min(100,Math.round(value*100/max)):0}%</i>${label}</div>`).join('')}</div>`
 const hydration=panel('Water',`<div class="hydrate"><small>${water/250} of 8 glasses</small><div class="water-vessel"><i style="height:${Math.min(100,water/20)}%"></i><b>${water} ml</b></div><button class="primary" data-log="water">+ 250 ml</button></div>`)
 const footsteps=panel('Footsteps',`<div class="walking"><div><strong>${values[6].toLocaleString()}</strong> / 8,000 steps<progress value="${values[6]}" max="8000"></progress><form id="walk"><input aria-label="Steps to add" type="number" min="1" max="100000" required value="1000"><button class="primary">+ Steps</button></form></div>${chart(values,dates.map(d=>d.toLocaleDateString('en',{weekday:'short'})),8000)}</div>`)
 return summary+`<div id="fitness-steps">${footsteps}</div><div class="health-grid"><div id="fitness-water">${hydration}</div><div id="fitness-gym">${gym}</div></div>`

}
export function bindHealth({data,api,load,render,today,toast}){
 let saving=false
 async function save(payload,id){
  if(saving)return
  saving=true
  try{await api('/entries'+(id?'/'+id:''),id?'PUT':'POST',payload);await load();render();toast('Progress saved')}
  catch(e){toast(e.message)}finally{saving=false}
 }
 const log=(metric,amount,unit)=>save({kind:'wellness',title:amount+' '+unit,day:today(),status:'completed',details:{metric,amount,unit}})
 const water=document.querySelector('[data-log="water"]'),walk=document.querySelector('#walk')
 if(water)water.onclick=()=>log('hydration',250,'ml')
 if(walk)walk.onsubmit=e=>{e.preventDefault();log('steps',walk.querySelector('input').valueAsNumber,'steps')}
 document.querySelectorAll('[data-workout]').forEach(b=>b.onclick=()=>{
  const r=data.find(x=>x.id===b.dataset.workout),state=ticks(r),i=Number(b.dataset.set)
  state[i]=!state[i]
  save({...r,status:state.every(Boolean)?'completed':state.some(Boolean)?'in_progress':'pending',details:{...r.details,ticks:state.flatMap((v,j)=>v?[j]:[])}},r.id)
 })
}
