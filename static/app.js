import {bindWellbeing,stepGoal} from './wellbeing.js'
import {clearMap} from './streets.js'
import {rangeFields,withRange,presetStart,endOf} from './time-range.js'
import {landmark,sceneView} from './scenes.js'
import {calendarTools} from './calendar-tools.js'
import {toolsFor} from './planner-tools.js'
import {planning} from './day-plan.js'
import {createFocus} from './focus.js'
import {reminderChoices,chooseReminder} from './reminders.js'
import {health,bindHealth,targetFields,chart} from './fitness.js'
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>localDate();
const pages=[
 ['Today','◉',''],['Calendar','▦','event'],['Tasks','✓','task'],['Habits','◌','habit'],['Health & Fitness','&#9825;','wellness'],['Goals','◎','goal'],['Money','₹','expense'],['Library','▤','book'],['People','♧','person'],['Vision','✳','vision'],['Wrapped','✦',''],['Settings','⚙','']
];
const config={task:['Task','Tasks'],event:['Event','Schedule'],habit:['Habit','Habit tracker'],workout:['Workout','Gym & fitness'],sport:['Activity','Sports'],wellness:['Metric','Wellness'],goal:['Goal','Goals'],expense:['Expense','Expenses'],saving:['Savings goal','Savings'],book:['Book','Library'],journal:['Entry','Journal'],person:['Connection','People'],vision:['Vision','Vision board'],trip:['Trip','Travel'],income:['Income','Income'],budget:['Budget','Budgets'],bill:['Bill','Bills'],subscription:['Subscription','Subscriptions'],preference:['Preference','Memory'],note:['Note','Quick notes']};
let me=null, data=[], page='Today', phaseOverride=null, autoPlay=false, autoTimer=null, taskFilter='all', month=new Date(), selectedDay=today(), chat=[], proposal=null;
let uploading=false, busy=false, authSignup=false;
const phNames=['Morning','Noon','Evening','Night'];
function phase(){let h=new Date().getHours();return Number.isInteger(phaseOverride)&&phaseOverride>=0&&phaseOverride<phNames.length?phaseOverride:(h>=5&&h<12?0:h>=12&&h<17?1:h>=17&&h<20?2:3)}
function by(kind,day){return data.filter(x=>x.kind===kind&&(!day||x.day===day))}
const countDone=items=>items.filter(x=>x.status==='completed').length;
const progress=(items)=>items.length?Math.round(countDone(items)/items.length*100):0;
const currency=()=>localStorage.getItem('lw-currency:'+me.email)||'INR'
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:currency(),minimumFractionDigits:0,maximumFractionDigits:2}).format(n||0);
const displayDate=(d=new Date())=>d.toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'});
const fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-IN',{month:'short',day:'numeric'});
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('show'),2800)}
async function api(path,method='GET',body){const opt={method,headers:{'Content-Type':'application/json'},credentials:'same-origin'};if(body!==undefined)opt.body=JSON.stringify(body);let r=await fetch('/api'+path+(method==='PUT'&&path.startsWith('/entries/')?'?timezone_offset='+timezoneOffset():''),opt);let v=await r.json().catch(()=>({}));if(!r.ok)throw new Error(typeof v.detail==='string'?v.detail:'Request failed. Please check the input.');return v}
let helperChat=[], dayReview=null
const timezoneOffset=()=>new Date().getTimezoneOffset()
let habitHistory={}
async function load(){
 [data,chat,helperChat,dayReview,habitHistory]=await Promise.all([
  api('/entries'),api('/agent/history'),api('/chat/history').catch(()=>[]),
  api('/planner/review?'+new URLSearchParams({day:today(),timezone_offset:timezoneOffset()})).catch(()=>null),
  api('/habits/history?today='+today()).catch(()=>({}))
 ])
}
setInterval(async()=>{
 const panel=$('#live-day-review')
 if(!me||!panel||document.hidden)return
 try{
  const report=await api('/planner/review?'+new URLSearchParams({day:today(),timezone_offset:timezoneOffset()}))
  if(panel.isConnected){dayReview=report;panel.innerHTML=reviewSummary()}
 }catch{/* Keep the last available review during a connection interruption. */}
},60000)
function reviewSummary(){
 if(!dayReview?.day)return ''
 const {day,previous_month:past}=dayReview
 return `<p>${day.done.length} complete ? ${day.late.length} late ? ${day.missed.length} overdue ? ${day.remaining.length} remaining</p>
 ${day.late.length?`<ul>${day.late.map(item=>`<li>${esc(item.title)} ? ${item.minutes} min late (${esc(item.due.slice(11))} ? ${esc(item.completed.slice(11))})</li>`).join('')}</ul>`:''}
 ${day.missed.length?`<p>Overdue: ${day.missed.map(esc).join(', ')}</p>`:''}
 ${past.missed_count||past.late_count?`<p>Previous month (${esc(past.month)}): ${past.missed_count} missed and ${past.late_count} completed late.</p>`:''}`
}
let storageHint=""
async function start(afterLogin=false){
 try{
  const session=await api('/session')
  me=session.account
  storageHint=session.storage==='SQLite'?'Local SQLite database. Accounts created on the hosted site are separate.':session.storage==='PostgreSQL'?'Connected to PostgreSQL. Use your Life Wrapped account.':''
  if(!me){
   auth()
   if(afterLogin)$('#auth-message').textContent='Sign-in succeeded but the session cookie was unavailable. Check your browser cookie settings and local server configuration.'
   return
  }
 }catch(error){
  me=null;
  auth();
  if(afterLogin)$('#auth-message').textContent='Your account was accepted, but the session could not be opened. Allow cookies and sign in again.';
  else if(error.message!=='Please sign in.')$('#auth-message').textContent=error.message;
  return;
 }
 try{
  await load();
  if(!openHash())render();
 }catch(error){
  console.error('Planner loading failed',error);
  $('#app').innerHTML='<main class="panel"><h1>Signed in</h1><p role="alert">Your planner could not load. Your account is saved.</p><button class="primary" id="retry-load">Retry loading</button></main>';
  $('#retry-load').onclick=()=>start(true);
 }
}
function auth(){ $('#app').innerHTML=`<div class="auth"><div class="auth-art"><div class="orbit o1"></div><div class="orbit o2"></div><div class="orb"></div><div class="auth-copy"><div class="brand">◉ life<span>wrapped</span></div><h1>Make time<br>for your life.</h1><p>A calmer way to plan, grow and reflect.</p></div></div><div class="auth-form"><div class="eyebrow">YOUR PERSONAL LIFE OS</div><h1>${authSignup?'Create your account':'Welcome back.'}</h1><p class="muted">${authSignup?'Start with a clean slate.':'Sign in to your own space.'}</p>${storageHint?`<p class="muted">${storageHint}</p>`:''}<form id="authForm">${authSignup?'<label>Name<input name="name" maxlength="80" required autocomplete="name"></label>':''}<label>Email<input type="email" name="email" maxlength="200" required autocomplete="email"></label><label>Password<input type="password" name="password" minlength="8" maxlength="128" required autocomplete="${authSignup?'new-password':'current-password'}"></label><small class="muted">Use 8 to 128 characters for your password.</small><p id="auth-message" role="alert"></p><button class="primary" type="submit">${authSignup?'Create account':'Sign in'}</button></form><button class="link" id="flip">${authSignup?'Already registered? Sign in':'New here? Create an account'}</button></div></div>`;
 const form=$('#authForm'), flip=$('#flip');
 flip.onclick=()=>{
  const email=form.elements.email.value;
  authSignup=!authSignup;
  auth();
  $('#authForm').elements.email.value=email;
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type=submit]');
  if(button.disabled)return;
  const credentials=Object.fromEntries(new FormData(form));
  const message=$('#auth-message');
  message.textContent='';
  button.disabled=flip.disabled=true;
  try{
   await api(authSignup?'/signup':'/login','POST',credentials);
   authSignup=false;
   page='Today';
   await start(true);
  }catch(error){
   if(error.message==='Email already registered.'){
    flip.onclick();
    $('#auth-message').textContent='This email is already registered. Sign in with your existing password.';
    $('#authForm').elements.password.focus();
   }else if(error.message==='Invalid email or password.'){
    message.textContent='Email or password did not match a Life Wrapped account here. Check the email and password you used when signing up.'
    form.elements.password.focus()
    form.elements.password.select()
   }else{
    message.textContent=error instanceof TypeError?'Cannot reach the planner. Check that FastAPI is running on port 8000.':error.message;
   }
  }finally{button.disabled=flip.disabled=false}
 };
}
const collections = {
 'Health & Fitness': {Wellness:'wellness', Gym:'workout', Sports:'sport'},
 Library: {Books:'book', Journal:'journal'}
}
let collectionTab = 'Wellness'
let agentOpen=false, agentExpanded=false
let activeRecognition=null
const pageHash=name=>({Traveller:'travel',Goals:'plans','Health & Fitness':'health',People:'family'})[name]||name.toLowerCase()
const pinKey=()=> 'lw-specialist:'+me.email
function sidebarPages(){
 const pinned=localStorage.getItem(pinKey())
 const active=Object.hasOwn(shortcuts,pinned)?pinned:'Yoga'
 return [...pages.slice(0,2),[active,''],...pages.slice(2)]
}
function openHash(){
 if(/^#fitness-(steps|water|gym|sports|wellness-history|plate)$/.test(location.hash)){
  if(page!=='Health & Fitness')navigate('Health & Fitness',false)
  document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'})
  return true
 }
 const names=[...pages.map(([n])=>n),...Object.keys(shortcuts),...Object.values(collections).flatMap(Object.keys)]
 const name=names.find(n=>pageHash(n)===location.hash.slice(1))
 if(name)navigate(name,false)
 return !!name
}
window.addEventListener('hashchange',()=>{if(me&&!openHash())navigate('Today',false)})
function navigate(destination,push=true){
 if(destination==='AI Agent'){
  agentOpen=true
  render()
  return
 }

 const hash='#'+pageHash(destination)
 if(Object.hasOwn(shortcuts,destination))localStorage.setItem(pinKey(),destination)
 for(const [name,sections] of Object.entries(collections)){
  if(destination===name || Object.hasOwn(sections,destination)){
   collectionTab=destination===name?Object.keys(sections)[0]:destination
   destination=name
   break
  }
 }
 const previous=page,previousFilter=taskFilter;
 page=destination;taskFilter='all';
 try{render()}catch(error){
  page=previous;taskFilter=previousFilter;
  console.error('Planner navigation failed',destination,error);
  toast('Could not open '+destination+'. You can still use the other pages.');
  return;
 }
 if(push&&location.hash!==hash)history.pushState(null,'',hash)
 if(page==='Health & Fitness' && ['Sports','Gym'].includes(collectionTab)){
  document.getElementById('fitness-'+collectionTab.toLowerCase())?.scrollIntoView()
  return
 }
 window.scrollTo(0,0);
}
function navIcon(name,fallback){
 const path={
  Search:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15L21 21',
  Yoga:'M12 20Q2 19 2 10Q12 10 12 20ZM12 20Q22 19 22 10Q12 10 12 20M8 11Q8 7 12 3Q16 7 16 11',
  Garden:'M12 21V13Q3 13 3 5Q12 5 12 13Q12 3 21 3Q21 12 12 12M6 21H18',
  Student:'M2 9L12 4L22 9L12 14ZM6 11V17Q12 21 18 17V11M22 9V16',
  Traveller:'M3 10L10 11L18 3Q22 1 21 6L14 13L15 21L12 22L10 16L5 20L3 18L7 14L2 12Z',
  Athlete:'M7 3H17V10A5 5 0 0 1 7 10ZM7 6H3Q3 12 7 12M17 6H21Q21 12 17 12M12 15V21M8 21H16',
  Today:'M3 10 12 3 21 10V21H15V13H9V21H3Z',
  Calendar:'M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M7 14H8M12 14H13M7 17H8M12 17H13',
  Tasks:'M20 12V20H4V4H15M9 10L12 13L21 4',
  Habits:'M20 10A8 8 0 1 0 20 15M20 5V10H15M9 12L11 14L15 10',
  'Health & Fitness':'M3 13C-2 6 7 1 12 7C17 1 26 6 21 13L12 21L6 15M2 12H8L10 9L13 15L15 12H19',
  Goals:'M2 20L8 4L13 13L16 8L22 20Z',
  Money:'M19 6V3H5A2 2 0 0 0 5 7H21V20H5Q3 20 3 18V5M21 12H16V16H21',
  Library:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
  People:'M13 7A4 4 0 1 1 5 7A4 4 0 1 1 13 7M2 20V18Q2 14 9 14Q16 14 16 18V20M17 4Q22 7 17 10M19 14Q22 15 22 20',
  Vision:'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  Wrapped:'M4 20V13M9 20V5M14 20V10M19 20V3',
  Settings:'M3 6H6M10 6H21M3 12H14M18 12H21M3 18H6M10 18H21M10 6a2 2 0 1 1-4 0a2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0M10 18a2 2 0 1 1-4 0a2 2 0 1 1 4 0'
 }[name]
 return path?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`:fallback
}
const navWidthKey=()=> 'lw-wide-nav:'+me.email
function render(){clearMap();if(activeRecognition){activeRecognition.abort();activeRecognition=null}if(!me)return auth();document.body.dataset.phase=phNames[phase()].toLowerCase();$('#app').innerHTML=`<div class="shell" data-wide="${localStorage.getItem(navWidthKey())==='true'}"><aside id="workspace-nav">
<button id="nav-width" type="button" aria-label="Toggle sidebar width" aria-expanded="${localStorage.getItem(navWidthKey())==='true'}" title="Expand or collapse sidebar"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16m4-11 3 3-3 3"/></svg></button><div class="brand">◉ life<span>wrapped</span></div><div class="nav-group">WORKSPACE</div><button type="button" class="primary rail-add" id="quickAdd" aria-label="Quick add" title="Quick add (N)">+</button><button type="button" id="searchPlanner" aria-label="Search and commands" title="Search and commands (Ctrl + K)" aria-haspopup="dialog">${navIcon('Search')}</button><nav>${sidebarPages().map(([n,i])=>`<button data-nav="${n}" title="${n}" aria-label="${n}" class="nav ${page===n?'active':''}"><span class="nav-icon" aria-hidden="true">${navIcon(n,i)}</span>${n}${page===n?'<span class="active-dot"></span>':''}</button>`).join('')}</nav><div class="account"><div class="avatar">${esc(me.name.slice(0,1).toUpperCase())}</div><div><b>${esc(me.name)}</b><small>${me.demo?'Demo workspace':'Personal workspace'}</small></div><button title="Sign out" class="plain" id="logout">↪</button></div></aside><main><header><button class="mobile-toggle plain" id="menuToggle" aria-label="Toggle menu">☰</button><div class="crumb">My life <span>/</span> ${esc(page)}</div></header><div class="content" id="content">${workspaceContent()}</div></main></div>`;
 if(agentOpen)mountAgent()
 bind(); bindWorkspace(); if(page==='Today')bindToday(); }
