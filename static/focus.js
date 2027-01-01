// Store deadlines, not ticks, so suspended tabs and page reloads keep accurate time.
export function createFocus({user,records,api,today,localDate,esc,toast,append}){
 const key=()=> 'lw-focus:'+user()?.email
 let saving=false,failed=false,refreshReport=null
 const read=()=>{
  try{return JSON.parse(localStorage.getItem(key()))||{minutes:25}}
  catch{return {minutes:25}}
 }
 function write(state){
  localStorage.setItem(key(),JSON.stringify(state))
  failed=false
  draw()
 }
 const sessions=()=>records().filter(r=>r.kind==='wellness'&&r.status==='completed'&&r.details.metric==='focus')
 const minutes=rows=>rows.reduce((sum,r)=>sum+(Number(r.details.amount)||0),0)
 const week=()=>Array.from({length:7},(_,i)=>{
  const d=new Date()
  d.setDate(d.getDate()-(d.getDay()+6)%7+i)
  return localDate(d)
 })
 function report(){
  const dialog=document.querySelector('#editor')
  function show(range){
   const days=range==='Today'?[today()]:week()
   refreshReport=()=>show(range)
   const rows=sessions().filter(r=>days.includes(r.day)), totals=new Map()
   for(const r of rows){
    const name=records().find(t=>t.id===r.details.focusTask)?.title||r.details.focusLabel||'Independent focus'
    totals.set(name,(totals.get(name)||0)+Number(r.details.amount||0))
   }
   dialog.innerHTML=`<section class="focus-report"><div class="panel-head"><h2>Focus by task</h2><button class="plain" aria-label="Close">&times;</button></div>
   <p>${minutes(rows)} min &middot; ${rows.length} ${rows.length===1?'session':'sessions'}</p>
   <div class="focus-tabs">${['Today','This week'].map(x=>`<button aria-pressed="${x===range}">${x}</button>`).join('')}</div>
   ${[...totals].sort((a,b)=>b[1]-a[1]).map(([name,n])=>`<div class="focus-line"><span>${esc(name)}</span><b>${n} min</b><progress max="${minutes(rows)||1}" value="${n}"></progress></div>`).join('')||'<p>No completed sessions yet.</p>'}</section>`
   dialog.querySelector('.plain').onclick=()=>dialog.close()
   dialog.querySelectorAll('.focus-tabs button').forEach(b=>b.onclick=()=>show(b.textContent))
  }
  show('Today')
  dialog.addEventListener('close',()=>{refreshReport=null},{once:true})
  dialog.showModal()
 }
 const markup=()=>`<section class="panel focus-panel">
  <div class="focus-head"><i aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 4V2m6 6 2-2m-8 8 3-4"/></svg></i><div><h2>Focus timer</h2><small id="focus-summary"></small></div><button class="focus-report-link">By task</button></div>
  <div class="focus-tabs"><button data-mode="25">25 min sprint</button><button data-mode="50">50 min deep</button></div>
  <div class="session-face"><small id="focus-state"></small><output aria-live="off" id="focus-clock"></output><span id="focus-length"></span></div>
  <label for="focus-task">Working on</label><select id="focus-task"></select>
  <div class="session-progress"></div>
  <div class="focus-controls"><button id="focus-action"></button><button id="focus-reset" aria-label="Reset focus timer" title="Reset">&#8634;</button></div>
 </section>`
 function draw(){
  const panel=document.querySelector('.focus-panel')
  if(!panel)return
  const state=read(),rows=sessions().filter(r=>r.day===today())
  const tasks=records().filter(r=>r.kind==='task'&&r.day===today()&&r.status!=='completed').sort((a,b)=>Number(!!b.details.starred)-Number(!!a.details.starred))
  const pick=panel.querySelector('select')
  if(state.task&&!tasks.some(t=>t.id===state.task)&&state.id)tasks.push({id:state.task,title:state.label})
  pick.innerHTML=tasks.map(t=>`<option value="${esc(t.id)}">${t.details?.starred?'&#9733; ':''}${esc(t.title)}</option>`).join('')+'<option value="">Independent focus</option>'
  if(state.task===''||tasks.some(t=>t.id===state.task))pick.value=state.task
  pick.disabled=!!state.id
  panel.querySelector('#focus-summary').textContent=`${rows.length} of 4 sessions \u00b7 ${minutes(rows)}m today`
  panel.querySelector('.session-progress').innerHTML=[0,1,2,3].map(i=>`<i class="${i<rows.length?'filled':''}"></i>`).join('')
  panel.querySelectorAll('[data-mode]').forEach(b=>{
   b.setAttribute('aria-pressed',String(+b.dataset.mode===state.minutes))
   b.disabled=!!state.id
   b.onclick=()=>write({minutes:+b.dataset.mode,task:pick.value})
  })
  pick.onchange=()=>write({minutes:state.minutes,task:pick.value})
  panel.querySelector('.focus-report-link').onclick=report
  panel.querySelector('#focus-state').textContent=failed?'Save failed':saving?'Saving':state.end?'Focusing':state.id?'Paused':'Ready'
  panel.querySelector('#focus-length').textContent='of '+state.minutes+' min'
  const action=panel.querySelector('#focus-action'),reset=panel.querySelector('#focus-reset')
  action.disabled=reset.disabled=saving
  action.textContent=failed?'Retry save':saving?'Saving...':state.end?'Pause':state.id?'Resume':'Start session'
  action.onclick=()=>{
   const now=Date.now()
   if(failed){failed=false;tick();return}
   if(state.end){
    if(state.end<=now)return tick()
    write({...state,left:state.end-now,end:0})
   }else if(state.id)write({...state,end:now+state.left})
   else write({id:crypto.getRandomValues(new Uint32Array(4)).join('-'),minutes:state.minutes,end:now+state.minutes*60000,task:pick.value,label:tasks.find(t=>t.id===pick.value)?.title||'Independent focus'})
  }
  reset.onclick=()=>write({minutes:state.minutes,task:pick.value})
  paint(state)
 }
 function paint(state){
  const clock=document.querySelector('#focus-clock')
  if(!clock)return
  const seconds=Math.max(0,Math.ceil((state.end?state.end-Date.now():state.left??state.minutes*60000)/1000))
  clock.textContent=[Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':')
  clock.parentElement.style.setProperty('--elapsed',(100-100*seconds/(state.minutes*60))+'%')
 }
 async function finish(state){
  const owner=key()
  const save=async()=>{
   if(owner!==key()||read().end!==state.end||read().id!==state.id)return
   const entry={kind:'wellness',title:'Focus session',day:localDate(new Date(state.end)),status:'completed',
    details:{metric:'focus',amount:state.minutes,unit:'min',focusTask:state.task,focusLabel:state.label,sessionId:state.id}}
   if(!records().some(r=>r.details.sessionId===state.id)){
    const {id}=await api('/entries','POST',entry)
    if(key()!==owner)return
    append({...entry,id})
   }
   write({minutes:state.minutes,task:state.task})
   toast(state.minutes+' minutes complete. Take a short break.')
  }
  saving=true
  draw()
  try{if(navigator.locks)await navigator.locks.request(owner,save);else await save()}
  catch(e){failed=true;toast('Session not saved. Retry in the focus timer.')}
  finally{saving=false;draw();if(document.querySelector('#editor[open] .focus-report'))refreshReport?.()}
 }
 function tick(){
  if(!user())return
  const state=read()
  if(state.end&&state.end<=Date.now()&&!saving&&!failed)void finish(state)
  paint(state)
 }
 window.addEventListener('storage',e=>{if(user()&&e.key===key())draw()})
 setInterval(tick,500)
 return {markup,draw,sessions,minutes,week,clear:()=>localStorage.removeItem(key())}
}
