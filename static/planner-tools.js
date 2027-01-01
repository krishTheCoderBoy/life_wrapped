import {rangeFields,rangeValues} from './time-range.js'
// Each tool reads and writes the same planner records used by Calendar and Today.
export function toolsFor({page,by,panel,esc,today,localDate,api,load,render,toast,editor,money,week,chart,tab,nav,review}){
 const actions=[],forms=[]
 const btn=(label,fn,style='secondary')=>`<button type="button" class="${style}" data-tool="${actions.push(fn)-1}">${esc(label)}</button>`
 const input=(name,label,type='text',value='',extra='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" required maxlength="140" ${extra}></label>`
 const form=(fields,label,fn)=>`<form class="tool-form" data-tool-form="${forms.push(fn)-1}">${fields}<button class="primary">${label}</button></form>`
 const add=(kind,title,details={},day=today(),status='pending')=>api('/entries','POST',{kind,title,details,day,status})
 const patch=(r,changes,status=r.status)=>api('/entries/'+r.id,'PUT',{...r,status,details:{...r.details,...changes}})
 const line=(name,info,buttons='')=>`<div class="tool-line"><div><strong>${esc(name)}</strong><small>${esc(info)}</small></div>${buttons}</div>`
 const date=(value,n)=>{const d=new Date(value+'T12:00');d.setDate(d.getDate()+n);return localDate(d)}
 const countdown=d=>Math.round((new Date(d+'T12:00')-new Date(today()+'T12:00'))/86400000)
 const active=(kind,group)=>by(kind).filter(r=>r.details.group===group)
 const check=r=>btn(r.status==='completed'?'Undo':'Done',()=>patch(r,{},r.status==='completed'?'pending':'completed'))
 const edit=r=>btn('Edit',()=>editor(r.kind,r))

 const schedule=(title,duration,category,kind='task')=>btn('Put it on my day',()=>add(kind,title,{duration,plannerView:page,category}))
 const taskList=(group,caption,details={})=>panel(caption,active('task',group).map(r=>line(r.title,r.day,check(r)+edit(r))).join('')+form(input('title','New item'),'Add',v=>add('task',v.title,{group,...details})))
 function cards(){
  const deck=active('note','flashcard').sort((a,b)=>(a.details.reviewed||0)-(b.details.reviewed||0))
  const card=deck[0],known=deck.filter(c=>c.details.known).length
  const grade=known=>patch(card,{known,reviewed:Date.now()})
  return panel('Study cards',(card?`<div class="study-stack"><small>${esc(card.details.subject)} · ${known} / ${deck.length} learned</small><details><summary>${esc(card.title)}</summary><p>${esc(card.details.notes)}</p></details><small>Tap the question to turn over</small><div>${btn('Not yet',()=>grade(false))} ${btn('I knew it',()=>grade(true),'primary')} ${edit(card)}</div></div>`:'')+form(input('subject','Subject')+input('title','Question')+input('answer','Answer'),'Add card',v=>add('note',v.title,{group:'flashcard',subject:v.subject,notes:v.answer})))
 }
 function student(){
  const exams=active('event','exam').sort((a,b)=>a.day.localeCompare(b.day))
  return panel('Exams',exams.map(r=>{
   const target=Math.max(0,Math.ceil((r.details.goal-r.details.current*(1-r.details.weight/100))*100/r.details.weight))
   return line(r.title,`${r.day} · ${countdown(r.day)} days · ${target>100?'Goal out of reach at current weighting':target+'% needed on the exam'}`,edit(r)+schedule('Study '+r.title,30,'Study'))
  }).join('')+form(input('title','Subject')+input('day','Exam day','date',today())+input('current','Coursework %','number',70,'min=0 max=100')+input('weight','Exam weight %','number',50,'min=1 max=100')+input('goal','Target %','number',80,'min=0 max=100'),'Add exam',v=>add('event',v.title,{group:'exam',current:+v.current,weight:+v.weight,goal:+v.goal},v.day)))
  +cards()+taskList('homework','Homework',{category:'Study'})+panel('Classes',active('event','class').map(r=>line(r.title,r.day+' · '+r.details.time,edit(r))).join('')+form(input('title','Class')+input('day','First date','date',today())+rangeFields({time:'10:00'},'',true)+input('count','Weeks','number',1,'min=1 max=52'),'Schedule',v=>add('event',v.title,{group:'class',...rangeValues(v.time,v.end_time),repeat:'weekly',occurrences:+v.count},v.day)))
 }
 function yoga(){
  const custom=active("note","pose")
  const poses=['Easy seat','Cat','Downward dog','Low lunge','Warrior','Tree','Pigeon','Final rest']
  custom.forEach(r=>{if(r.details.position>=1&&r.details.position<=8)poses[r.details.position-1]=r.title})
  const flow=()=>`<div class="practice"><div class="yoga-person" aria-hidden="true"></div><small id="pose-index"></small><h2 id="pose-name"></h2><p id="pose-cue"></p><output id="pose-clock"></output><div>${btn('Start flow',play,'primary')} ${btn('Next pose',()=>select(index+1))} ${btn('Breathe · 1 min',()=>select(-1))}</div><div class="flow-add">${schedule('Yoga flow',16,'Yoga','workout')}</div><div class="pose-meter">${poses.map(()=>'<i></i>').join('')}</div></div>`
  let end=0,left=120,index=0,interval
  function play(b){
   if(end){left=Math.max(0,Math.ceil((end-Date.now())/1000));end=0;b.textContent='Resume'}
   else {end=Date.now()+left*1000;b.textContent='Pause'}
   paint()
  }
  function select(i){
   if(i>=poses.length){i=0;end=0;toast('Flow finished. Log your practice below.')}
   index=i;left=i<0?60:120
   if(end)end=Date.now()+left*1000
   paint()
  }
  function paint(){
   const el=document.getElementById('pose-clock')
   if(!el)return
   const img=el.parentElement.querySelector('.yoga-person')
   if(img.dataset.pose!==String(index)){
    img.dataset.pose=index
    img.hidden=index<0||custom.some(p=>p.details.position===index+1)
    img.style.backgroundPosition=`${(index%4)*100/3}% ${index>3?100:0}%`
    document.querySelectorAll('.pose-meter i').forEach((bar,i)=>bar.classList.toggle('lit',i<=index))
    document.getElementById('pose-cue').textContent=img.hidden?'': ['Settle into your seat.','Round gently.','Take a steady breath.','Find your balance.','Open your arms.','Focus on a point.','Relax your shoulders.','Rest.'][index]
    img.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:380})
   }
   const n=end?Math.max(0,Math.ceil((end-Date.now())/1000)):left
   if(!n&&end){if(index<0){end=0;select(0)}else select(index+1);return}
   el.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
   document.getElementById('pose-index').textContent=index<0?'One quiet minute':`Pose ${index+1} of ${poses.length}`
   document.getElementById('pose-name').textContent=index<0?(n%10>5?'Inhale':'Exhale'):poses[index]
   if(!end&&left===(index<0?60:120))el.nextElementSibling.firstElementChild.textContent='Start flow'
  }
  mount=()=>{const el=document.getElementById('pose-clock');paint();interval=setInterval(()=>el.isConnected?paint():clearInterval(interval),300)}
  return flow()+panel('Your flow',`<div class="tool-actions">${poses.map((x,i)=>btn(x,()=>select(i))).join('')}</div>`+form(input('name','Pose')+input('position','Position','number',1,'min=1 max=8'),'Replace pose',v=>{
    const existing=custom.find(r=>r.details.position===+v.position)
    return existing?api('/entries/'+existing.id,'PUT',{...existing,title:v.name}):add('note',v.name,{group:'pose',position:+v.position})
   })+btn('Log 16 min',()=>add('workout','Yoga flow',{duration:16,plannerView:'Yoga'},today(),'completed')))
 }
 function athlete(){
  const races=active('event','race')
  return panel('Race plan',races.map(r=>{
   const {distance,minutes}=r.details,pace=minutes*60/distance
   const fmt=x=>Math.floor(Math.round(x)/60)+':'+String(Math.round(x)%60).padStart(2,'0')
   return line(r.title,`${countdown(r.day)} days · ${distance} km · ${fmt(pace)} / km`,edit(r))+`<div class="race-splits">${Array.from({length:Math.min(12,Math.ceil(distance))},(_,i)=>{const km=i===11?distance:Math.min(i+1,distance);return `<span>${km} km <b>${fmt(pace*km)}</b></span>`}).join('')}</div>`
  }).join('')+form(input('title','Race')+input('day','Date','date',today())+input('km','Distance (km)','number',5,'min=0.1 max=500 step=0.1')+input('minutes','Goal (min)','number',30,'min=1 step=0.25'),'Set goal',v=>add('event',v.title,{group:'race',distance:+v.km,minutes:+v.minutes},v.day)))
  +panel('Weekly distance',chart(week.map(day=>by('sport',day).filter(t=>t.status==='completed').reduce((a,t)=>a+(Number(t.details.km)||0),0)),['M','T','W','T','F','S','S'])+form(input('km','Distance (km)','number',5,'min=0.1 step=0.1')+input('minutes','Minutes','number',30,'min=1'),'Log run',v=>add('sport',v.km+' km run',{km:+v.km,duration:+v.minutes},today(),'completed')))
 }
 function garden(){
  const plants=active('note','plant')
  return panel('Plant care',plants.map(p=>{
   const thirsty=!p.details.watered||countdown(p.details.watered)<=-p.details.interval
   return line(p.title,'Harvest '+p.details.harvest,edit(p)+(thirsty?btn('Water',()=>patch(p,{watered:today()}),'primary'):'Watered')+schedule('Water '+p.title,5,'Garden'))
  }).join('')+form(input('title','Plant')+input('interval','Water every (days)','number',2,'min=1')+input('harvest','Harvest date','date',date(today(),45)),'Plant',v=>add('note',v.title,{group:'plant',interval:+v.interval,harvest:v.harvest})))
 }
 function family(){
  const people=by('person')
  const pick=()=>people[Math.floor(Math.random()*people.length)]
  const chores=active('task','rotation')
  return panel('Whose turn?',chores.map(r=>{
   const idx=people.findIndex(p=>p.id===r.details.owner)
   return line(r.title,people[idx]?.title||'Unassigned',check(r)+(people.length?btn('Pass',()=>patch(r,{owner:people[(idx+1)%people.length].id})):'' ))
  }).join('')+form(input('title','Chore'),'Add chore',v=>add('task',v.title,{group:'rotation',category:'Home',owner:people[0]?.id}))+ (people.length&&chores.length?btn('Spin the chore wheel',()=>patch(chores.find(r=>r.status!=='completed')||chores[0],{owner:pick().id})):'' ))
  +taskList('grocery','Groceries')+taskList('gift','Gift ideas')+panel('Keep in touch',people.map(p=>line(p.title,p.details.called?'Last call '+p.details.called:'No calls logged',btn('Called',()=>patch(p,{called:today()})))).join('')+btn('Add person',()=>editor('person')))
 }

 function travel(){
  const trips=by('trip')
  return trips.map(t=>{
   const group='trip-'+t.id
   const stops=active('event',group).sort((a,b)=>(a.day+a.details.time).localeCompare(b.day+b.details.time))
   const packing=active('task',group)
   return panel(t.title,`<p>${esc(t.details.destination)} · ${t.day} · ${countdown(t.day)} days away</p>`
    +[...new Set(stops.map(s=>s.day))].map(day=>`<details class="trip-day" open><summary>${day}</summary>${stops.filter(s=>s.day===day).map((s,i)=>line((i+1)+'. '+s.title,s.details.time+' \u00b7 '+s.details.duration+' min \u00b7 '+s.details.category,edit(s))).join('')}</details>`).join('')
    +form(input('title','Place or booking')+input('day','Date','date',t.day)+rangeFields({time:'09:00',duration:60},'',true)+'<label>Travel by<select name="transport"><option>Walk</option><option>Metro</option><option>Taxi</option><option>Flight</option></select></label>','Add stop',v=>add('event',v.title,{group,...rangeValues(v.time,v.end_time),category:v.transport},v.day))
    +`<h3>Packing · ${packing.filter(r=>r.status!=='completed').length} left</h3>`+packing.map(r=>line(r.title,r.status,check(r)+edit(r))).join('')
    +form(input('title','Pack'),'Add',v=>add('task',v.title,{group,category:'Packing'},date(t.day,-1)))
    +`<h3>Trip spending &middot; ${money(active('expense',group).reduce((n,r)=>n+Number(r.details.amount||0),0))}</h3>`
    +form(input('title','Expense')+input('cost','Cost','number','','min=0.01 step=0.01'),'Log expense',v=>add('expense',v.title,{amount:+v.cost,category:'Travel',group}))
    +`<h3>Useful words</h3>`+active('note',group).map(r=>line(r.title,r.details.notes,btn('Hear',()=>{if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(r.title));else toast('Speech unavailable')}))).join('')
    +form(input('title','Phrase')+input('meaning','Meaning'),'Save phrase',v=>add('note',v.title,{group,notes:v.meaning})),edit(t))
  }).join('')
 }
 function finance(){
  const monthly=r=>r.day.slice(0,7)===today().slice(0,7)
  const spent=by('expense').filter(monthly).reduce((a,r)=>a+(Number(r.details.amount)||0),0)
  const budget=by('budget').find(monthly)
  return panel("This month's budget",`<h2>${budget?money(budget.details.amount-spent)+' left':money(spent)+' spent'}</h2>`
   +form(input('amount','Budget','number',budget?.details.amount||'','min=0 step=0.01'),'Set budget',v=>budget?patch(budget,{amount:+v.amount}):add('budget','Monthly budget',{amount:+v.amount}))
   +form(input('title','What was it?')+input('amount','Amount','number','','min=0.01 step=0.01')+'<label>Category<select name="category">'+['Food','Transport','Fun','Home','Health','Shopping'].map(c=>`<option>${c}</option>`).join('')+'</select></label>','Log',v=>add('expense',v.title,{amount:+v.amount,category:v.category})))
   +by('saving').map(r=>panel(r.title,line(money(r.details.amount),'of '+money(r.details.target),[25,100].map(n=>btn('+'+money(n),()=>patch(r,{amount:(+r.details.amount||0)+n}))).join('')))).join('')
 }
 function learning(){
  if(tab==='Journal'){
   mount=()=>{document.getElementById('find-journal').oninput=e=>{
    const q=e.target.value.toLowerCase()
    document.querySelectorAll('.module-grid .module-card').forEach((el,i)=>{
     const r=by('journal')[i]
     el.hidden=!([r?.title,r?.details.notes].join(' ').toLowerCase().includes(q))
    })
   }}
   return panel('Find entries','<input id="find-journal" type="search" aria-label="Search journal" placeholder="Search entries or #tags">')
  }
  return panel('Reading list',by('book').filter(r=>r.status!=='completed').map(r=>line(r.title,`${r.details.progress||0}%`,btn('+10 pages',async()=>{
   if(!r.details.totalPages){editor('book',r);return}
   const pages=Math.min(+r.details.totalPages,(+r.details.pages||0)+10)
   return patch(r,{pages,progress:Math.round(100*pages/r.details.totalPages)},pages===+r.details.totalPages?'completed':'in_progress')
  })+btn(r.status==='pending'?'Start reading':'Finished',()=>r.status==='pending'?patch(r,{},'in_progress'):patch(r,{progress:100,pages:r.details.totalPages||r.details.pages},'completed')))).join('')+btn('Add book',()=>editor('book')))+cards()
 }
 function goals(){
  return panel('Milestones',by('goal').map(r=>{
   const steps=Array.isArray(r.details.steps)?r.details.steps:[]
   const save=next=>patch(r,{steps:next,progress:Math.round(100*next.filter(x=>x.done).length/next.length)})
   return `<h3>${esc(r.title)}</h3>`+steps.map((s,i)=>line(s.name,s.done?'Complete':'Next step',btn(s.done?'Undo':'Done',()=>save(steps.map((x,j)=>i===j?{...x,done:!x.done}:x)))+(!s.done?schedule(s.name,30,'Goal'):''))).join('')+form(input('name','Milestone'),'Add',v=>save([...steps,{name:v.name,done:false}]))
  }).join('')+btn('Go to trips',()=>nav('Traveller'))+btn('Weekly review',()=>review()))
 }
 function plate(){
  return panel('Food groups',`<div class="tool-actions">${[['Vegetables',3],['Protein',2],['Grains',2],['Fruit',2]].map(([name,count])=>{
   const n=by('wellness',today()).filter(r=>r.details.food===name).length
   return btn(name+' '+n+'/'+count,()=>add('wellness',name,{metric:'portion',food:name},today(),'completed'),n>=count?'primary':'secondary')
  }).join('')}</div>`)
 }
 let mount=()=>{}
 const screens={Student:student,Yoga:yoga,Garden:garden,Traveller:travel,Athlete:athlete,People:family,Library:learning,Money:finance,Goals:goals,'Health & Fitness':plate}
 const html=screens[page]?.()||''
 async function run(fn,node){
  let result
  try{result=fn()}catch(error){toast(error.message);return}
  if(!result?.then)return
  node.disabled=true
  try{const saved=await result;if(saved){await load();render()}}
  catch(e){toast(e.message)}
  finally{node.disabled=false}
 }
 function bind(){
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>run(()=>actions[+b.dataset.tool](b),b))
  document.querySelectorAll('[data-tool-form]').forEach(f=>f.onsubmit=e=>{
   e.preventDefault()
   const values=Object.fromEntries(new FormData(f))
   if(values.harvest&&values.harvest<today())return toast('Choose a harvest date on or after planting.')
   run(()=>forms[+f.dataset.toolForm](values),f.querySelector('button'))
  })
  mount()
 }
 return {html,bind}
}