function heading(k,t,d,extra=''){return `<div class="page-heading panorama" data-scene="${esc(page)}" style="--sky:${({Money:'#137565',Goals:'#304ac0',People:'#a62e72',Library:'#793eb6','Health & Fitness':'#007782',Habits:'#208084',Vision:'#7040a5',Wrapped:'#9c3877'})[page]||shortcuts[page]?.[3]||'#2456ae'}">${landscape()}${landmark(page)}<div><span class="eyebrow">${esc(k)}</span><h1>${esc(t)}</h1><p class="muted">${esc(d)}</p></div>${extra}</div>`}
function bar(n){return `<div class="progress"><i style="width:${Math.max(0,Math.min(100,Number(n)||0))}%"></i></div>`}
function panel(title,body,extra=''){return `<section class="panel"><div class="panel-head"><h2>${esc(title)}</h2>${extra}</div>${body}</section>`}
function empty(text='Nothing here yet. Add your first item.'){return `<div class="empty">${esc(text)}</div>`}
function row(x){const d=x.details||{};return `<div class="entry ${x.status==='completed'?'done':''}" data-entry="${esc(x.id)}"><button class="check ${x.status==='completed'?'checked':''}" data-check="${esc(x.id)}" aria-label="${x.status==='completed'?'Reopen':'Complete'} ${esc(x.title)}">${x.status==='completed'?'✓':''}</button><div class="entry-main"><b class="entry-title">${esc(x.title)}</b><small>${[d.time,d.category,x.day!==today()?fmtDate(x.day):''].filter(Boolean).map(esc).join(' · ')||config[x.kind]?.[0]||''}</small></div><span class="status ${x.status}">${(x.status||'pending').replace('_',' ')}</span><button data-edit="${esc(x.id)}" class="plain" title="Edit">···</button></div>`}
const phaseMotivation=[
 'Start with one thing that matters. Give it your best hour.',
 'Take a proper break, then pick one thing to finish strong.',
 'Look at what moved forward today. Give one loose end your attention.',
 'Write down tomorrow?s first step. Rest is part of the work.'
]
function hero(){
 return `<section class="hero" data-hero-phase="${phase()}">
 <div class="sky-stars">${Array.from({length:18},(_,i)=>`<i style="left:${(i*43+11)%96}%;top:${(i*19+7)%65}%"></i>`).join('')}</div>
 ${landscape()}
 <div class="hero-copy"><div class="hero-date">${displayDate()} <span class="hero-clock"><span id="clock"></span></span></div>
 <h1></h1><p></p></div>
 <div class="hero-capture"><form id="hero-capture">
 <input name="query" required maxlength="160" autocomplete="off" aria-label="Quick capture" placeholder="Quick add...">
 <button type="button" id="capture-mic" aria-label="Dictate entry"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6"/></svg></button>
 <button type="submit" aria-label="Add entry">&uarr;</button></form>
 <output id="hero-capture-hint" hidden></output>
 <button id="close-day">&#9790; &nbsp;Close the day</button></div></section>`
}
function statCards(){let t=by('task',today()),h=by('habit',today()),g=by('workout',today()),s=by('sport',today()),w=by('wellness'),b=by('book');return [
 ['Tasks','✓',countDone(t)+' / '+t.length,'Today’s tasks',progress(t),t.filter(x=>x.status!=='completed').slice(0,3).map(x=>x.title),'mint'],
 ['Habits','◌',countDone(h)+' / '+h.length,'Daily habits',progress(h),h.map(x=>x.title),'lilac'],
 ['Gym','✚',g.length?countDone(g)+' / '+g.length:'0','Workout sessions',progress(g),g.map(x=>x.title+(x.details.time?' · '+x.details.time:'')),'peach'],
 ['Sports','◈',s.length?countDone(s)+' / '+s.length:'0','Activities',progress(s),s.map(x=>x.title),'blue'],
 ['Wellness','♡',w.length+' metrics','Wellbeing logs',null,w.map(x=>x.title+': '+(x.details.amount??0)+' '+(x.details.unit||'')),'cream'],
 ['Library','▤',b.length+' books','Learning journey',null,b.map(x=>x.title),'pink']
 ].map(([p,i,v,l,n,items,c])=>`<div class="stat-wrap"><button class="stat ${c}" data-nav="${p}"><span class="stat-top"><span class="stat-icon">${i}</span><span>↗</span></span><strong>${esc(v)}</strong><span>${esc(l)}</span>${n!==null?bar(n):''}</button><div class="hover-preview" tabindex="-1"><b>${p} preview</b>${items.length?items.map(s=>`<div>• ${esc(s)}</div>`).join(''):'<div>No records yet.</div>'}<button class="link" data-nav="${p}">Open ${p} →</button></div></div>`).join('')}
function timeline(items,withDate=false){return items.length?items.sort((a,b)=>(withDate?a.day.localeCompare(b.day):0)||String(a.details.time||'99').localeCompare(String(b.details.time||'99'))).map(x=>`<div class="time-row"><span>${withDate?esc(fmtDate(x.day))+' ':''}${esc(x.details.time||'Anytime')}</span><div><b>${esc(x.title)}</b><small>${esc(x.details.category||config[x.kind]?.[0]||x.kind)} ${x.details.duration?' · '+esc(x.details.duration)+' min':''}</small></div><button class="plain" data-edit="${esc(x.id)}">···</button></div>`).join(''):empty('No events scheduled.')}
function datesBack(n){
 return Array.from({length:n},(_,i)=>{const d=new Date();d.setDate(d.getDate()+i+1-n);return localDate(d)})
}
function moodHistory(n){
 const moods=['rough','low','okay','good','great']
 return `<div class="hours-label"><b>Last ${n} days</b></div><div class="mood-strip">${datesBack(n).map(day=>{
  const mood=by('journal',day).find(t=>t.details.mood)?.details.mood
  const i=moods.indexOf(String(mood).toLowerCase())
  return `<div title="${day} ? ${esc(mood||'No check-in')}"><i style="--mood:${['#ed5478','#fb9666','#f6bb34','#3aa8ed','#17ab84'][i]||'transparent'};height:${20*(i+1)}%"></i>${n===7?`<small>${day===today()?'Today':new Date(day+'T12:00').toLocaleDateString('en',{weekday:'short'})}</small>`:''}</div>`
 }).join('')}</div>`
}
function todaysHabits(){
 return by('habit').filter(h=>h.day===today()||h.details.daily&&h.day<today()).map(h=>h.day===today()?h:{...h,status:habitHistory?.[h.id]?.days.includes(today())?'completed':'pending'})
}
function habitTile(h,i){
 const hits=new Set(habitHistory?.[h.id]?.days||[])
 const source=by('habit').find(r=>r.id===h.id)
 if(source.status==='completed')hits.add(source.day)
 let streak=0,day=new Date()
 if(!hits.has(today()))day.setDate(day.getDate()-1)
 while(hits.has(localDate(day))){streak++;day.setDate(day.getDate()-1)}
 return `<div class="daily-habit" style="--tone:${['#178ce4','#8356ff','#0ca476','#e04a91','#d99500','#454fa2'][i%6]}">
 <button class="habit-hit" aria-label="Toggle ${esc(h.title)}" aria-pressed="${h.status==='completed'}" data-check="${esc(h.id)}">${h.status==='completed'?'&#10003;':'+'}</button>
 <div><button class="habit-name" data-edit="${esc(h.id)}">${esc(h.title)} ${streak?`<small>? ${streak}d</small>`:''}</button><div class="habit-days">${focus.week().map((d,j)=>`<span class="${hits.has(d)?'hit':''}" title="${d}">${'MTWTFSS'[j]}</span>`).join('')}</div></div></div>`
}
function priorityList(tasks){
 const top=tasks.filter(t=>t.details.starred).slice(0,3)
 const group=items=>items.map(t=>`<div class="priority-item">${row(t).replace('</small>',`<span data-focus-total="${esc(t.id)}"></span></small>`)}<button class="star-task" data-star="${esc(t.id)}" aria-label="Prioritize ${esc(t.title)}" aria-pressed="${top.includes(t)}">${top.includes(t)?'&#9733;':'&#9734;'}</button></div>`).join('')
 return `<div class="hours-label"><b>Top three</b><span>Star to promote</span></div>${group(top)}
 <div class="hours-label"><b>Later today</b></div>${group(tasks.filter(t=>!top.includes(t)))}`
}
const dayPlan=planning({user:()=>me,by,editor,today,dayMinute,esc,api,load,render,toast})
function dashboard(){
 const daily=data.filter(r=>r.day===today()), tasks=daily.filter(r=>r.kind==='task'), habits=todaysHabits();
 const scheduled=r=>['event','workout','sport','trip','bill'].includes(r.kind)||r.details.time;
 const byTime=(a,b)=>String(a.details.time||'99').localeCompare(String(b.details.time||'99'));
 const agenda=daily.filter(scheduled).sort(byTime), tomorrow=localDate(new Date(new Date().setDate(new Date().getDate()+1)));
 const next=data.filter(r=>r.day===tomorrow&&scheduled(r)).sort(byTime);
 const water=daily.filter(r=>r.kind==='wellness'&&r.details.metric==='hydration').reduce((n,r)=>n+(Number(r.details.amount)||0),0);
 const steps=daily.filter(r=>r.kind==='wellness'&&String(r.details.unit).toLowerCase()==='steps').reduce((n,r)=>n+(Number(r.details.amount)||0),0);
 const pending=tasks.filter(r=>r.status!=='completed'), attention=data.filter(r=>r.day<=today()&&['bill','subscription','person'].includes(r.kind)&&r.status!=='completed');
 const clock=new Date().getHours()*60+new Date().getMinutes();
 const timed=agenda.map(r=>({r,start:dayMinute(r.details.time),duration:Math.max(1,Number(r.details.duration)||30)})).filter(x=>x.start!==null);
 const occupied=Array.from({length:24},(_,h)=>Array.from({length:60},(_,m)=>h*60+m).filter(m=>timed.some(x=>x.start<=m&&m<x.start+x.duration)).length);
 const metric=(label,value,caption,action)=>`<div class="daily-metric"><small><i aria-hidden="true">${metricIcon(label)}</i>${label}</small><strong>${value}</strong><span>${caption}</span>${action||''}</div>`;
 const reading=data.filter(r=>r.kind==='book'&&r.status!=='completed').slice(-1)[0];
 const book=reading||by('book').at(-1)
 const jap=daily.filter(r=>r.kind==='wellness'&&r.details.metric==='jap').reduce((sum,r)=>sum+(Number(r.details.amount)||0),0)
 const bookProgress=book?.status==='completed'?100:book?.details.totalPages>0?Math.round((Number(book.details.pages)||0)*100/book.details.totalPages):Number(book?.details.progress)||0
 const tracker=(label,value,hint,color,action)=>`<div class="daily-habit fixed-habit" style="--tone:${color}">
 <div><strong>${label}</strong><b>${esc(value)}</b><small>${esc(hint)}</small></div>
 <button class="habit-log" ${action} aria-label="Update ${label}">+</button></div>`
 const fixedHabits=`<div class="habit-tiles fixed-habits">
 ${tracker('Water',water.toLocaleString()+' ml','Goal 2,000 ml','#168bdf','data-log-today="water"')}
 ${tracker('Steps',steps.toLocaleString(),'Goal '+stepGoal(by).toLocaleString(),'#0ba077','data-log-today="steps"')}
 ${tracker('Reading',book?bookProgress+'%':'No book',book?.title||'Start a book','#8356ff',reading?'data-pages="'+esc(reading.id)+'" title="Log 10 pages"':'data-add="book"')}
 ${tracker('Jap count',jap.toLocaleString(),'Repetitions today','#e04a91','data-log-today="jap"')}
 </div>`
 const due=attention.find(r=>r.kind==='bill'||r.kind==='subscription');
 const coming=data.filter(r=>r.day>today()&&['trip','event','sport','workout'].includes(r.kind)&&r.status!=='completed').sort((a,b)=>a.day.localeCompare(b.day))[0];
 const notes=data.filter(r=>r.kind==='note'&&!r.details.group).slice(-5).reverse();
 const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return d})
 const weekly=chart(days.map(d=>countDone(by('task',localDate(d)))),days.map(d=>d.toLocaleDateString('en',{weekday:'short'})))
 const segments=timed.filter(({r})=>r.status!=="completed").map(({start,duration},i)=>{
  const angle=180+start/4, length=Math.min(duration,1440-start)/4;
  return `<circle cx="60" cy="60" r="51" pathLength="360" fill="none" stroke="${['#5754d8','#18a68c','#e55e87','#edb343','#2a9fd4'][i%5]}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${length} ${360-length}" transform="rotate(${angle-90} 60 60)"/>`
 }).join('');
 const ring=(label,value,fraction,color)=>`<div class="today-ring"><i aria-hidden="true" style="--ring:${Math.max(0,Math.min(1,fraction))*100}%;--accent:${color}"></i><b>${value}</b><small>${label}</small></div>`;
 const notePanel=panel('Day notes',`<div class="day-notes-list">${notes.map(n=>`<p>${esc(n.details.notes||n.title)}</p>`).join('')||empty('No notes yet.')}</div><form id="day-note"><label>Quick note<input name="note" maxlength="300" required placeholder="Jot a note"></label><button class="primary">Save note</button></form>`);
 const focusSessions=daily.filter(r=>r.kind==='wellness'&&r.details.metric==='focus'&&r.status==='completed').length;
 const summary=panel('Today so far',`<div class="today-rings">${ring('Water',water+' ml',water/2000,'#198de1')}${ring('Steps',steps.toLocaleString(),steps/stepGoal(by),'#0ba077')}${ring('Focus',focusSessions,focusSessions/4,'#795af4')}${ring('Habits',countDone(habits)+'/'+habits.length,habits.length?countDone(habits)/habits.length:0,'#e64b79')}</div>`);

 return `<div class="today-studio"><div class="today-main">
 <div class="scene-wrap">${hero()}<div class="scene-agenda schedule-dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51" fill="none" stroke="#ffffff38" stroke-width="6"/>${segments}<circle cx="60" cy="9" r="3.5" id="dial-now" fill="#fff" stroke="#e65380" stroke-width="2" transform="rotate(${180+clock/4} 60 60)"/></svg><div class="hours" aria-hidden="true"><b>12</b><b>18</b><b>00</b><b>06</b></div><small data-dial-state>Live schedule</small><strong data-dial-title></strong><span data-dial-count></span><small data-dial-time></small><button class="link" data-nav="Calendar">Open calendar &rarr;</button></div></div>
 <div class="daily-metrics">${metric('Water',water+' ml',Math.max(0,2000-water)+' ml to go',`<div class="mini-flask"><i style="height:${Math.min(100,water/20)}%"></i></div><button id="today-water" class="metric-plus" aria-label="Log 250 ml of water" title="Log 250 ml of water">+</button>`)}${metric('Steps',steps.toLocaleString(),Math.max(0,stepGoal(by)-steps).toLocaleString()+' to go',`<div class="step-fill"><i style="width:${Math.min(100,steps*100/stepGoal(by))}%"></i></div><button id="today-steps" class="metric-plus" aria-label="Log 1,000 steps" title="Log 1,000 steps">+</button><button class="link" data-nav="Wellness">Wellness &rarr;</button>`)}${metric('Reading',reading?esc(Number(reading.details.progress)||0)+'%':'&mdash;',reading?esc(reading.title):'No active book',`${reading?`<button class="metric-plus" data-pages="${esc(reading.id)}" title="Log 10 pages">+10</button>`:''}<button class="link" data-nav="Library">Library &rarr;</button>`)}${metric('Bills due',attention.filter(r=>r.kind==='bill'||r.kind==='subscription').length,due?esc(due.title):'No bills due','<button class="link" data-nav="Money">Money &rarr;</button>')}${metric('Coming up',coming?esc(fmtDate(coming.day)):'&mdash;',coming?esc(coming.title):'Nothing scheduled','<button class="link" data-nav="Calendar">Calendar &rarr;</button>')}</div>
 ${dayPlan.summary(timed,occupied,`<div class="hours-label"><b>Busy hours</b><span>${timed.length} blocks &middot; ${occupied.reduce((sum,n)=>sum+n,0)} min planned</span></div><div class="day-load">${occupied.map((n,h)=>`<span data-hour="${h}" title="${h}:00 - ${n} scheduled minutes" style="--load:${n/60}"><i></i>${h%4===0?h: ''}</span>`).join('')}</div>`)}
 ${agenda.some(r=>dayMinute(r.details.time)===null)?panel('All day',agenda.filter(r=>dayMinute(r.details.time)===null).map(row).join('')):''}
 <div class="split">${panel("Today's list",`<small class="muted">${countDone(tasks)} of ${tasks.length} done &middot; ${pending.reduce((a,t)=>a+(Number(t.details.duration)||30),0)} min left</small><progress class="task-completion"  max="${tasks.length||1}" value="${countDone(tasks)}"></progress><form id="fast-task"><input required maxlength="160" placeholder="Add a task and press Enter..." aria-label="New task"><button class="secondary">Add</button></form><div class="priority-list">${tasks.length?priorityList([...pending,...tasks.filter(r=>r.status==='completed')]):empty('No tasks today.')}</div>`,'<button class="link" data-add="task">+ Task</button>')}${focus.markup()}</div>
 <div class="split">${panel('Needs attention',attention.map(row).join('')||empty('No due reminders.'))}${panel('Habits',fixedHabits,'<button class="link" data-nav="Habits">Manage &rarr;</button>')}</div>
 <div class="split">${panel('How are you feeling?',`<div class="today-moods">${['Rough','Low','Okay','Good','Great'].map(m=>`<button data-mood="${m}">${m}</button>`).join('')}</div>${moodHistory(7)}`,'<button class="link" data-nav="Journal">Journal &rarr;</button>')}${panel('This week','<div id="focus-week"></div>')}</div>
 <details class="recent-work"><summary>Look back at yesterday</summary>${timeline(data.filter(t=>t.day===localDate(days[5])&&['event','task','workout'].includes(t.kind)))}${weekly}</details></div>
 ${rightRail(`${notePanel}${summary}${dayReview?.day?panel('Day review',`<div id="live-day-review">${reviewSummary()}</div>`):''}${panel('Tomorrow',timeline(next))}`)}</div>`
}
function dayMinute(value){
 if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value||''))return null;
 const [hour,minute]=value.split(':').map(Number);return hour*60+minute
}
const focus=createFocus({user:()=>me,records:()=>data,api,today,localDate,esc,toast,append(entry){
 data.push(entry)
 updateFocusStats()
}})
function updateFocusStats(){
 const sessions=focus.sessions(),days=focus.week()
 const daily=days.map(day=>focus.minutes(sessions.filter(r=>r.day===day)))
 const count=sessions.filter(r=>r.day===today()).length
 const ring=$('.today-rings .today-ring:nth-child(3)')
 if(ring){
  ring.querySelector('b').textContent=count+'/4'
  ring.querySelector('i').style.setProperty('--ring',Math.min(100,count*25)+'%')
 }
 const weekly=$('#focus-week')
 if(weekly)weekly.innerHTML=`<p class="muted">${daily.reduce((a,b)=>a+b,0)} min of focus this week</p>${chart(daily,['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])}`
 document.querySelectorAll('[data-focus-total]').forEach(el=>{
  const n=focus.minutes(sessions.filter(r=>r.day===today()&&r.details.focusTask===el.dataset.focusTotal))
  el.textContent=n?' / '+n+'m focused':''
 })
}
function refreshScheduleDial(now=new Date()){
 const dial=$('.schedule-dial')
 const clock=now.getHours()*60+now.getMinutes()+now.getSeconds()/60
 const slots=data.filter(r=>['task','event','workout','sport','habit','trip','bill'].includes(r.kind)&&r.status!=='completed'&&r.day===localDate(now))
  .map(r=>({r,start:dayMinute(r.details.time),duration:Math.max(1,Number(r.details.duration)||30)}))
  .filter(item=>item.start!==null).sort((a,b)=>a.start-b.start)
 const active=slots.find(item=>item.start<=clock&&clock<item.start+item.duration)
 const next=slots.find(item=>item.start>clock)
 const item=active||next
 const summary=$('.rail-greeting p')
 if(summary)summary.textContent=active?active.r.title+' is underway.':next?next.r.title+' starts in '+Math.ceil(next.start-clock)+' min.':'What would help you get started?'
 if(!dial)return
 for(const block of document.querySelectorAll('.agenda-block[data-start]')){
  block.classList.toggle('in-session',Number(block.dataset.start)<=clock&&clock<Number(block.dataset.end))
 }
 dayPlan.refresh()
 const left=slots.filter(x=>x.start+x.duration>clock).length
 $('.hero-copy p').textContent=left?left+(left===1?' thing':' things')+' still ahead today.':phaseMotivation[phase()]
 dial.querySelector('#dial-now').setAttribute('transform',`rotate(${180+clock/4} 60 60)`)
 dial.querySelector('[data-dial-state]').textContent=active?'In progress':next?'Free time':'Free time'
 dial.querySelector('[data-dial-title]').textContent=item?item.r.title+(active?'':' next'):'Open time'
 const remaining=item?Math.ceil((active?item.start+item.duration:item.start)-clock):0
 dial.querySelector('[data-dial-count]').textContent=item?(remaining>=60?Math.floor(remaining/60)+'h '+remaining%60+'m':remaining+'m'):''
 dial.querySelector('[data-dial-time]').textContent=item?(active?'Started ':'Starts ')+item.r.details.time:''
}
function bindToday(){
 $('#jump-session').onclick=e=>{
  e.target.closest('details').open=false
  $('.focus-panel').scrollIntoView({block:'center'})
  $('#focus-action').focus({preventScroll:true})
 }
 document.querySelectorAll('[data-slot],.agenda-block[data-edit]:not([data-fixed])').forEach(el=>{
  el.draggable=true
  el.ondragstart=e=>e.dataTransfer.setData('application/x-planner',el.dataset.slot||el.dataset.edit)
 })
 document.querySelectorAll('.day-load [data-hour]').forEach(el=>{
  el.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-planner')){e.preventDefault();el.classList.add('drop-target')}}
  el.ondragleave=()=>el.classList.remove('drop-target')
  el.ondrop=e=>{
   e.preventDefault();el.classList.remove('drop-target')
   const r=data.find(t=>t.id===e.dataTransfer.getData('application/x-planner'))
   if(!r)return
   editor(r.kind,r)
   const field=$('#entry-form').elements.time
   if(field)presetStart(String(el.dataset.hour).padStart(2,'0')+':00')
  }
 })

 document.querySelectorAll('[data-star]').forEach(button=>button.onclick=async()=>{
  const task=data.find(t=>t.id===button.dataset.star)
  if(!task.details.starred&&by('task',today()).filter(t=>t.details.starred).length>=3)return toast('Unstar a task first to change your top three.')
  button.disabled=true
  try{
   await api('/entries/'+task.id,'PUT',{...task,details:{...task.details,starred:!task.details.starred}})
   await load();render()
  }catch(error){toast(error.message);button.disabled=false}
 })
 updateHero()
 refreshScheduleDial()
 const capture=$('#hero-capture')
 if(capture){
  const input=capture.elements.query,hint=$('#hero-capture-hint')
  const showHint=()=>{
   const text=input.value.trim()
   hint.hidden=!text
   hint.textContent=text?quickKinds[quickEntry(text,'auto',today()).kind]+'  /  '+text:''
   capture.querySelector('[type=submit]').disabled=!text
  }
  input.addEventListener('input',showHint)
  showHint()
  bindDictation($('#capture-mic'),input)
  const examples=['Call mum','Coffee $4.50','Read 20 pages','Read tonight','Note: tickets']
  let i=0
  const rotate=setInterval(()=>{
   if(!input.isConnected){clearInterval(rotate);return}
   if(!input.value && document.activeElement!==input)input.placeholder=examples[i++%examples.length]
  },4000)
 }
 if(capture)capture.onsubmit=async event=>{
  event.preventDefault()
  const input=capture.elements.query,button=capture.querySelector('[type=submit]')
  if(!input.value.trim())return
  const item=quickEntry(input.value,'auto',today())
  button.disabled=true
  try{await api('/entries','POST',item);input.value='';await load();render();toast('Added '+item.title)}
  catch(error){toast(error.message)}finally{button.disabled=false}
 }
 $('#fast-task').onsubmit=async e=>{
  e.preventDefault()
  const form=e.target,title=form.querySelector('input').value.trim()
  if(!title)return
  form.querySelector('button').disabled=true
  try{await api('/entries','POST',{kind:'task',title,day:today(),status:'pending',details:{}});await load();render()}
  catch(error){toast(error.message)}finally{form.querySelector('button').disabled=false}
 }
 async function record(kind,title,details){try{await api('/entries','POST',{kind,title,details,day:today(),status:'completed'});await load();render();toast('Saved')}catch(e){toast(e.message)}}
 const close=$('#close-day');if(close)close.onclick=()=>{
  const dialog=$('#editor'), tasks=by('task',today()), habits=todaysHabits();
  dialog.innerHTML=`<form id="day-review"><h2>Close the day</h2>${reviewSummary()}<p>${countDone(tasks)} of ${tasks.length} tasks complete ? ${countDone(habits)} of ${habits.length} habits complete</p><label>Day reflection<textarea name="notes" maxlength="2000" required rows="4"></textarea></label><button class="primary">Save reflection</button> <button type="button" id="cancel-review">Cancel</button></form>`;
  dialog.showModal();
  $('#cancel-review').onclick=()=>dialog.close();
  $('#day-review').onsubmit=async e=>{e.preventDefault();const notes=String(new FormData(e.currentTarget).get('notes')).trim();if(!notes)return;const submit=e.currentTarget.querySelector('[type="submit"], button');submit.disabled=true;
   try{await api('/entries','POST',{kind:'journal',title:'End-of-day review',day:today(),status:'completed',details:{notes}});await load();dialog.close();navigate('Journal');toast('Reflection saved')}catch(error){toast(error.message);submit.disabled=false}
  };
 };
 function quickLog(id,title,details,selector,property,target){
  const button=$(id);if(!button)return;
  button.onclick=async()=>{
   button.disabled=true;
   try{
    await api('/entries','POST',{kind:'wellness',title,details,day:today(),status:'completed'});
    const fill=button.parentElement.querySelector(selector);
    if(fill){const current=parseFloat(fill.style[property])||0;fill.style[property]=Math.min(100,current+details.amount/target*100)+'%';button.parentElement.classList.add('metric-logged')}
    await Promise.all([load(),new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?0:650))]);
    navigate('Wellness');toast(title+' saved');
   }catch(error){toast(error.message);button.disabled=false}
  }
 }
 quickLog('#today-water','Glass of water',{amount:250,unit:'ml',metric:'hydration'},'.mini-flask i','height',2000);
 quickLog('#today-steps','Steps logged',{amount:1000,unit:'steps',metric:'steps'},'.step-fill i','width',stepGoal(by));
 document.querySelectorAll('[data-log-today]').forEach(button=>button.onclick=()=>{
  const metric=button.dataset.logToday
  const [title,unit,amount]={water:['Water','ml',250],steps:['Steps','steps',1000],jap:['Jap count','repetitions',1]}[metric]
  const dialog=$('#editor')
  dialog.innerHTML=`<form id="habit-log"><h2>${title}</h2><label>Add ${unit}<input name="amount" type="number" step="1" min="1" max="100000" required value="${amount}"></label><div class="dialog-actions"><button class="primary">Add</button><button class="secondary" type="button">Cancel</button></div><p role="alert"></p></form>`
  dialog.showModal()
  const form=$('#habit-log')
  form.elements.amount.select()
  form.querySelector('.secondary').onclick=()=>dialog.close()
  form.onsubmit=async event=>{
   event.preventDefault()
   const save=form.querySelector('.primary')
   if(save.disabled)return
   save.disabled=true
   try{
    await api('/entries','POST',{kind:'wellness',title,day:today(),status:'completed',details:{metric:metric==='water'?'hydration':metric,amount:form.elements.amount.valueAsNumber,unit}})
   }catch(error){form.querySelector('[role=alert]').textContent=error.message;save.disabled=false;return}
   dialog.close()
   try{await load();render();toast(title+' updated')}catch{toast('Saved. Refresh to see the new total.')}
  }
 })
 const note=$('#day-note');if(note)note.onsubmit=e=>{e.preventDefault();const value=String(new FormData(note).get('note')).trim();if(value)void record('note',value.slice(0,100),{notes:value})};
 document.querySelectorAll('[data-mood]').forEach(button=>button.onclick=()=>record('journal','Mood check-in',{mood:button.dataset.mood}));
 focus.draw();updateFocusStats()
}

function taskPage(){let all=by('task'),items=all.filter(x=>taskFilter==='all'||x.status===taskFilter);let groups=taskFilter==='all'?['pending','in_progress','completed']:[taskFilter];return heading('PRODUCTIVITY','Tasks','Make progress one task at a time.','<button class="primary" data-add="task">＋ New task</button>')+`<div class="summary-panel"><div><span>Task completion</span><h2>${progress(all)}%</h2>${bar(progress(all))}</div><div><span>Pending</span><h2>${all.filter(x=>x.status==='pending').length}</h2></div><div><span>In progress</span><h2>${all.filter(x=>x.status==='in_progress').length}</h2></div><div><span>Completed</span><h2>${countDone(all)}</h2></div></div><div class="filters">${['all','pending','in_progress','completed'].map(v=>`<button class="${taskFilter===v?'selected':''}" data-filter="${v}">${v.replace('_',' ')}</button>`).join('')}</div>${groups.map(s=>panel(s==='in_progress'?'In progress':s[0].toUpperCase()+s.slice(1),items.filter(x=>x.status===s).map(row).join('')||empty('No tasks in this group.'))).join('')}`}
const quickKinds={auto:'Auto',task:'Task',event:'Event',habit:'Habit',expense:'Expense',note:'Note',wellness:'Health',book:'Reading',goal:'Goal',journal:'Mood'}
function quickEntry(text,kind,base){
 const title=text.trim()
 const details={}
 const amount=title.match(/[$\u20b9\u20ac\u00a3]\s*(\d+(?:\.\d{1,2})?)/)
 const water=title.match(/(\d+)\s+glasses?\s+of\s+water/i)
 const mood=title.match(/^feeling\s+(great|good|okay|low|rough)\b/i)
 if(kind==='auto'){
  if(/^note:/i.test(title))kind='note'
  else if(amount)kind='expense'
  else if(water)kind='wellness'
  else if(mood)kind='journal'
  else if(/^read\s/i.test(title))kind='book'
  else kind='task'
 }
 const day=new Date(base+'T12:00:00')
 if(/\btomorrow\b/i.test(title))day.setDate(day.getDate()+1)
 const weekday=title.match(/\b(?:by|on)\s+(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/i)
 if(weekday){
  const index=['sun','mon','tue','wed','thu','fri','sat'].indexOf(weekday[1].slice(0,3).toLowerCase())
  day.setDate(day.getDate()+(index-day.getDay()+7)%7)
 }
 const time=title.match(/\bat\s+(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?\b/i)
 if(time&&+time[1]<24){
  const hour=time[3]?(+time[1]%12)+(time[3].toLowerCase()==='pm'?12:0):+time[1]
  details.time=String(hour).padStart(2,'0')+':'+(time[2]||'00')
 }
 if(kind==='habit')details.daily=true
 if(kind==='expense'&&amount)details.amount=Number(amount[1])
 if(kind==='wellness'&&water)Object.assign(details,{metric:'hydration',amount:Number(water[1])*250,unit:'ml'})
 if(kind==='journal'&&mood)details.mood=mood[1]
 if(['note','journal'].includes(kind))details.notes=title.replace(/^note:\s*/i,'')
 return {kind,title,day:localDate(day),details}
}
function quickAdd(){
 const dialog=$('#editor')
 const examples=['Call home tomorrow at 6 pm','Coffee $4.50','Read chapter 2','Yoga tomorrow at 7 am','Book flights by Friday','Feeling great today','2 glasses of water','Note: ask about the brief']
 let kind='auto'
 dialog.innerHTML=`<section class="quick-capture"><header><span aria-hidden="true">&#10022;</span><div><h2>Quick add</h2><p>Capture a task, an idea, or something you tracked today.</p></div><button id="quick-close" class="plain" aria-label="Close">&#215;</button></header>
 <div class="quick-types" role="group" aria-label="Entry type">${Object.entries(quickKinds).map(([key,label])=>`<button type="button" data-kind="${key}" aria-pressed="${key==='auto'}">${label}</button>`).join('')}</div>
 <form id="quick-form"><div class="quick-input"><input name="query" aria-label="What would you like to add?" placeholder="Try: Call home tomorrow at 6 pm" required maxlength="160" autocomplete="off"><button class="primary">Add &#8594;</button></div>${rangeFields()}<p id="quick-preview" aria-live="polite"></p><p id="quick-error" role="alert"></p></form>
 <div class="quick-examples"><small>EXAMPLES</small><div>${examples.map((example,index)=>`<button type="button" data-example="${index}">${esc(example)}</button>`).join('')}</div></div>
 <footer><kbd>N</kbd> Quick add <kbd>Esc</kbd> Close</footer></section>`
 dialog.showModal()
 const form=$('#quick-form'),input=form.elements.query,submit=form.querySelector('button')
 let manual=false
 form.querySelector('.clock-pair').oninput=()=>{manual=true;update()}
 const entry=()=>quickEntry(input.value,kind,page==='Calendar'?selectedDay:today())
 const update=()=>{
  submit.disabled=!input.value.trim()
  const item=entry()
  const timed=['task','event','habit'].includes(item.kind)
  form.querySelector('.clock-pair').hidden=!timed
  if(!manual){
   form.elements.time.value=item.details.time||''
   form.elements.end_time.value=endOf(item.details.time)
  }
  $('#quick-preview').textContent=input.value.trim()?[quickKinds[item.kind],item.day,timed?form.elements.time.value:item.details.time].filter(Boolean).join(' \u00b7 '):''
 }
 input.oninput=update
 $('#quick-close').onclick=()=>dialog.close()
 dialog.querySelectorAll('[data-kind]').forEach(button=>button.onclick=()=>{
  kind=button.dataset.kind
  dialog.querySelectorAll('[data-kind]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)))
  update()
  input.focus()
 })
 dialog.querySelectorAll('[data-example]').forEach(button=>button.onclick=()=>{
  input.value=examples[Number(button.dataset.example)]
  update()
  input.focus()
 })
 form.onsubmit=async event=>{
  event.preventDefault()
  if(submit.disabled)return
  submit.disabled=true
  const item=entry()
  try{
   if(!form.querySelector('.clock-pair').hidden)item.details=withRange(item.details,form.elements.time.value,form.elements.end_time.value)
   await api('/entries','POST',item);dialog.close();await load();render();toast('Added '+item.title)}
  catch(error){if(form.isConnected){$('#quick-error').textContent=error.message;update()}}
 }
 update()
 input.focus()
}
const shortcuts={
 Yoga:['Practice','workout','Yoga sessions','#7842c8',/yoga|asana/i],
 Garden:['Garden','task','Plant care','#137b57',/garden|plant|seedling/i],
 Student:['Studies','task','Study sessions','#3055c1',/study|exam|revision|course|learning/i],
 Traveller:['Travel','trip','Trips','#386ab5'],
 Athlete:['Training','sport','Activities','#bf496f']
}
function shortcutPage(){
 const [title,kind,label,,pattern]=shortcuts[page]
 const entries=by(kind).filter(r=>!pattern||r.details.plannerView===page||pattern.test([r.title,r.details.category].join(' '))).sort((a,b)=>a.day.localeCompare(b.day))
 const open=entries.filter(r=>r.status!=='completed'),done=entries.filter(r=>r.status==='completed')
 return heading(page,title,displayDate(),`<div class="tool-actions specialist-choice"><select aria-label="Switch planner" id="planner-switch">${Object.keys(shortcuts).map(k=>`<option ${page===k?'selected':''}>${k}</option>`).join('')}</select><button class="primary" data-add="${kind}">+ Add ${config[kind][0].toLowerCase()}</button></div>`)
  +sceneView.html+activeTools.html+(page==='Student'?focus.markup():'')+panel(label,open.map(row).join('')||empty('Nothing scheduled yet.'))+(done.length?panel('Completed',done.map(row).join('')):'')
}
function plannerCommand(mode){
 if(mode==='add')return quickAdd()
 const dialog=$('#editor')
 const current=sidebarPages()[2][0]
 const destinations=[
  ...Object.keys(shortcuts).filter(x=>x!==current),'Today','Calendar',current,'Plans','Health',
  'Tasks','Habits','Money','People','Library','Journal','Vision','Wrapped','Settings',
  'Gym','Sports','Wellness','Books','Ask Agent','Quick add'
 ]
 const routes={Plans:'Goals',Health:'Health & Fitness','Ask Agent':'AI Agent'}
 const aliases={Traveller:'travel trips',Student:'study studies',People:'family',Yoga:'practice',Money:'finance bills expenses',Athlete:'training'}
 dialog.innerHTML=`<section class="jump-menu">
  <div class="jump-query">${navIcon('Search')}
   <input aria-label="Search and commands" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="command-results" maxlength="160" autocomplete="off" placeholder='Search, or type "gym 6pm"'>
   <button aria-label="Close search" type="button">esc</button>
  </div><div id="command-results" role="listbox" aria-label="Search results"></div></section>`
 const query=dialog.querySelector('input'),list=$('#command-results')
 let matches=[],index=0,saving=false
 dialog.querySelector('button').onclick=()=>dialog.close()
 const outside=e=>{if(e.target===dialog)dialog.close()}
 dialog.addEventListener('click',outside)
 dialog.addEventListener('close',()=>dialog.removeEventListener('click',outside),{once:true})
 function highlight(i,scroll){
  index=(i+matches.length)%matches.length
  list.querySelector('[aria-selected=true]')?.setAttribute('aria-selected','false')
  const current=list.querySelector('#jump-'+index)
  current.setAttribute('aria-selected','true')
  query.setAttribute('aria-activedescendant',current.id)
  if(scroll)current.scrollIntoView({block:'nearest'})
 }
 function results(){
  const text=query.value.trim(),q=text.toLowerCase()
  matches=[]
  for(const name of destinations){
   const target=routes[name]||name
   if(![name,target,aliases[name]].some(s=>s?.toLowerCase().includes(q)))continue
   matches.push({group:'Go to',label:name,icon:target,open:()=>{
    dialog.close()
    if(name==='Quick add')quickAdd()
    else navigate(target)
   }})
  }
  if(text){
   const timed=text.match(/^(.+?)\s+(?:at\s+)?(1[0-2]|0?[1-9])(:[0-5]\d)?\s*(am|pm)$/i)
   const item=quickEntry(timed?timed[1]+' at '+timed[2]+(timed[3]||'')+timed[4]:text,'auto',today())
   if(timed)item.title=timed[1]
   matches.push({group:'Do',label:'Add "'+item.title+'"',icon:'Tasks',
    hint:[quickKinds[item.kind],item.day===today()?'Today':item.day,item.details.time].filter(Boolean).join(' \u00b7 '),
    open:async()=>{
     if(saving)return
     saving=true
     query.readOnly=true
     try{
      await api('/entries','POST',item)
      dialog.close()
      await load()
      render()
      toast('Added '+item.title)
     }catch(error){toast(error.message)}
     finally{saving=false;query.readOnly=false}
    }})
   const records=data.filter(r=>[r.title,r.details.notes,r.details.category].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,20)
   for(const r of records)matches.push({group:'Found',label:r.title,icon:'Calendar',
    hint:[config[r.kind]?.[0],r.day,r.details.time].filter(Boolean).join(' \u00b7 '),
    open:()=>{dialog.close();editor(r.kind,r)}})
  }
  list.innerHTML=matches.map((m,i)=>`${matches[i-1]?.group!==m.group?`<h3 role="presentation">${m.group}</h3>`:''}
   <div id="jump-${i}" role="option" aria-selected="false" data-result="${i}">
   <i aria-hidden="true">${navIcon(m.icon,'&#10022;')}</i><span>${esc(m.label)}${m.hint?`<small>${esc(m.hint)}</small>`:''}</span><b aria-hidden="true">&#8629;</b></div>`).join('')
  list.scrollTop=0
  // Prefer opening an existing item over creating a duplicate on Enter.
  const found=matches.findIndex(m=>m.group==='Found')
  highlight(matches[0].group==='Do'&&found>=0?found:0,false)
 }
 list.onpointermove=e=>{if(e.pointerType==='touch')return;const row=e.target.closest('[data-result]');if(row)highlight(+row.dataset.result,false)}
 list.onclick=e=>{const row=e.target.closest('[data-result]');if(row)matches[row.dataset.result].open()}
 query.oninput=results
 query.onkeydown=e=>{
  if(e.isComposing||saving)return
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();highlight(index+(e.key==='ArrowDown'?1:-1),true)}
  if(e.key==='Enter'){e.preventDefault();matches[index].open()}
 }
 results()
 dialog.showModal()
 query.focus()
}
document.addEventListener('keydown',event=>{
 if(!me||agentOpen||$('#editor').open||event.target.closest('input,textarea,select,[contenteditable]'))return;
 const key=event.key.toLowerCase();
 if((event.ctrlKey||event.metaKey)&&key==='k'||key==='/'&&!event.ctrlKey&&!event.metaKey){event.preventDefault();plannerCommand('search')}
 else if(key==='n'&&!event.ctrlKey&&!event.metaKey&&!event.altKey){event.preventDefault();plannerCommand('add')}
});
function weeklyReview(){
 const dialog=$('#editor'),start=new Date();start.setDate(start.getDate()-6);
 const recent=data.filter(r=>r.day>=localDate(start)&&r.day<=today()),complete=recent.filter(r=>r.status==='completed');
 const names=['Numbers','Habits','Highlights','Goals','Next week'];
 let step=0;const journal={highlights:'',next:''};const goals=by('goal');
 function draw(){
  const bodies=[
   `<div class="month-summary"><div><strong>${complete.filter(r=>r.kind==='task').length}</strong>Tasks done</div><div><strong>${complete.filter(r=>r.details.metric==='focus').reduce((n,r)=>n+(Number(r.details.amount)||0),0)}</strong>Focus minutes</div></div>`,
   `<p>${complete.filter(r=>r.kind==='habit').length} completed habit records in the last seven days.</p>`,
   `<label>What went well?<textarea id="review-input" rows="5" maxlength="1500">${esc(journal.highlights)}</textarea></label>`,
   goals.map((r,i)=>{
    const next=r.details.steps?.find?.(t=>!t.done)
    return `<div class="tool-line"><div><strong>${esc(r.title)}</strong><small>${Number(r.details.progress)||0}% ? ${esc(next?.name||'')}</small></div>
    ${next?`<button class="secondary" data-step="${i}">Done it</button><button class="secondary" data-later="${i}">Next week</button>`:''}</div>`
   }).join('')||empty('No goals recorded.'),
   `<label>What matters next week?<textarea id="review-input" rows="5" maxlength="1500">${esc(journal.next)}</textarea></label>`
  ];
  dialog.innerHTML=`<section class="planner-dialog review-dialog"><header><div><small>Weekly review &middot; ${step+1} of 5</small><h2>${names[step]}</h2></div><button class="secondary" id="review-close">Close</button></header><div class="review-tabs">${names.map((name,i)=>`<span ${i===step?'aria-current="step"':''}>${name}</span>`).join('')}</div><div class="review-body">${bodies[step]}</div><p id="review-error" role="alert"></p><footer><button class="secondary" id="review-back" ${step===0?'disabled':''}>Back</button><button class="primary" id="review-next">${step===4?'Save review':'Next'}</button></footer></section>`;
  const input=$('#review-input');if(input)input.oninput=()=>journal[step===2?'highlights':'next']=input.value;
  $('#review-close').onclick=()=>dialog.close();$('#review-back').onclick=()=>{if(step>0){step--;draw()}};
  dialog.querySelectorAll('[data-step],[data-later]').forEach(b=>b.onclick=async()=>{
   const g=goals[+(b.dataset.step??b.dataset.later)],steps=g.details.steps
   const next=steps.find(t=>!t.done)
   b.disabled=true
   try{
    if(b.hasAttribute('data-later')){
     const date=new Date();date.setDate(date.getDate()+7-(date.getDay()+6)%7)
     await api('/entries','POST',{kind:'task',title:next.name,day:localDate(date),details:{category:'Goal',link_goal:g.id}})
     b.textContent='Scheduled'
    }else{
     const updated=steps.map(t=>t===next?{...t,done:true,finished:today()}:t)
     const details={...g.details,steps:updated,progress:Math.round(updated.filter(t=>t.done).length*100/steps.length)}
     await api('/entries/'+g.id,'PUT',{...g,status:details.progress===100?'completed':g.status,details})
     g.details=details;draw()
    }
    await load()
   }catch(error){$('#review-error').textContent=error.message;b.disabled=false}
  })
  $('#review-next').onclick=async e=>{if(step<4){step++;draw();return}const button=e.currentTarget;button.disabled=true;
   try{await api('/entries','POST',{kind:'journal',title:'Weekly review',day:today(),status:'completed',details:{notes:'Highlights\n'+journal.highlights+'\n\nNext week\n'+journal.next}});await load();dialog.close();render();toast('Weekly review saved to Journal')}
   catch(error){$('#review-error').textContent=error.message;button.disabled=false}
  };
 }
 draw();dialog.showModal();
}
let weekMode=false;
function moveCalendar(direction){
 if(weekMode){
  const date=new Date(selectedDay+'T12:00:00');
  date.setDate(date.getDate()+7*direction);
  selectedDay=localDate(date);
  month=date;
 }else{
  month=new Date(month.getFullYear(),month.getMonth()+direction,1);
  selectedDay=localDate(month);
 }
 render();
}
function cal(){
 const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),offset=(first.getDay()+6)%7,max=new Date(y,m+1,0).getDate();
 const monday=new Date(selectedDay+'T12:00:00');monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
 const controls=`<div class="cal-controls"><details class="more-menu"><summary>More</summary><div><label>Bring in a calendar file<input id="import-cal" type="file" accept=".ics,text/calendar"></label><button data-print="week">Print this week</button></div></details><button class="secondary" id="week-toggle">${weekMode?'Month':'Week'}</button><button class="secondary" id="jump-today">Today</button><button class="primary" id="open-review">Weekly review</button><button class="secondary" data-add="event">+ Event</button></div>`;
 const days=Array.from({length:weekMode?7:Math.ceil((offset+max)/7)*7},(_,i)=>{let d=weekMode?new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+i):new Date(y,m,i-offset+1),key=localDate(d),items=data.filter(x=>onCalendar(x)&&x.day===key);return `<button class="day-cell ${d.getMonth()!==m?'other':''} ${key===selectedDay?'selected':''} ${key===today()?'today':''}" data-day="${key}"><b>${d.getDate()}</b>${items.slice(0,weekMode?items.length:2).map(e=>`<span class="cal-event" data-kind="${esc(e.kind)}" draggable="true" data-drag="${esc(e.id)}">${esc(e.details.time||"")} ${esc(e.title)}</span>`).join('')}${!weekMode&&items.length>2?'<small>+'+(items.length-2)+'</small>':''}</button>`}).join('');return heading('CALENDAR','Every date, one place.','Select a date or drag an activity to reschedule it.',controls)+panel(month.toLocaleDateString('en-IN',{month:'long',year:'numeric'}),`<div class="tray"><b>To schedule</b> &middot; Drag to a day or tap to edit<div>${by('task').filter(r=>r.status!=='completed'&&!r.details.time).slice(0,10).map(r=>`<button draggable="true" data-drag="${esc(r.id)}">&#8942; ${esc(r.title)}</button>`).join('')||'<button data-add="task">+ Add task</button>'}</div></div><div class="calendar-head">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<span>'+d+'</span>').join('')}</div><div class="calendar-grid">${days}</div>`,'<div class="cal-controls"><button class="secondary small" id="prev">‹</button><button class="secondary small" id="next">›</button></div>')+panel('Schedule · '+fmtDate(selectedDay),timeline(data.filter(x=>onCalendar(x)&&x.day===selectedDay))) + `<div class="split">${panel('Coming up',timeline(data.filter(x=>onCalendar(x)&&x.day>selectedDay&&x.status!=='completed').sort((a,b)=>a.day.localeCompare(b.day)).slice(0,8), true))}${panel('Month at a glance',`<div class="month-summary">${['event','task','workout','bill'].map(kind=>`<div><strong>${data.filter(x=>x.kind===kind&&x.day.slice(0,7)===localDate(first).slice(0,7)).length}</strong><span>${kind}</span></div>`).join('')}</div>` )}</div>`}
function onCalendar(entry){return ['task','event','workout','sport','bill','trip','person'].includes(entry.kind)}

function cardEntry(x){let d=x.details||{},n=d.progress??(d.target?Math.round(Number(d.amount||0)/Number(d.target)*100):null);return `<article class="module-card"><div class="module-top"><span class="module-symbol">${pages.find(p=>p[2]===x.kind)?.[1]||'✦'}</span><button class="plain" data-edit="${esc(x.id)}" title="Edit item">···</button></div><h3>${esc(x.title)}</h3>${(d.pdf_attachment||d.photo_attachment)?`<a href="/api/journal/${encodeURIComponent(x.id)}/pdf">Download ${d.photo_attachment?'photo':'PDF'}</a>`:""}<p class="muted">${esc(d.notes||d.category||fmtDate(x.day))}</p>${d.amount!==undefined?`<h2>${x.kind==='expense'||x.kind==='saving'?money(d.amount):esc(d.amount)+' '+esc(d.unit||'')}${d.target?'<small> / '+esc(d.target)+'</small>':''}</h2>`:''}${n!==null?`<div class="metric-line"><span>Progress</span><b>${Math.round(n)}%</b></div>${bar(n)}`:''}${d.duration?`<span class="tiny">${esc(d.duration)} minutes ${esc(d.time||'')}</span>`:''}${d.sets?`<span class="tiny">${esc(d.sets)} sets · ${esc(d.reps||'—')} reps · ${esc(d.weight||'—')} kg</span>`:''}${d.mood?`<span class="status completed">${esc(d.mood)}</span>`:''}<div class="module-foot"><span class="status ${x.status}">${(x.status||'pending').replace('_',' ')}</span><button class="secondary small" data-check="${esc(x.id)}">${x.status==='completed'?'Reopen':'✓ Complete'}</button></div></article>`}
function metricIcon(label){
 const paths={Water:'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z',Steps:'M4 11Q1 2 7 2Q11 2 9 11ZM5 14h4q0 5-4 0ZM15 16Q13 7 17 7Q23 7 20 16ZM15 19h4q-4 6-4 0Z',Reading:'M3 4L12 6L21 4V19L12 21L3 19ZM12 6V21','Bills due':'M3 5H20V20H3ZM20 10H14V15H20','Coming up':'M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7'}
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="${paths[label]}"/></svg>`
}
function landscape(){
 return `<svg class="valley" viewBox="0 0 860 360" preserveAspectRatio="none" aria-hidden="true">
 <g class="sunrise" transform="translate(455 151)">
 ${Array.from({length:14},(_,i)=>`<path fill="#fff1aa" transform="rotate(${i*360/14})" d="M-3 -41L0 -51L3 -41Z"/>`).join('')}
 <circle r="31" fill="#ffb82c" stroke="#ffedaa" stroke-width="9"/></g>
 <g class="balloon"><path fill="#f35164" d="M0 0C-36 -42 36 -42 0 0"/><path fill="#ffa2a7" d="M0 0C-11 -42 11 -42 0 0"/><path fill="#764536" d="M-3 2h6v5h-6z"/></g>
 <path d="M490 120q4 -4 8 0q4 -4 8 0m4 5q4 -4 8 0q4 -4 8 0" stroke="#335380" fill="none"/>
 <path fill="#ffcf5f"  d="M0 159Q165 146 261 163T460 159T860 148V360H0Z"/>
 <path fill="#82d88e" d="M0 199Q82 232 218 202T403 213T584 209T860 224V360H0Z"/>
 <path fill="#26b79c" d="M0 256Q197 236 325 253T617 246T860 254V360H0Z"/>
 <path fill="#248fd6" d="M0 283Q125 302 225 287T445 291T694 289T860 294V360H0Z"/>
 <path fill="#3c4ec9" d="M0 330Q250 319 407 330T860 324V360H0Z"/>
 ${[95,165,223,360,422,493,557,636,779,835].map((x,i)=>`<g class="tree" transform="translate(${x} ${[292,240,287,294,247][i%5]})"><path stroke="#795740" stroke-width="3" d="M0 4V-17"/>${i%2?`<path fill="${i%3?'#ef6477':'#0d9971'}" d="M-10 -6L0 -34L10 -6Z"/>`:`<ellipse fill="${['#ffae28','#8557ef','#fb89bc'][i%3]}" cy="-16" rx="10" ry="15"/>`}</g>`).join('')}
 <g transform="translate(814 195)"><path d="M-4 35L0 0L4 35Z" fill="white"/><g class="mill"><path fill="white" d="M0 0L-3 -24H4ZM0 0L24 -3V4ZM0 0L3 24H-4ZM0 0L-24 3V-4Z"/><circle r="2.5" fill="#364aca"/></g></g></svg>`
}
function mountain(items){
 const year=new Date().getFullYear()
 const sorted=[...items].sort((a,b)=>a.day.localeCompare(b.day))
 const list=sorted.map((r,i)=>`<button class="summit-row" data-edit="${esc(r.id)}"><b>${esc(r.title)}</b><span>${Number(r.details.progress)||0}%</span><progress max="100" value="${Number(r.details.progress)||0}"></progress></button>`).join('')
 const counts=Array.from({length:12},(_,m)=>items.filter(r=>r.day.startsWith(year+'-'+String(m+1).padStart(2,'0'))&&r.status==='completed').length)
 return `<section class="summit"><div><svg viewBox="0 0 600 360" preserveAspectRatio="none"><path fill="#aecadd" d="M0 228L80 187L136 233L207 151L433 360H0Z"/><path fill="#7188af" d="M0 333L530 42L600 104V360H0Z"/><path fill="white" d="M455 83L530 42L568 76L537 66L521 83L510 70Z"/><path fill="#77af76" d="M0 309Q90 286 226 311T600 315V360H0Z"/><path d="M0 340L530 55" stroke="#fff9" stroke-width="9"/><path d="M0 340L530 55" stroke="white" stroke-width="2" stroke-dasharray="6 7"/><path d="M530 44V9" stroke="#333"/><path d="M530 9l34 8-34 7" fill="#ffca49"/></svg>
 ${sorted.slice(0,5).map((r,i)=>`<button class="flag" data-edit="${esc(r.id)}" style="left:${15+i*16}%;bottom:${19+i*14}%">${Number(r.details.progress)||0}% &middot; ${esc(r.title)}</button>`).join('')}</div><div><h2>Goals ${year}</h2>${list||empty('Add a goal to place your first flag.')}</div></section>`+panel('Completed goals by due month',chart(counts,'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')))
}
function illustratedCollection(kind,items){
 if(kind==='wellness'||kind==='workout')return health({by,today,localDate,panel,esc},kind==='workout')
 if(kind==='goal')return mountain(items)
 if(kind==='book'||kind==='journal'){
  const label=kind==='book'?'Reading shelf':'Journal volumes';
  const tones=['#434fc7','#168575','#a44c77','#a67324','#575082'];
  return (kind==='journal'?moodPixels(items):'')+panel(label,items.length?`<div class="illustrated-shelf">${items.slice().reverse().map((r,i)=>`<button data-edit="${esc(r.id)}" class="book-cover" style="--cover:${tones[i%tones.length]}"><small>${kind==='journal'?esc(fmtDate(r.day)):'Reading collection'}</small><strong>${esc(r.title)}</strong><span>${kind==='journal'?esc(r.details.mood||'Reflection'):esc((Number(r.details.progress)||0)+'% read')}</span></button>`).join('')}</div>`:empty(kind==='book'?'Add a book to start your shelf.':'Write an entry to start your collection.'));
 }
 return '';
}
function modulePage(kind){let list=by(kind),label=config[kind][1],descs={habit:'Build routines that last.',workout:'Track sessions and keep moving.',sport:'Make time for play.',wellness:'Track your own wellness metrics.',goal:'Small milestones, meaningful growth.',book:'Keep learning, a page at a time.',journal:'A space to slow down and reflect.',person:'Stay connected to the people who matter.',vision:'Keep your aspirations in sight.'};return heading(kind==='goal'?'PLANS':kind==='wellness'?'HEALTH':'LIFE MODULE',kind==='goal'?'Your year, step by step':kind==='wellness'?'Look after you, today':label,descs[kind]||'Keep track of what matters.',`<button class="primary" data-add="${kind}">＋ Add ${config[kind][0].toLowerCase()}</button>`)+ illustratedCollection(kind,list)+ (kind==='habit'?panel('Today',`<div class="habit-tiles">${todaysHabits().map(habitTile).join('')||empty()}</div>`):'')+ (kind==='book'?`<div class="tool-actions" id="shelf-filters">${[['All',''],['Read','completed'],['Reading','in_progress'],['Want','pending']].map(([label,status])=>`<button class="secondary" data-shelf="${status}">${label} ${list.filter(r=>!status||r.status===status).length}</button>`).join('')}</div>`:'')+ `<div class="module-grid">${list.map(cardEntry).join('')||empty()}</div>`}
function finance(){let expenses=by('expense'),savings=by('saving');return heading('FINANCE','Money','See your spending and savings in one place.','<button class="primary" data-add="expense">＋ Expense</button>')+`<div class="summary-panel"><div><span>Total recorded expenses</span><h2>${money(expenses.reduce((s,x)=>s+Number(x.details.amount||0),0))}</h2></div><div><span>Total saved</span><h2>${money(savings.reduce((s,x)=>s+Number(x.details.amount||0),0))}</h2></div></div>`+panel('Expenses',`<div class="module-grid">${expenses.map(cardEntry).join('')||empty()}</div>`)+panel('Savings goals',`<div class="module-grid">${savings.map(cardEntry).join('')||empty()}</div>`,'<button class="link" data-add="saving">＋ Savings goal</button>')}
function monthlyReport(){
 const months=[...new Set([today().slice(0,7),...data.map(entry=>entry.day.slice(0,7))])].sort().reverse()
 return months.map(month=>{
  const tracked=data.filter(entry=>entry.day.startsWith(month)&&['task','habit','workout','sport','goal','event'].includes(entry.kind))
  const done=countDone(tracked), rate=tracked.length?Math.round(100*done/tracked.length):null
  const badge=rate===null?'No activity':rate>=85?'Gold':rate>=65?'Silver':'Bronze'
  return {month,badge,completed:done,planned:tracked.length,completionPercent:rate}
 })
}
function exportReport(){
 const rows=monthlyReport()
 const csv=['Month,Badge,Completed,Planned,Completion percent',...rows.map(r=>[r.month,r.badge,r.completed,r.planned,r.completionPercent??''].join(','))].join('\r\n')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
 link.download='life-wrapped-monthly-report.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
let reminderTimer, reminderIndex=0
let alertAudio
function alertSetting(name,fallback='off'){
 return localStorage.getItem('lw-alert-'+name+':'+me.email)??fallback
}
function notifyPlan(message){
 if(alertSetting('sound')==='on'&&alertAudio?.state==='running'){
  const osc=alertAudio.createOscillator(),gain=alertAudio.createGain()
  osc.frequency.value=640
  osc.connect(gain);gain.connect(alertAudio.destination)
  gain.gain.setValueAtTime(.09,alertAudio.currentTime)
  gain.gain.exponentialRampToValueAtTime(.001,alertAudio.currentTime+.4)
  osc.start();osc.stop(alertAudio.currentTime+.45)
 }
 if(document.hidden&&alertSetting('outside')==='on'&&window.Notification?.permission==='granted'){
  try{new Notification('Life Wrapped',{body:message})}catch{}
 }
}
document.addEventListener('pointerdown',()=>{
 if(me&&window.AudioContext&&alertSetting('sound')==='on'){
  alertAudio??=new AudioContext()
  if(alertAudio.state==='suspended')void alertAudio.resume()
 }
})
setInterval(()=>{
 if(!me||localStorage.getItem('planner-reminders')==='off')return
 const before=Number(alertSetting('before','5'))
 if(!before)return
 const now=new Date(),clock=now.getHours()*60+now.getMinutes()
 const plans=data.filter(t=>t.day===today()&&t.status!=='completed'&&dayMinute(t.details.time)>clock&&dayMinute(t.details.time)<=clock+before)
 const key='lw-alerted:'+me.email
 const history=JSON.parse(localStorage.getItem(key)||'{}')
 const sent=history.day===today()?history.sent:[]
 const due=plans.filter(t=>!sent.includes(t.id+t.details.time))
 if(!due.length)return
 const message=due.map(t=>t.title+' at '+t.details.time).join(', ')
 localStorage.setItem(key,JSON.stringify({day:today(),sent:sent.concat(due.map(t=>t.id+t.details.time))}))
 toast(message);notifyPlan(message)
},15000)
function reminderPanel(preview=false){
 clearTimeout(reminderTimer)
 if(!me || (!preview && localStorage.getItem('planner-reminders')==='off'))return
 const target=$('#app')
 const next=()=>{
  if(!me || document.hidden || $('#editor')?.open){
   reminderTimer=setTimeout(next,30000)
   return
  }
  const hour=new Date().getHours()
  const count=by('wellness',today()).filter(entry=>entry.details.metric==='jap')
   .reduce((sum,entry)=>sum+Number(entry.details.amount||0),0)
  const reminders=[
   ['&#10022;',phNames[phase()]+' motivation',phaseMotivation[phase()]],
   ['&#9672;','Time for water','Take a sip of water and stretch your shoulders.'],
   ['&#9684;','Meal check-in',hour<11?'Have you had breakfast?':hour<16?'Have you had lunch?':'Have you had dinner?'],
   ['&#10043;','Jap check-in',count?'Jap count today: '+count:'How many repetitions have you done today?']
  ]
  const key='reminder-history:'+me.email
  let recent=[]
  try{
   const saved=JSON.parse(sessionStorage.getItem(key))
   if(Array.isArray(saved))recent=saved
  }catch{}
  const [icon,title,message]=chooseReminder(reminderChoices(reminders,data,today(),new Date()),recent)
  try{sessionStorage.setItem(key,JSON.stringify(recent))}catch{}
  reminderIndex++
  const card=document.createElement('aside')
  card.id='daily-reminder'
  card.innerHTML=`<span class="reminder-icon" aria-hidden="true">${icon}</span><div role="status"><strong>${esc(title)}</strong><p>${esc(message)}</p>${title==='Jap check-in'?'<button type="button" class="link">Log count</button>':''}</div><button type="button" class="reminder-dismiss" aria-label="Dismiss reminder">&#215;</button>`
  target.append(card)
  const hide=()=>{card.remove();clearTimeout(reminderTimer);if(localStorage.getItem('planner-reminders')!=='off')reminderTimer=setTimeout(next,240000)}
  card.querySelector('.reminder-dismiss').onclick=hide
  const log=card.querySelector('.link')
  if(log)log.onclick=async()=>{
   const value=prompt('How many jap repetitions would you like to add?')
   if(value===null)return
   const amount=Number(value)
   if(!Number.isInteger(amount)||amount<1||amount>100000){toast('Enter a whole number from 1 to 100,000.');return}
   log.disabled=true
   try{
    await api('/entries','POST',{kind:'wellness',title:'Jap count',day:today(),status:'completed',details:{metric:'jap',amount,unit:'repetitions'}})
    await load()
    render()
    toast('Jap count saved')
   }catch(error){toast(error.message)}finally{log.disabled=false}
  }
  const expire=()=>{if(card.matches(':hover, :focus-within'))reminderTimer=setTimeout(expire,2000);else hide()}
  reminderTimer=setTimeout(expire,9000)
 }
 if(preview)next();else reminderTimer=setTimeout(next,reminderIndex?45000:6000)
}
function wrapped(){let days=Array.from({length:7},(_,i)=>{let d=new Date();d.setDate(d.getDate()-6+i);return localDate(d)});let week=data.filter(x=>days.includes(x.day)),tasks=week.filter(x=>x.kind==='task'),h=week.filter(x=>x.kind==='habit'),w=week.filter(x=>x.kind==='workout'),vals=days.map(d=>countDone(by('task',d))),max=Math.max(1,...vals);return heading('YOUR STORY','Life Wrapped','Seven days of small wins and meaningful progress.')+`<section class="wrapped-hero"><div class="eyebrow">LAST 7 DAYS</div><h1>${countDone(tasks)}<br><span>tasks completed.</span></h1><p>Every action is a step forward.</p></section><div class="summary-panel"><div><span>Task completion</span><h2>${progress(tasks)}%</h2></div><div><span>Habits done</span><h2>${countDone(h)}</h2></div><div><span>Workouts done</span><h2>${countDone(w)}</h2></div></div>`+panel('Monthly badges',`<p class="muted">Based on completed tasks, habits, workouts, sports, goals and events. Gold starts at 85% and Silver at 65%.</p><div class="monthly-badges">${monthlyReport().map(r=>`<article data-medal="${r.badge}"><strong>${r.badge}</strong><span>${r.month}</span><small>${r.completed} / ${r.planned} complete</small></article>`).join('')}</div>`,'<button class="primary" data-report>Export report (CSV)</button>')+panel('Completed tasks by day',`<div class="chart">${days.map((d,i)=>`<div><b>${vals[i]}</b><div class="chart-track"><i style="height:${vals[i]/max*100}%"></i></div><span>${fmtDate(d)}</span></div>`).join('')}</div>`)+panel('Weekly reflection','<p class="muted">Review what worked, what was hard, and what to prioritize next week.</p><button class="primary" data-nav="AI Agent">Ask the reflection agent</button>')}
function mountAgent(){
 const dialog=document.createElement('dialog')
 dialog.id='agent-popup'
 dialog.classList.toggle('expanded',agentExpanded)
 dialog.setAttribute('aria-label','Life agent')
 dialog.innerHTML=`<div class="agent-window-controls"><div class="agent-window-title"><span aria-hidden="true">&#10022;</span><h2>Life agent</h2></div><button type="button" class="secondary" data-reset="agent">Reset</button><button type="button" class="secondary" id="agent-expand">${agentExpanded?'Restore size':'Full screen'}</button><button type="button" class="secondary" id="agent-close" aria-label="Close agent" autofocus>&#215;</button></div>`+agentPage()
 $('#app').append(dialog)
 dialog.showModal()
 const attachment=$('#doc-plan input[type=file]')
 $('#agent-attach').onclick=()=>attachment.click()
 attachment.onchange=()=>{if(attachment.files.length)attachment.form.requestSubmit()}
 const provider=$('#agent-form select')
 provider.value=localStorage.getItem('agent-provider')||(me.providers?.groq?'groq':me.providers?.openrouter?'openrouter':'groq')
 provider.onchange=()=>localStorage.setItem('agent-provider',provider.value)
 const conversation=dialog.querySelector('.agent-conversation')
 conversation.scrollTop=conversation.scrollHeight
 dialog.onclose=()=>{
  agentOpen=false
  activeRecognition?.abort()
  activeRecognition=null
  dialog.remove()
  document.querySelector('.ask-life')?.focus()
 }
 $('#agent-close').onclick=()=>dialog.close()
 $('#agent-expand').onclick=()=>{
  agentExpanded=!agentExpanded
  dialog.classList.toggle('expanded',agentExpanded)
  $('#agent-expand').textContent=agentExpanded?'Restore size':'Full screen'
 }
 const mic=$('#agent-mic'), micIcon=mic.innerHTML, status=$('#agent-voice-status'), form=$('#agent-form')
 const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition
 mic.disabled=busy||!SpeechRecognition
 if(!SpeechRecognition){
  status.textContent='Voice input is unavailable in this browser. You can still type a message.'
  return
 }
 mic.onclick=()=>{
  if(activeRecognition){activeRecognition.stop();return}
  const recognition=new SpeechRecognition()
  activeRecognition=recognition
  recognition.lang=navigator.language||'en-US'
  recognition.interimResults=true
  let transcript='',failed=false
  recognition.onstart=()=>{mic.textContent='?';mic.title='Finish and send';status.textContent='Listening?'}
  recognition.onresult=event=>{
   transcript=Array.from(event.results).filter(result=>result.isFinal).map(result=>result[0].transcript).join(' ').trim()
   form.elements.message.value=Array.from(event.results).map(result=>result[0].transcript).join(' ').slice(0,2000)
  }
  recognition.onerror=event=>{
   failed=true
   status.textContent=event.error==='not-allowed'?'Allow microphone access to use voice input.':'Could not transcribe speech. Try again or type your request.'
  }
  recognition.onend=()=>{
   if(activeRecognition===recognition)activeRecognition=null
   if(!dialog.open||!dialog.isConnected)return
   mic.innerHTML=micIcon;mic.title='Start voice input'
   if(failed)return
   if(!transcript){status.textContent='No speech was transcribed. Try again.';return}
   form.elements.message.value=transcript.slice(0,2000)
   form.requestSubmit()
  }
  try{recognition.start()}catch{activeRecognition=null;status.textContent='Could not start the microphone.'}
 }
}
const importPeriods={three:'Three days',half:'Half-week (4 days)',week:'Weekly (7 days)',biweekly:'Biweekly (14 days)',monthly:'One month',all:'Entire plan'}
function visibleActions(){
 if(!proposal?.import_windows)return proposal?.actions||[]
 const windows=proposal.import_windows,end=windows[proposal.period||'week']
 return proposal.actions.filter(item=>!end||(item.day>=windows.start&&item.day<=end))
}
function sessionSummary(details={}){
 const parts=[]
 if(details.session)parts.push(/^session/i.test(details.session)?details.session:'Session '+details.session)
 if(details.sessions)parts.push(details.sessions+' sessions planned')
 if(details.time)parts.push(details.time+(details.end_time?' to '+details.end_time:''))
 if(details.duration)parts.push(details.duration+' min')
 if(details.deadline)parts.push('Due '+details.deadline)
 return parts.join(' ? ')
}
function periodPicker(){
 const windows=proposal?.import_windows
 if(!windows)return ''
 const period=proposal.period||'week'
 return `<label>Planning period<select id="import-period">${Object.entries(importPeriods).map(([key,label])=>`<option value="${key}" ${period===key?'selected':''}>${label}</option>`).join('')}</select></label><p>${esc(windows.start)} through ${esc(windows[period]||proposal.actions.reduce((last,item)=>item.day>last?item.day:last,windows.start))} &middot; ${visibleActions().length} entries</p>`
}
function agentPage(){
 return `<div class="agent-conversation">`+`<div id="messages" aria-live="polite">${chat.length?chat.map(x=>`<div class="bubble ${x.role}"><small>${x.role==='user'?'YOU':esc(x.provider||'AGENT').toUpperCase()}</small><p>${esc(x.text)}</p></div>`).join(''):'<div class="agent-intro"><span class="big-icon">✧</span><h2>What should we plan?</h2><p class="muted">Try “add task Practice system design” or “help plan tomorrow”.</p></div>'}</div>${proposal?`<div class="proposal"><b>Review proposed changes</b>${periodPicker()}${visibleActions().map((e,i)=>`<small>${esc(e.details?.source_section||"")} &middot; ${esc(e.kind)} ${esc(sessionSummary(e.details))}</small><label>Title<input id="proposal-title-${i}" value="${esc(e.title)}" maxlength="160"></label><label>Date<input type="date" id="proposal-day-${i}" value="${esc(e.day)}"></label>${rangeFields(e.details,String(i))}`).join('')}<button class="primary" id="approve" ${visibleActions().length?"":"disabled"}>Approve & save</button> <button class="secondary" id="dismiss">Dismiss</button></div>`:''}`+`</div>
 <form id="doc-plan" hidden aria-hidden="true"><input name="file" type="file" accept=".xlsx,.csv,.pdf,.txt,.md,.png,.jpg,.jpeg,.webp"><input name="start" type="hidden" value="${today()}"></form>
 <form id="agent-form" class="compact-agent">
  <input name="message" aria-label="Message" placeholder="Ask your agent?" required maxlength="2000">
  <div class="agent-toolbar">
   <button type="button" class="secondary" id="agent-attach" aria-label="Attach document or photo" title="Attach document or photo" ${proposal||busy?'disabled':''}>+</button>
   <select name="provider" aria-label="Model provider"><option value="groq">Groq</option><option value="openrouter">OpenRouter</option></select>
   <button type="button" class="secondary" id="agent-mic" aria-label="Start voice input" title="Start voice input"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11v1a6.5 6.5 0 0 0 13 0v-1M12 19v3m-3 0h6"/></svg></button>
   <button type="submit" class="primary" aria-label="Send" title="Send" ${busy?'disabled':''}>${busy?'?':'&#8593;'}</button>
  </div>
  <span id="agent-voice-status" role="status"></span>
 </form>`
}

let railTab='assistant', railCollapsed=false
const railPrompts=[
 ['&#10022;','Plan my day','Find time for your priorities','Plan my today'],
 ['&#9201;','I&rsquo;m running late','Get help adjusting your priorities','I am running 30 minutes late. How should I prioritize?'],
 ['&#9636;','Review my workload','Make space for what matters','How can I review and reduce my workload?'],
 ['&#9734;','What should I do first?','Pick a place to begin','How should I choose my first task?']
]
function rightRail(notes){
 const first=me.name.trim().split(/\s+/)[0]
 return `<aside class="planner-rail ${railCollapsed?'rail-closed':''}"><div class="rail-top"><div role="group" aria-label="Sidebar views"><button data-rail="assistant" aria-pressed="${railTab==='assistant'}">Assistant</button><button data-rail="notes" aria-pressed="${railTab==='notes'}">Notes</button></div>${railCollapsed?'':'<button class="ask-life" data-nav="AI Agent">Ask Agent</button>'}<button class="plain" id="rail-collapse" aria-expanded="${!railCollapsed}" aria-label="${railCollapsed?'Expand sidebar':'Collapse sidebar'}">${railCollapsed?'+':'&#8722;'}</button></div>
 ${railCollapsed?'':railTab==='notes'?`<div class="rail-notes">${notes}</div>`:`<div class="rail-scroll"><div class="rail-greeting"><span aria-hidden="true"></span><h2>${['Morning','Afternoon','Evening','Evening'][phase()]}, ${esc(first)}.</h2><p>What would help you get started?</p></div><div class="rail-prompts">${railPrompts.map(([icon,label,hint],index)=>`<button data-rail-prompt="${index}" title="${label}"><i aria-hidden="true">${icon}</i><span><strong>${label}</strong><small>${hint}</small></span></button>`).join('')}</div><div id="today-chat-log" aria-live="polite">${helperChat.slice(-4).map(message=>`<p><strong>${message.role==='user'?'You':'Assistant'}</strong> ${esc(message.text)}</p>`).join('')}</div></div>
 <form id="today-chat"><button type="button" class="plain" data-reset="chat" title="Clear assistant history">Reset</button><button class="plain" type="button" id="rail-mic" aria-label="Dictate message"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6"/></svg></button><input name="message" required maxlength="2000" aria-label="Message" placeholder="Ask for advice..."><button class="primary" type="submit" aria-label="Send">&#8593;</button></form>`}</aside>`
}
function bindRightRail(){
 document.querySelectorAll('[data-rail]').forEach(button=>button.onclick=()=>{railTab=button.dataset.rail;railCollapsed=false;render()})
 const collapse=$('#rail-collapse')
 if(collapse)collapse.onclick=()=>{railCollapsed=!railCollapsed;render()}
 const composer=$('#today-chat');
 if(composer)composer.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const message=String(new FormData(composer).get('message')).trim();if(!message)return;
  const submit=composer.querySelector('[type=submit]');submit.disabled=true;busy=true;
  try{await api('/chat','POST',{message});helperChat=await api('/chat/history')}
  catch(error){toast(error.message)}
  finally{busy=false;render()}
 };
 if(!composer)return
 const input=composer.elements.message
 if(helperChat.length){const log=$('#today-chat-log');log.scrollTop=log.scrollHeight}
 document.querySelectorAll('[data-rail-prompt]').forEach(button=>button.onclick=()=>{
  const index=Number(button.dataset.railPrompt)
  if(index===0){dayPlan.start();return}
  if(index===1&&page==='Today'){$('#shift-day').click();return}
  input.value=railPrompts[index][3]
  input.focus()
 })
 bindDictation($('#rail-mic'),input)
}
function bindDictation(mic,input){
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
 mic.disabled=!Recognition
 mic.title=Recognition?'Dictate':'Dictation unavailable in this browser'
 mic.onclick=()=>{
  const voice=new Recognition()
  voice.lang=navigator.language||'en-US'
  mic.disabled=true
  mic.setAttribute('aria-busy','true')
  const initial=input.value
  voice.onresult=event=>{
   if(!input.isConnected||input.value!==initial)return
   input.value=(initial+' '+event.results[0][0].transcript).trim().slice(0,input.maxLength)
   input.dispatchEvent(new Event('input'))
   input.focus()
  }
  voice.onerror=()=>toast('Voice input failed. Check microphone permission.')
  voice.onend=()=>{mic.disabled=false;mic.removeAttribute('aria-busy')}
  try{voice.start()}catch{mic.removeAttribute("aria-busy");mic.disabled=false;toast('Could not start voice input')}
 }
}
function insights(){
 const week=focus.week(), weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
 const add=(kind,label)=>`<button class="link" data-add="${kind}">+ ${label}</button>`
 const list=items=>items.map(row).join('')||empty('Nothing scheduled yet.')
 if(page==='Library'&&collectionTab==='Journal'){
  const sessions=focus.sessions()
  const garden=week.map((day,i)=>{
   const n=sessions.filter(r=>r.day===day).length
   return `<div title="${n} sessions"><span style="height:${Math.min(140,n*24)}px">${n?'&#10047;':''}</span><b>${weekdays[i]}</b></div>`
  }).join('')
  return panel('Three good things',`<form id="gratitude">${[1,2,3].map(n=>`<input name="memory" aria-label="Good thing ${n}" placeholder="${n}. Something good today" required maxlength="200">`).join('')}<button class="primary">Save to journal</button></form>`)+panel('Mood',moodHistory(30))+panel('Focus garden',`<p>Each completed session grows a flower for that day.</p><div class="focus-garden">${garden}</div>`)
 }
 if(page==='Library'){
  const books=by('book'),reading=books.filter(b=>b.status==='in_progress'||b.status==='pending'&&Number(b.details.progress)>0)
  return panel('Reading now',list(reading))+panel('Next up',list(books.filter(b=>b.status==='pending'&&!reading.includes(b))))+panel('Reading this year',`<p>${books.filter(b=>b.status==='completed'&&b.day.startsWith(today().slice(0,4))).length} finished books dated this year</p>`)
 }
 if(page==='Money'){
  const costs=by('expense'),sum=rs=>rs.reduce((n,r)=>n+(Number(r.details.amount)||0),0)
  const months=Array.from({length:6},(_,i)=>{const now=new Date();return new Date(now.getFullYear(),now.getMonth()-5+i,1)})
  const bills=[...by('bill'),...by('subscription')].sort((a,b)=>a.day.localeCompare(b.day))
  const totals=new Map()
  for(const r of costs.filter(r=>r.day.startsWith(today().slice(0,7)))){
   const category=r.details.category||'Other'
   totals.set(category,(totals.get(category)||0)+sum([r]))
  }
  return panel('Where this month went',`<p>Today &middot; ${money(sum(by('expense',today())))}</p>${[...totals].map(([k,v])=>`<div class="focus-line"><span>${esc(k)}</span><b>${money(v)}</b><progress max="${Math.max(1,...totals.values())}" value="${v}"></progress></div>`).join('')}`)
   +panel('Bills & subscriptions',list(bills),add('bill','Bill')+add('subscription','Subscription'))
   +panel('Six months of spending',chart(months.map(d=>sum(costs.filter(r=>r.day.startsWith(localDate(d).slice(0,7))))),months.map(d=>d.toLocaleDateString('en',{month:'short'}))))
 }
 if(page==='Health & Fitness'){
  const readings=by('wellness')
  const meals=readings.filter(r=>week.includes(r.day)&&r.details.metric==='meal')
  const sleep=week.map(day=>readings.filter(r=>r.day===day&&r.details.metric==='sleep').reduce((n,r)=>n+Number(r.details.amount||0),0))
  return panel('Sleep',chart(sleep,weekdays)+`<form class="health-log" data-log="sleep"><input type="number" min=".1" step=".1" max="24" name="value" required placeholder="Hours slept" aria-label="Hours slept"><button class="primary">Log sleep</button></form>`)
   +panel("Today's plate",`<form class="health-log" data-log="meal"><input name="value" required maxlength="140" placeholder="What did you eat?" aria-label="Meal"><button class="primary">Log meal</button></form>${list(meals.filter(r=>r.day===today()))}`)
   +panel("This week's meals",chart(week.map(day=>meals.filter(r=>r.day===day).length),weekdays))
 }
 if(page==='People'){
  const people=by('person')
  return panel('Birthdays',list(people.filter(p=>p.details.birthday).sort((a,b)=>String(a.details.birthday).slice(5).localeCompare(String(b.details.birthday).slice(5))).map(p=>({...p,title:p.title+' ? '+p.details.birthday}))))
   +panel('Household chores',list(by('task').filter(t=>/home|family|chore/i.test(t.details.category||''))),add('task','Task'))
 }
 if(page==='Athlete'||page==='Yoga'){
  const kind=page==='Yoga'?'workout':'sport'
  return panel('This week',chart(week.map(d=>by(kind,d).filter(r=>r.status==='completed'&&(page==='Athlete'||r.details.plannerView==='Yoga'||/yoga/i.test(r.title))).reduce((n,r)=>n+Number(r.details.duration||0),0)),weekdays)+'<small>Minutes completed</small>')
 }
 if(page==='Calendar')return panel('Needs a date',list(by('task').filter(t=>t.status!=='completed'&&t.day<today())))
 return ''
}
function bindInsights(){
 const save=async(form,entry)=>{
  const b=form.querySelector('button')
  b.disabled=true
  try{await api('/entries','POST',{...entry,day:today(),status:'completed'});await load();render();toast('Saved')}
  catch(e){toast(e.message);b.disabled=false}
 }
 const gratitude=$('#gratitude')
 if(gratitude)gratitude.onsubmit=e=>{
  e.preventDefault()
  save(gratitude,{kind:'journal',title:'Three good things',details:{notes:new FormData(gratitude).getAll('memory').join('\n')}})
 }
 document.querySelectorAll('.health-log').forEach(form=>form.onsubmit=e=>{
  e.preventDefault()
  const metric=form.dataset.log,value=form.elements.value.value.trim()
  if(!value)return
  save(form,{kind:'wellness',title:metric==='sleep'?'Sleep':value,details:metric==='sleep'?{metric,amount:Number(value),unit:'hours'}:{metric}})
 })
 document.querySelectorAll('[data-pages]').forEach(button=>button.onclick=async()=>{
  const book=data.find(r=>r.id===button.dataset.pages)
  const total=Number(book.details.totalPages)
  if(!total){editor('book',book);toast('Set the total pages first.');return}
  const pages=Math.min(total,Number(book.details.pages||0)+10)
  button.disabled=true
  try{
   await api('/entries/'+book.id,'PUT',{...book,status:pages===total?'completed':'in_progress',details:{...book.details,pages,progress:Math.round(100*pages/total)}})
   await load();render();toast('Reading progress saved')
  }catch(e){toast(e.message);button.disabled=false}
 })
}
let activeTools
function workspaceContent(){
 activeTools=toolsFor({page,by,panel,esc,today,localDate,api,load,render,toast,editor,money,week:focus.week(),chart,tab:collectionTab,nav:navigate,review:weeklyReview})
 sceneView.prepare({page,by,esc,today,localDate,api,load,render,toast,editor,nav:navigate,week:focus.week(),showWeek:()=>{weekMode=true;selectedDay=today();month=new Date();navigate("Calendar")},review:weeklyReview,heading,panel,row})
 const content=pageContent()+insights();
 if(page==='Today')return content;
 const now=new Date();
 const upcoming=data.filter(r=>onCalendar(r)&&r.status!=='completed'&&r.day>=today()).sort((a,b)=>(a.day+(a.details.time||'99')).localeCompare(b.day+(b.details.time||'99'))).filter(r=>r.day!==today()||!r.details.time||dayMinute(r.details.time)+Number(r.details.duration||30)>now.getHours()*60+now.getMinutes()).slice(0,4);
 const notes=by('note').filter(r=>!r.details.group).slice(-5).reverse().map(r=>`<button class="rail-note" data-edit="${esc(r.id)}">${esc(r.details.notes||r.title)}</button>`).join('');
 return `<div class="studio-layout"><div class="studio-body">${content}<div id="extra-tools">${shortcuts[page]||page==='Goals'?'':activeTools.html}</div></div>${rightRail(panel('Coming up next',timeline(upcoming,true))+panel('Day notes',notes+`<form id="rail-form"><input name="note" required maxlength="160" placeholder="Jot a note" aria-label="Day note"><button class="primary">Save</button></form>`))}</div>`;
}
function bindWorkspace(){
 if(['Calendar','Today','Settings'].includes(page))calendarTools({data,today,localDate,esc,api,load,render,toast,user:me,week:focus.week(),selectedDay:page==='Calendar'?selectedDay:today()})
 activeTools.bind()
 sceneView.bind()
 document.querySelectorAll('[data-shelf]').forEach(button=>button.onclick=()=>{
  const books=by('book')
  document.querySelectorAll('.module-grid .module-card').forEach((el,i)=>el.hidden=!!button.dataset.shelf&&books[i].status!==button.dataset.shelf)
  document.querySelectorAll('[data-shelf]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)))
 })
 const image=$('#profile-image')
 if(image){
  const paint=src=>{
   if(!image.isConnected||!src)return
   const avatar=$('.settings-person>span')
   if(avatar){const img=document.createElement('img');img.alt='Profile';img.src=src;avatar.replaceChildren(img)}
  }
  api('/account/image').then(v=>paint(v.image)).catch(()=>{})
  image.onchange=()=>{
   const file=image.files[0]
   if(!file)return
   if(file.size>512000)return toast('Choose an image under 500 KB.')
   const reader=new FileReader()
   reader.onload=async()=>{try{await api('/account/image','PUT',{image:reader.result});paint(reader.result);toast('Photo saved')}catch(e){toast(e.message)}}
   reader.readAsDataURL(file)
  }
 }
 const switcher=$('#planner-switch')
 if(switcher)switcher.onchange=()=>navigate(switcher.value)
 dayPlan.bind()
 if($('#currency-choice'))$('#currency-choice').onchange=e=>{localStorage.setItem('lw-currency:'+me.email,e.target.value);render()}
 bindInsights()
 if(page==='Student')focus.draw()
 bindRightRail()
 refreshScheduleDial()
 bindSettings()
 reminderPanel()
 document.querySelectorAll('[data-report]').forEach(button=>button.onclick=exportReport)
 const reset=$('#reset-planner')
 if(reset)reset.onclick=()=>confirmDeletion(null)


 const upload=$('#doc-plan')
 if(upload)upload.onsubmit=async event=>{
  event.preventDefault()
  const file=upload.elements.file.files[0]
  if(!file)return
  uploading=true
  $('#agent-attach').disabled=true
  $('#agent-voice-status').textContent='Importing '+file.name
  try{
   const params=new URLSearchParams({filename:file.name,start:upload.elements.start.value})
   const response=await fetch('/api/agent/document?'+params,{method:'POST',body:file})
   const result=await response.json()
   if(!response.ok)throw Error(result.detail||'Import failed')
   if(result.saved){await load();chat.push({role:"agent",provider:"Journal",text:result.reply});render();toast(result.reply);return}
   proposal=result
   chat.push({role:'agent',provider:result.provider,text:result.reply})
   render()
  }catch(error){toast(error.message)}finally{
   uploading=false
   upload.reset()
   const attach=$('#agent-attach')
   if(attach)attach.disabled=Boolean(proposal)||busy
   const status=$('#agent-voice-status')
   if(status?.textContent.startsWith('Importing '))status.textContent=''
  }
 }

 bindHealth({data,api,load,render,today,toast})
 bindWellbeing({data,api,load,render,today,toast})
 syncTheme()
 if($('#week-toggle'))$('#week-toggle').onclick=()=>{weekMode=!weekMode;render()};
 if($('#jump-today'))$('#jump-today').onclick=()=>{month=new Date();selectedDay=today();render()};
 if($('#rail-form'))$('#rail-form').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget;const title=form.elements.note.value.trim();if(!title)return;
  form.querySelector('button').disabled=true;
  try{await api('/entries','POST',{kind:'note',title,day:today(),details:{notes:title}});await load();render()}
  catch(error){toast(error.message);form.querySelector('button').disabled=false}
 };
}
function fitnessPage(){
 const links=[['Footsteps','steps'],['Water','water'],['Gym','gym'],['Sports','sports'],['Wellness','wellness-history'],["Today's plate",'plate']]
 const shortcuts=links.map(([label,id])=>`<a class="secondary" href="#fitness-${id}">${label}</a>`).join(' ')
 const history=(kind)=>by(kind).map(cardEntry).join('')||empty('No entries yet.')
 return heading('HEALTH','Look after you, today','Water, movement, sleep and meals in one place.', '<button class="primary" data-add="wellness">+ Wellness metric</button>')+
  `<nav class="fitness-shortcuts" aria-label="Health and fitness sections">${shortcuts}</nav>`+
  health({by,today,localDate,panel,esc},false)+panel('Workout history',history('workout'))+
  `<div id="fitness-sports">${panel('Sports',history('sport'),'<button class="primary" data-add="sport">+ Activity</button>')}</div>
   <div id="fitness-wellness-history">${panel('Wellness history',history('wellness'))}</div>`
}
function collectionPage(){
 if(page==='Health & Fitness')return fitnessPage()

 const sections=collections[page]
 const tab=Object.hasOwn(sections,collectionTab)?collectionTab:Object.keys(sections)[0]
 const buttons=Object.keys(sections).map(label=>
  `<button class="${label===tab?'primary':'secondary'}" aria-pressed="${label===tab}" data-nav="${label}">${label}</button>`
 ).join(' ')
 return `<div class="collection-switch" role="group" aria-label="${esc(page)} sections">${buttons}</div>`+modulePage(sections[tab])
}
function settingsPage(){
 const theme=localStorage.getItem('planner-theme')||'auto'
 return `<section class="settings-banner"><div><h1>Settings</h1><p>Your profile and planner preferences</p></div>${landscape()}</section>
 <div class="settings-pair">
 ${panel('Your profile',`<div class="settings-person"><span>${esc(me.name.slice(0,1))}</span><div><strong>${esc(me.name)}</strong><small>${esc(me.email)}</small></div></div><label>Profile photo<input id="profile-image" type="file" accept="image/png,image/jpeg,image/webp"></label><small>PNG, JPEG or WebP, up to 500 KB</small><form id="settings-profile"><label>Display name<input name="name" value="${esc(me.name)}" required maxlength="80"></label><button class="secondary">Save name</button></form>`)}
 ${panel('Appearance',`<p class="muted">Choose how your planner looks on this device.</p><div class="settings-themes">${[['auto','Automatic'],['light','Light'],['night','Dark']].map(([value,label])=>`<button data-look="${value}" aria-pressed="${value===theme}"><i class="swatch-${value}"></i>${label}</button>`).join('')}</div>`)}
 </div>
 ${panel('Planning',dayPlan.settings()+`<label>Display currency<select id="currency-choice">${['INR','USD','EUR','GBP','JPY','AUD','CAD','SGD'].map(c=>`<option ${currency()===c?'selected':''}>${c}</option>`).join('')}</select></label><small>Changes the currency label without converting amounts.</small>`)}
 ${panel('Reminders',`<div class="tool-form"><label>Before a plan starts<select data-alert="before">${[0,5,10,15,30,60].map(n=>`<option value="${n}" ${+alertSetting('before','5')===n?'selected':''}>${n?n+' minutes':'Off'}</option>`).join('')}</select></label>${[['sound','Sound'],['outside','Outside the planner']].map(([k,v])=>`<label>${v}<input type="checkbox" data-alert="${k}" ${alertSetting(k)==='on'?'checked':''}></label>`).join('')}</div><div class="settings-row"><label><strong>Floating reminders</strong><small>Water, movement and check-ins while your planner is open.</small></label><input id="settings-remind" type="checkbox" aria-label="Floating reminders" ${localStorage.getItem('planner-reminders')==='off'?'':'checked'}></div>`,'<button class="secondary" id="settings-preview">Try a reminder</button>')}
 ${panel('Your data',`<div class="settings-data"><div><strong>Planner entries</strong><small>Download your records as JSON.</small><button class="secondary" id="export">Export entries</button><label>Merge a JSON export<input type="file" id="restore-json" accept=".json"></label><small>Restores entry text and simple fields. Files, nested lists and links are excluded.</small></div><div><strong>Monthly performance</strong><small>Download your completion report.</small><button class="secondary" data-report>Export CSV</button></div></div><div class="settings-footer"><button class="secondary" id="logout2">Sign out</button><button class="danger" id="reset-planner">Delete all planner data</button></div>`)}`
}
function bindSettings(){
 const profile=$('#settings-profile')
 if(!profile)return
 profile.onsubmit=async event=>{
  event.preventDefault()
  try{const result=await api('/account','PUT',{name:profile.elements.name.value});me.name=result.name;render();toast('Name saved')}catch(error){toast(error.message)}
 }
 document.querySelectorAll('[data-look]').forEach(button=>button.onclick=()=>{
  if(button.dataset.look==='auto')localStorage.removeItem('planner-theme')
  else localStorage.setItem('planner-theme',button.dataset.look)
  render()
 })
 $('#settings-remind').onchange=event=>{
  localStorage.setItem('planner-reminders',event.target.checked?'on':'off')
  render()
 }
 document.querySelectorAll('[data-alert]').forEach(field=>field.onchange=async()=>{
  const name=field.dataset.alert
  if(name==='outside'&&field.checked){
   if(!window.Notification||await Notification.requestPermission()!=='granted'){field.checked=false;toast('Notification permission is unavailable.')}
  }
  localStorage.setItem('lw-alert-'+name+':'+me.email,name==='before'?field.value:field.checked?'on':'off')
 })
 $('#settings-preview').onclick=()=>{notifyPlan('Preview reminder');document.getElementById('daily-reminder')?.remove();reminderPanel(true)}
}
function pageContent(){if(page==='Goals')return sceneView.html;if(Object.hasOwn(shortcuts,page))return shortcutPage();if(Object.hasOwn(collections,page))return collectionPage();if(page==='Today')return dashboard();if(page==='Tasks')return taskPage();if(page==='Calendar')return cal();if(page==='Money')return finance();if(page==='Wrapped')return wrapped();if(page==='Settings')return settingsPage();let kind=pages.find(p=>p[0]===page)?.[2];return modulePage(kind)}
function editor(kind,x){let d=x?.details||{},fields={task:['time','duration','category','priority','notes'],event:['time','duration','category','notes'],habit:['time','category','notes'],workout:['time','duration','sets','reps','weight','notes'],sport:['time','duration','notes'],wellness:['amount','target','unit','notes'],goal:['progress','category','notes'],expense:['amount','category','notes'],saving:['amount','target','notes'],book:['pages','totalPages','progress','notes'],journal:['mood','notes'],person:['birthday','notes'],vision:['category','notes'],trip:['time','destination','notes'],income:['amount','category','notes'],budget:['amount','category','notes'],bill:['amount','category','notes'],subscription:['amount','category','notes'],preference:['notes'],note:['notes']}[kind];
if(kind==='note'&&d.group==='plant')fields=['interval','harvest','notes']
let labels={interval:'Water every (days)',harvest:'Harvest date',birthday:'Birthday',pages:'Pages read',totalPages:'Total pages',sets:'Sets',reps:'Repetitions',weight:'Weight (kg)',amount:'Amount',target:'Target',progress:'Progress (%)',duration:'Duration (minutes)',time:'Time',category:'Category',priority:'Priority',notes:'Notes',mood:'Mood',unit:'Unit'};let dialog=$('#editor');dialog.innerHTML=`<form id="entry-form"><div class="panel-head"><h2>${x?'Edit':'New'} ${config[kind][0]}</h2><button type="button" class="plain" id="closeDlg">✕</button></div><label>Title<input required name="title" maxlength="160" value="${esc(x?.title||'')}"></label><div class="form-grid"><label>Date<input type="date" name="day" required value="${esc(x?.day||(page==='Calendar'?selectedDay:today()))}"></label><label>Status<select name="status">${['pending','in_progress','completed'].map(s=>`<option value="${s}" ${x?.status===s?'selected':''}>${s.replace('_',' ')}</option>`).join('')}</select></label></div>${fields.includes('time')?rangeFields(d):''}${fields.filter(f=>!['time','duration'].includes(f)).map(f=>`<label>${labels[f]}${f==='notes'?'<textarea name="notes" rows="3">'+esc(d[f]||'')+'</textarea>':`<input name="${f}" type="${['pages','totalPages','amount','target','duration','progress','sets','reps','weight'].includes(f)?'number':f==='time'?'time':f==='birthday'||f==='harvest'?'date':f==='interval'?'number':'text'}" ${['pages','totalPages','amount','target','duration','progress','sets','reps','weight'].includes(f)?'min="0" step="any"':''} ${f==='interval'?'required min="1" step="1"':f==='harvest'?'required':''} ${f==='progress'?'max="100"':''} value="${esc(d[f]??'')}">`}</label>`).join('')}${kind==='habit'?`<label><input type="checkbox" name="daily" ${(d.daily??!x)?'checked':''}> Repeat every day</label>`:''}${!x&&['task','event'].includes(kind)?'<div class="form-grid"><label>Repeat<select name="repeat"><option value="none">Never</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label><label>Occurrences<input type="number" min="1" max="366" name="occurrences" value="1"></label></div>':''}${kind==='workout'?targetFields(d,x?.title||''):''}<div class="dialog-actions"><button class="primary" type="submit">Save</button>${x?'<button class="danger" type="button" id="deleteEntry">Delete</button>':''}</div></form>`;dialog.showModal();$('#closeDlg').onclick=()=>dialog.close();$('#entry-form').onsubmit=async e=>{e.preventDefault();let form=Object.fromEntries(new FormData(e.target));let details={...d}
if(page==='People'&&kind==='task'&&!form.category)form.category='Home'
if(!x&&shortcuts[page]?.[1]===kind)details.plannerView=page
if(fields.includes('time')){
 try{details=withRange(details,form.time,form.end_time)}
 catch(error){e.target.querySelector('.clock-pair').setAttribute('data-error',error.message);return}
 if(kind==='habit')details.daily=!!form.daily
 if(!x&&['task','event'].includes(kind)){details.repeat=form.repeat;details.occurrences=Number(form.occurrences)}
 if(kind==='workout')details.targets=new FormData(e.target).getAll('muscle')
}
fields.filter(f=>!['time','duration'].includes(f)).forEach(f=>{if(form[f]==='')delete details[f];else details[f]=['pages','totalPages','amount','target','duration','progress','sets','reps','weight'].includes(f)?Number(form[f]):form[f]});if(d.group==='plant'){
 if(form.harvest<form.day){e.target.elements.harvest.min=form.day;e.target.reportValidity();e.target.elements.harvest.removeAttribute('min');return}
 details.interval=Number(form.interval)
}
if(kind==='goal'){
 const steps=Array.isArray(d.steps)?d.steps:[]
 if(x?.status==='completed'&&form.status!=='completed'&&details.progress===100){
  if(steps.length)details.steps=steps.map((step,i)=>i===steps.length-1?{...step,done:false,finished:null}:step)
  details.progress=steps.length?Math.round(details.steps.filter(step=>step.done).length/steps.length*100):0
 }else if(form.status==='completed'||details.progress===100){
  form.status='completed'
  details.progress=100
  details.steps=steps.map(step=>({...step,done:true,finished:step.finished||today()}))
 }
}
if(kind==='book'&&details.totalPages>0)details.progress=Math.min(100,Math.round(100*(details.pages||0)/details.totalPages));try{await api('/entries'+(x?'/'+x.id:''),x?'PUT':'POST',{kind,title:form.title,day:form.day,status:form.status,details});dialog.close();await load();render();toast('Saved')}catch(e){toast(e.message)}};if(x)$('#deleteEntry').onclick=()=>confirmDeletion(x)}
function confirmDeletion(entry){
 const dialog=$('#editor'), alreadyOpen=dialog.open
 dialog.innerHTML=`<form id="confirm-deletion"><h2>${entry?'Delete this item?':'Delete all planner data?'}</h2>
 <p>${entry?esc(entry.title):'This permanently deletes your planner entries, journal PDFs, and agent history. Your account stays active.'}</p>
 ${entry?'':'<label>Type DELETE ALL to confirm<input name="confirmation" required pattern="DELETE ALL" autocomplete="off"></label>'}
 <p role="alert" id="delete-error"></p>
 <div class="dialog-actions"><button type="button" class="secondary" id="cancel-delete" autofocus>Cancel</button><button class="danger" type="submit">${entry?'Delete item':'Delete all planner data'}</button></div></form>`
 if(!alreadyOpen)dialog.showModal()
 $('#cancel-delete').onclick=()=>{dialog.close();if(entry)editor(entry.kind,entry)}
 $('#confirm-deletion').onsubmit=async event=>{
  event.preventDefault()
  const form=event.currentTarget,submit=form.querySelector('[type=submit]')
  submit.disabled=true
  $('#delete-error').textContent=''
  try{
   if(entry){
    await api('/entries/'+encodeURIComponent(entry.id),'DELETE')
    data=data.filter(record=>record.id!==entry.id)
   }else{
    await api('/planner/reset','POST',{confirmation:form.elements.confirmation.value})
    focus.clear();localStorage.removeItem('lw-templates:'+me.email);data=[];chat=[];helperChat=[];dayReview=null;proposal=null
   }
  }catch(error){
   $('#delete-error').textContent=error.message
   submit.disabled=false
   return
  }
  dialog.close()
  render()
  toast(entry?'Item deleted':'Planner data deleted')
 }
}

async function toggle(id,el){let x=data.find(y=>y.id===id);if(!x)return;
 if(x.kind==='habit'&&x.details.daily&&x.day<today()&&el.classList.contains('habit-hit')){
  el.disabled=true
  try{
   await api('/habits/'+id+'/days/'+today()+'?completed='+(el.getAttribute('aria-pressed')!=='true'),'PUT')
   await load();render()
  }catch(e){toast(e.message);el.disabled=false}
  return
 }
 let status=x.status==='completed'?'pending':'completed';if(status==='completed'){let row=el.closest('.entry,.module-card');row?.classList.add('completing');el.classList.add('checked');if(el.classList.contains('check'))el.textContent='✓'}try{await api('/entries/'+id,'PUT',{...x,status});await new Promise(r=>setTimeout(r,330));await load();render();toast(status==='completed'?'Nice work! Completed.':'Reopened')}catch(e){render();toast(e.message)}}
function bind(){
 document.querySelectorAll('[data-reset]').forEach(button=>button.onclick=async()=>{
  const channel=button.dataset.reset
  const agent=channel==='agent'
  if(busy||uploading){alert('Wait for the current request to finish before resetting.');return}
  if(!confirm(agent?'Delete your agent conversation and proposals? Saved planner entries will stay.':'Delete your Assistant conversation? Your agent history and planner will stay.'))return
  button.disabled=true
  busy=true
  try{
   await api('/'+channel+'/history','DELETE')
   if(agent){chat=[];proposal=null}else helperChat=[]
  }catch(error){alert(error.message);return}
  finally{busy=false;button.disabled=false}
  render()
 })
 $('#nav-width').onclick=event=>{
  const shell=$('.shell')
  if(matchMedia('(max-width:720px)').matches){shell.classList.remove('menu-open');return}
  const wide=shell.dataset.wide!=='true'
  shell.dataset.wide=String(wide)
  event.currentTarget.setAttribute('aria-expanded',String(wide))
  localStorage.setItem(navWidthKey(),String(wide))
 }
 document.querySelectorAll('[data-nav]').forEach(el=>el.onclick=()=>navigate(el.dataset.nav));document.querySelectorAll('[data-add]').forEach(el=>el.onclick=()=>editor(el.dataset.add));document.querySelectorAll('[data-edit]').forEach(el=>el.onclick=()=>{let x=data.find(y=>y.id===el.dataset.edit);editor(x.kind,x)});document.querySelectorAll('[data-check]').forEach(el=>el.onclick=()=>toggle(el.dataset.check,el));document.querySelectorAll('.hero button[data-phase]').forEach(el=>el.onclick=()=>{autoPlay=false;clearInterval(autoTimer);phaseOverride=el.dataset.phase==='live'?null:Number(el.dataset.phase);updateHero()});document.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{taskFilter=el.dataset.filter;render()});document.querySelectorAll('[data-drag]').forEach(el=>{el.ondragstart=e=>{e.dataTransfer.setData('text/plain',el.dataset.drag);e.dataTransfer.effectAllowed='move'};el.onclick=e=>{e.stopPropagation();let x=data.find(y=>y.id===el.dataset.drag);if(x)editor(x.kind,x)}});document.querySelectorAll('[data-day]').forEach(el=>{el.onclick=()=>{selectedDay=el.dataset.day;render()};el.ondragover=e=>{e.preventDefault();el.classList.add('drop-target')};el.ondragleave=()=>el.classList.remove('drop-target');el.ondrop=async e=>{e.preventDefault();let x=data.find(y=>y.id===e.dataTransfer.getData('text/plain'));if(!x)return;try{await api('/entries/'+x.id,'PUT',{...x,day:el.dataset.day});await load();render();toast('Rescheduled')}catch(err){toast(err.message)}}});if($('#prev'))$('#prev').onclick=()=>{moveCalendar(-1)};if($('#next'))$('#next').onclick=()=>{moveCalendar(1)};if($('#play'))$('#play').onclick=()=>{autoPlay=!autoPlay;clearInterval(autoTimer);if(autoPlay){phaseOverride=phase();autoTimer=setInterval(()=>{phaseOverride=(phase()+1)%4;updateHero()},2600)}updateHero()};$('#quickAdd').onclick=()=>{document.querySelector('.shell')?.classList.remove('menu-open');plannerCommand('add')};$('#searchPlanner').onclick=()=>{$('.shell').classList.remove('menu-open');plannerCommand('search')};const review=$('#open-review');if(review)review.onclick=()=>weeklyReview();$('#menuToggle').onclick=()=>document.querySelector('.shell').classList.toggle('menu-open');let logout=async()=>{await api('/logout','POST');me=null;agentOpen=false;focus.clear();localStorage.removeItem('lw-templates:'+me.email);data=[];chat=[];helperChat=[];dayReview=null;proposal=null;autoPlay=false;clearInterval(autoTimer);auth()};$('#logout').onclick=logout;if($('#logout2'))$('#logout2').onclick=logout;if($('#export'))$('#export').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='life-wrapped-export.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};if($('#agent-form'))$('#agent-form').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target),msg=f.get('message');chat.push({role:'user',text:msg});busy=true;proposal=null;render();try{let r=await api('/agent','POST',{message:msg,provider:f.get('provider'),timezone_offset:timezoneOffset(),share_journal:f.has('journal')});chat.push({role:'agent',text:r.reply,provider:r.provider});if(r.proposal_id)proposal=r}catch(err){chat.push({role:'agent',text:err.message,provider:'error'})}busy=false;render()};if($('#import-period'))$('#import-period').onchange=e=>{proposal.period=e.target.value;render();$('#import-period')?.focus()};if($('#approve'))$('#approve').onclick=async()=>{try{await api('/agent/apply/'+proposal.proposal_id+(proposal.import_windows?'?period='+encodeURIComponent(proposal.period||'week'):''),'POST',visibleActions().map((entry,i)=>({...entry,title:$('#proposal-title-'+i).value,day:$('#proposal-day-'+i).value,details:withRange(entry.details||{},$('#proposal-time-'+i).value,$('#proposal-end_time-'+i).value)})));proposal=null;await load();render();toast('Approved tasks saved')}catch(e){toast(e.message)}};if($('#dismiss'))$('#dismiss').onclick=async()=>{try{await api('/agent/reject/'+proposal.proposal_id,'POST');proposal=null;render()}catch(e){toast(e.message)}}}
function syncTheme(){
 const preference=localStorage.getItem('planner-theme')
 const dark=preference?preference==='night':phase()===3
 document.body.classList.toggle('night-view',dark)

}
function updateHero(){
 syncTheme()
 const n=new Date(),p=phase(),period=['morning','afternoon','evening','night'][p]
 document.body.dataset.phase=phNames[p].toLowerCase()
 const h=$('.hero')
 if(!h)return
 if(h.dataset.date && h.dataset.date!==today()){render();return}
 h.dataset.date=today()
 const title=h.querySelector('h1')
 if(!title.textContent||Number(h.dataset.heroPhase)!==p){
  h.dataset.heroPhase=p
  title.innerHTML=`Good ${period}, <em>${esc(me.name.trim().split(/\s+/)[0])}.</em>`
 }
 $('#clock').textContent=(p===3?'\u263e ':'\u263c ')+n.toTimeString().slice(0,8)
}
setInterval(()=>{if(me){refreshScheduleDial();updateHero()}},1000);
start();

function moodPixels(items){
 const year=new Date().getFullYear();
 const shades={rough:'#e65377',low:'#eb9766',okay:'#f2bc53',good:'#579fdc',great:'#16aa87'};
 const days=new Map(items.filter(r=>r.details.mood).map(r=>[r.day,String(r.details.mood)]));
 const months=Array.from({length:12},(_,m)=>{
  const label=new Date(year,m,1).toLocaleString('en',{month:'short'});
  const cells=Array.from({length:new Date(year,m+1,0).getDate()},(_,i)=>{
   const day=localDate(new Date(year,m,i+1)),mood=days.get(day);
   return `<i title="${day} ? ${esc(mood||'No entry')}" style="background:${shades[mood?.toLowerCase()]||'#e8eaf4'}"></i>`;
  }).join('');
  return `<div class="pixel-month"><small>${label}</small>${cells}</div>`;
 }).join('');
 return panel(year+' in colour',`<div class="pixel-year">${months}</div>`);
}