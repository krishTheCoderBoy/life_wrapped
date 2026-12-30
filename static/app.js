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
let busy=false, authSignup=false;
const phNames=['Morning','Noon','Evening','Night'];
function phase(){let h=new Date().getHours();return Number.isInteger(phaseOverride)&&phaseOverride>=0&&phaseOverride<phNames.length?phaseOverride:(h>=5&&h<12?0:h>=12&&h<17?1:h>=17&&h<20?2:3)}
function by(kind,day){return data.filter(x=>x.kind===kind&&(!day||x.day===day))}
const countDone=items=>items.filter(x=>x.status==='completed').length;
const progress=(items)=>items.length?Math.round(countDone(items)/items.length*100):0;
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n||0);
const displayDate=(d=new Date())=>d.toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'});
const fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-IN',{month:'short',day:'numeric'});
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('show'),2800)}
async function api(path,method='GET',body){const opt={method,headers:{'Content-Type':'application/json'},credentials:'same-origin'};if(body!==undefined)opt.body=JSON.stringify(body);let r=await fetch('/api'+path+(method==='PUT'&&path.startsWith('/entries/')?'?timezone_offset='+timezoneOffset():''),opt);let v=await r.json().catch(()=>({}));if(!r.ok)throw new Error(typeof v.detail==='string'?v.detail:'Request failed. Please check the input.');return v}
let helperChat=[], dayReview=null
const timezoneOffset=()=>new Date().getTimezoneOffset()
async function load(){
 [data,chat,helperChat,dayReview]=await Promise.all([
  api('/entries'),api('/agent/history'),api('/chat/history').catch(()=>[]),
  api('/planner/review?'+new URLSearchParams({day:today(),timezone_offset:timezoneOffset()})).catch(()=>null)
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
async function start(afterLogin=false){
 try{
  me=await api('/me');
 }catch(error){
  me=null;
  auth();
  if(afterLogin)$('#auth-message').textContent='Your account was accepted, but the session could not be opened. Allow cookies and sign in again.';
  else if(error.message!=='Please sign in.')$('#auth-message').textContent=error.message;
  return;
 }
 try{
  await load();
  render();
 }catch(error){
  console.error('Planner loading failed',error);
  $('#app').innerHTML='<main class="panel"><h1>Signed in</h1><p role="alert">Your planner could not load. Your account is saved.</p><button class="primary" id="retry-load">Retry loading</button></main>';
  $('#retry-load').onclick=()=>start(true);
 }
}
function auth(){ $('#app').innerHTML=`<div class="auth"><div class="auth-art"><div class="orbit o1"></div><div class="orbit o2"></div><div class="orb"></div><div class="auth-copy"><div class="brand">◉ life<span>wrapped</span></div><h1>Make time<br>for your life.</h1><p>A calmer way to plan, grow and reflect.</p></div></div><div class="auth-form"><div class="eyebrow">YOUR PERSONAL LIFE OS</div><h1>${authSignup?'Create your account':'Welcome back.'}</h1><p class="muted">${authSignup?'Start with a clean slate.':'Sign in to your own space.'}</p><form id="authForm">${authSignup?'<label>Name<input name="name" maxlength="80" required autocomplete="name"></label>':''}<label>Email<input type="email" name="email" maxlength="200" required autocomplete="email"></label><label>Password<input type="password" name="password" minlength="8" maxlength="128" required autocomplete="${authSignup?'new-password':'current-password'}"></label><small class="muted">Use 8 to 128 characters for your password.</small><p id="auth-message" role="alert"></p><button class="primary" type="submit">${authSignup?'Create account':'Sign in'}</button></form><button class="link" id="flip">${authSignup?'Already registered? Sign in':'New here? Create an account'}</button></div></div>`;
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
function navigate(destination){
 if(destination==='AI Agent'){
  agentOpen=true
  render()
  return
 }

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
 if(page==='Health & Fitness' && ['Sports','Gym'].includes(collectionTab)){
  document.getElementById('fitness-'+collectionTab.toLowerCase())?.scrollIntoView()
  return
 }
 window.scrollTo(0,0);
}
function render(){if(activeRecognition){activeRecognition.abort();activeRecognition=null}if(!me)return auth();document.body.dataset.phase=phNames[phase()].toLowerCase();$('#app').innerHTML=`<div class="shell"><aside><div class="brand">◉ life<span>wrapped</span></div><div class="nav-group">WORKSPACE</div><nav>${pages.map(([n,i])=>`<button data-nav="${n}" title="${n}" aria-label="${n}" class="nav ${page===n?'active':''}"><span class="nav-icon">${i}</span>${n}${page===n?'<span class="active-dot"></span>':''}</button>`).join('')}</nav><div class="account"><div class="avatar">${esc(me.name.slice(0,1).toUpperCase())}</div><div><b>${esc(me.name)}</b><small>${me.demo?'Demo workspace':'Personal workspace'}</small></div><button title="Sign out" class="plain" id="logout">↪</button></div></aside><main><header><button class="mobile-toggle plain" id="menuToggle" aria-label="Toggle menu">☰</button><div class="crumb">My life <span>/</span> ${esc(page)}</div><div class="head-actions"><span class="date-label">${displayDate()}</span><button class="secondary small" data-nav="AI Agent">✧ Ask agent</button><button class="secondary small" id="searchPlanner">Search</button><button class="primary small" id="quickAdd">+ Quick add</button><button class="plain" aria-label="Toggle night theme" id="night-theme">&#9790;</button></div></header><div class="content" id="content">${workspaceContent()}</div></main></div>`;
 if(agentOpen)mountAgent()
 bind(); bindWorkspace(); if(page==='Today')bindToday(); }
function heading(k,t,d,extra=''){return `<div class="page-heading"><div><span class="eyebrow">${esc(k)}</span><h1>${esc(t)}</h1><p class="muted">${esc(d)}</p></div>${extra}</div>`}
function bar(n){return `<div class="progress"><i style="width:${Math.max(0,Math.min(100,Number(n)||0))}%"></i></div>`}
function panel(title,body,extra=''){return `<section class="panel"><div class="panel-head"><h2>${esc(title)}</h2>${extra}</div>${body}</section>`}
function empty(text='Nothing here yet. Add your first item.'){return `<div class="empty">${esc(text)}</div>`}
function row(x){const d=x.details||{};return `<div class="entry ${x.status==='completed'?'done':''}" data-entry="${esc(x.id)}"><button class="check ${x.status==='completed'?'checked':''}" data-check="${esc(x.id)}" aria-label="${x.status==='completed'?'Reopen':'Complete'} ${esc(x.title)}">${x.status==='completed'?'✓':''}</button><div class="entry-main"><b class="entry-title">${esc(x.title)}</b><small>${[d.time,d.category,x.day!==today()?fmtDate(x.day):''].filter(Boolean).map(esc).join(' · ')||config[x.kind]?.[0]||''}</small></div><span class="status ${x.status}">${x.status.replace('_',' ')}</span><button data-edit="${esc(x.id)}" class="plain" title="Edit">···</button></div>`}
const phaseMotivation=[
 'Start with one thing that matters. Give it your best hour.',
 'Take a proper break, then pick one thing to finish strong.',
 'Look at what moved forward today. Give one loose end your attention.',
 'Write down tomorrow?s first step. Rest is part of the work.'
]
function hero(){let p=phase();return `<section class="hero" data-hero-phase="${p}"><div class="sky-stars">${Array.from({length:18},(_,i)=>`<i style="left:${(i*43+11)%96}%;top:${(i*19+7)%65}%;animation-delay:${i*.27}s"></i>`).join('')}</div><div class="celestial"></div><div class="cloud c1"></div><div class="cloud c2"></div>${landscape()}<div class="hero-copy"><div class="hero-date">&#9679; LIVE &middot; ${displayDate().toUpperCase()}</div><h1>Good ${['morning','afternoon','evening','night'][p]},<br>${esc(me.name.split(' ')[0])}.</h1><p>${phaseMotivation[p]}</p><div class="glass-stats">${[['Tasks',by('task',today())],['Workouts',by('workout',today())],['Habits',by('habit',today())]].map(([k,v])=>`<div>${k}<strong>${countDone(v)} / ${v.length}</strong><progress max="${v.length||1}" value="${countDone(v)}"></progress></div>`).join('')}</div></div><div class="hero-clock"><span id="clock">${phaseOverride==null?new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}):['07:00','12:30','18:00','22:00'][p]}</span><small>${phaseOverride==null?'LIVE CLOCK':'TIME PREVIEW'}</small></div><div class="phase-control"><button id="close-day">Close the day</button>${phNames.map((n,i)=>`<button data-phase="${i}" class="${p===i?'sel':''}">${n}</button>`).join('')}<button data-phase="live" title="Use local time">Live</button><button id="play" title="Cycle through day">${autoPlay?'Ⅱ':'▶'}</button></div></section>`}
function statCards(){let t=by('task',today()),h=by('habit',today()),g=by('workout',today()),s=by('sport',today()),w=by('wellness'),b=by('book');return [
 ['Tasks','✓',countDone(t)+' / '+t.length,'Today’s tasks',progress(t),t.filter(x=>x.status!=='completed').slice(0,3).map(x=>x.title),'mint'],
 ['Habits','◌',countDone(h)+' / '+h.length,'Daily habits',progress(h),h.map(x=>x.title),'lilac'],
 ['Gym','✚',g.length?countDone(g)+' / '+g.length:'0','Workout sessions',progress(g),g.map(x=>x.title+(x.details.time?' · '+x.details.time:'')),'peach'],
 ['Sports','◈',s.length?countDone(s)+' / '+s.length:'0','Activities',progress(s),s.map(x=>x.title),'blue'],
 ['Wellness','♡',w.length+' metrics','Wellbeing logs',null,w.map(x=>x.title+': '+(x.details.amount??0)+' '+(x.details.unit||'')),'cream'],
 ['Library','▤',b.length+' books','Learning journey',null,b.map(x=>x.title),'pink']
 ].map(([p,i,v,l,n,items,c])=>`<div class="stat-wrap"><button class="stat ${c}" data-nav="${p}"><span class="stat-top"><span class="stat-icon">${i}</span><span>↗</span></span><strong>${esc(v)}</strong><span>${esc(l)}</span>${n!==null?bar(n):''}</button><div class="hover-preview" tabindex="-1"><b>${p} preview</b>${items.length?items.map(s=>`<div>• ${esc(s)}</div>`).join(''):'<div>No records yet.</div>'}<button class="link" data-nav="${p}">Open ${p} →</button></div></div>`).join('')}
function timeline(items,withDate=false){return items.length?items.sort((a,b)=>(withDate?a.day.localeCompare(b.day):0)||String(a.details.time||'99').localeCompare(String(b.details.time||'99'))).map(x=>`<div class="time-row"><span>${withDate?esc(fmtDate(x.day))+' ':''}${esc(x.details.time||'Anytime')}</span><div><b>${esc(x.title)}</b><small>${esc(x.details.category||config[x.kind]?.[0]||x.kind)} ${x.details.duration?' · '+esc(x.details.duration)+' min':''}</small></div><button class="plain" data-edit="${esc(x.id)}">···</button></div>`).join(''):empty('No events scheduled.')}
function dashboard(){
 const daily=data.filter(r=>r.day===today()), tasks=daily.filter(r=>r.kind==='task'), habits=daily.filter(r=>r.kind==='habit');
 const scheduled=r=>['event','workout','sport','trip','bill'].includes(r.kind)||r.details.time;
 const byTime=(a,b)=>String(a.details.time||'99').localeCompare(String(b.details.time||'99'));
 const agenda=daily.filter(scheduled).sort(byTime), tomorrow=localDate(new Date(new Date().setDate(new Date().getDate()+1)));
 const next=data.filter(r=>r.day===tomorrow&&scheduled(r)).sort(byTime);
 const water=daily.filter(r=>r.kind==='wellness'&&r.details.metric==='hydration').reduce((n,r)=>n+(Number(r.details.amount)||0),0);
 const steps=daily.filter(r=>r.kind==='wellness'&&String(r.details.unit).toLowerCase()==='steps').reduce((n,r)=>n+(Number(r.details.amount)||0),0);
 const pending=tasks.filter(r=>r.status!=='completed'), attention=data.filter(r=>r.day<=today()&&['bill','subscription','person'].includes(r.kind)&&r.status!=='completed');
 const clock=new Date().getHours()*60+new Date().getMinutes();
 const timed=agenda.map(r=>({r,start:dayMinute(r.details.time),duration:Math.max(1,Number(r.details.duration)||30)})).filter(x=>x.start!==null);
 const current=timed.find(x=>x.start<=clock&&clock<x.start+x.duration)||timed.find(x=>x.start>clock);
 const occupied=Array.from({length:24},(_,h)=>Array.from({length:60},(_,m)=>h*60+m).filter(m=>timed.some(x=>x.start<=m&&m<x.start+x.duration)).length);
 const metric=(label,value,caption,action)=>`<div class="daily-metric"><small><i aria-hidden="true">${metricIcon(label)}</i>${label}</small><strong>${value}</strong><span>${caption}</span>${action||''}</div>`;
 const reading=data.filter(r=>r.kind==='book'&&r.status!=='completed').slice(-1)[0];
 const due=attention.find(r=>r.kind==='bill'||r.kind==='subscription');
 const coming=data.filter(r=>r.day>today()&&['trip','event','sport','workout'].includes(r.kind)&&r.status!=='completed').sort((a,b)=>a.day.localeCompare(b.day))[0];
 const notes=data.filter(r=>r.kind==='note').slice(-5).reverse();
 const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return d})
 const weekly=chart(days.map(d=>countDone(by('task',localDate(d)))),days.map(d=>d.toLocaleDateString('en',{weekday:'short'})))
 const segments=timed.map(({start,duration},i)=>{
  const angle=start/4, length=Math.min(duration,1440-start)/4;
  return `<circle cx="60" cy="60" r="51" pathLength="360" fill="none" stroke="${['#5754d8','#18a68c','#e55e87','#edb343','#2a9fd4'][i%5]}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${length} ${360-length}" transform="rotate(${angle-90} 60 60)"/>`
 }).join('');
 const ring=(label,value,fraction,color)=>`<div class="today-ring"><i aria-hidden="true" style="--ring:${Math.max(0,Math.min(1,fraction))*100}%;--accent:${color}"></i><b>${value}</b><small>${label}</small></div>`;
 const notePanel=panel('Day notes',`<div class="day-notes-list">${notes.map(n=>`<p>${esc(n.details.notes||n.title)}</p>`).join('')||empty('No notes yet.')}</div><form id="day-note"><label>Quick note<input name="note" maxlength="300" required placeholder="Jot a note"></label><button class="primary">Save note</button></form>`);
 const focusSessions=daily.filter(r=>r.kind==='wellness'&&r.details.metric==='focus'&&r.status==='completed').length;
 const summary=panel('Today so far',`<div class="today-rings">${ring('Water',water+' ml',water/2000,'#198de1')}${ring('Steps',steps.toLocaleString(),steps/8000,'#0ba077')}${ring('Focus',focusSessions,focusSessions/6,'#795af4')}${ring('Habits',countDone(habits)+'/'+habits.length,habits.length?countDone(habits)/habits.length:0,'#e64b79')}</div>`);
 const chatPanel=panel('Chat helper',`<div id="today-chat-log" aria-live="polite">${helperChat.slice(-4).map(m=>`<p><b>${m.role==='user'?'You':'Helper'}</b> ${esc(m.text)}</p>`).join('')||'<p class="muted">Ask about your day.</p>'}</div><form id="today-chat"><label>Message<input name="message" required maxlength="2000" placeholder="What should I focus on?"></label><button class="primary">Send</button></form><button class="link" data-nav="AI Agent">Open full chat</button>`);
 return `<div class="today-studio"><div class="today-main">
 <div class="scene-wrap">${hero()}<div class="scene-agenda schedule-dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51" fill="none" stroke="#dce9ef" stroke-width="6"/>${segments}<circle cx="60" cy="9" r="3.5" fill="#fff" stroke="#253b67" stroke-width="2" transform="rotate(${clock/4} 60 60)"/></svg><small>${current?(current.start<=clock?'In progress':'Coming up'):'Today'}</small><strong>${current?esc(current.r.title):'Open time'}</strong><span>${current?esc(current.r.details.time)+' &middot; '+current.duration+' min':pending.length+' tasks left'}</span><button class="link" data-nav="Calendar">Open calendar &rarr;</button></div></div>
 <div class="daily-metrics">${metric('Water',water+' ml',Math.max(0,2000-water)+' ml to go',`<div class="mini-flask"><i style="height:${Math.min(100,water/20)}%"></i></div><button id="today-water" class="metric-plus" aria-label="Log 250 ml of water" title="Log 250 ml of water">+</button>`)}${metric('Steps',steps.toLocaleString(),Math.max(0,8000-steps).toLocaleString()+' to go',`<div class="step-fill"><i style="width:${Math.min(100,steps/80)}%"></i></div><button id="today-steps" class="metric-plus" aria-label="Log 1,000 steps" title="Log 1,000 steps">+</button><button class="link" data-nav="Wellness">Wellness &rarr;</button>`)}${metric('Reading',reading?esc(Number(reading.details.progress)||0)+'%':'&mdash;',reading?esc(reading.title):'No active book','<button class="link" data-nav="Library">Library &rarr;</button>')}${metric('Bills due',attention.filter(r=>r.kind==='bill'||r.kind==='subscription').length,due?esc(due.title):'No bills due','<button class="link" data-nav="Money">Money &rarr;</button>')}${metric('Coming up',coming?esc(fmtDate(coming.day)):'&mdash;',coming?esc(coming.title):'Nothing scheduled','<button class="link" data-nav="Calendar">Calendar &rarr;</button>')}</div>
 ${panel('Your day',`<div class="agenda-blocks">${timed.map(({r,start,duration})=>`<button data-edit="${esc(r.id)}" class="agenda-block" style="flex-grow:${duration}"><small>${esc(r.details.time)}</small><b>${esc(r.title)}</b><span>${duration} min</span></button>`).join('')}</div><small class="busy-caption">Busy hours</small><div class="day-load">${occupied.map((n,h)=>`<span title="${h}:00 - ${n} scheduled minutes" style="--load:${n/60}"><i></i>${h%4===0?h: ''}</span>`).join('')}</div>${timeline(agenda)}`,'<button class="link" data-add="event">+ Event</button>')}
 <div class="split">${panel("Today's list",`<progress class="task-completion" max="${tasks.length||1}" value="${countDone(tasks)}"></progress><form id="fast-task"><input required maxlength="160" placeholder="Add a task and press Enter..." aria-label="New task"><button class="secondary">Add</button></form><div class="priority-list">${[...pending,...tasks.filter(r=>r.status==='completed')].map(row).join('')||empty('No tasks today.')}</div>`,'<button class="link" data-add="task">+ Task</button>')}${panel('Focus timer',`<div class="today-focus"><output id="focus-clock">25:00</output><div><button data-focus="25">25 min</button> <button data-focus="50">50 min</button> <button data-focus="0">Reset</button></div></div>`)}</div>
 <div class="split">${panel('Needs attention',attention.map(row).join('')||empty('No due reminders.'))}${panel('Habits',`<div class="habit-tiles">${habits.map(row).join('')||empty('No habits scheduled today.')}</div>`,'<button class="link" data-nav="Habits">Manage &rarr;</button>')}</div>
 <div class="split">${panel('How are you feeling?',`<div class="today-moods">${['Rough','Low','Okay','Good','Great'].map(m=>`<button data-mood="${m}">${m}</button>`).join('')}</div>`,'<button class="link" data-nav="Journal">Journal &rarr;</button>')}${panel('Tasks completed in 7 days',`${weekly}`)}</div></div>
 <aside class="today-rail agenda-right">${notePanel}${summary}${dayReview?.day?panel('Day review',`<div id="live-day-review">${reviewSummary()}</div>`):''}${panel('Tomorrow',timeline(next))}${chatPanel}</aside></div>`
}
function dayMinute(value){
 if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value||''))return null;
 const [hour,minute]=value.split(':').map(Number);return hour*60+minute
}
let focusEnd=0, focusDuration=25;
function showFocus(){const el=$('#focus-clock');if(!el)return;const seconds=focusEnd?Math.max(0,Math.ceil((focusEnd-Date.now())/1000)):1500;if(focusEnd&&seconds===0){focusEnd=0;void api('/entries','POST',{kind:'wellness',title:'Focus session',day:today(),status:'completed',details:{metric:'focus',amount:focusDuration,unit:'min'}}).then(load).then(()=>{if(page==='Today')render()}).catch(e=>toast(e.message))}el.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
setInterval(showFocus,250);
function bindToday(){
 $('#fast-task').onsubmit=async e=>{
  e.preventDefault()
  const form=e.target,title=form.querySelector('input').value.trim()
  if(!title)return
  form.querySelector('button').disabled=true
  try{await api('/entries','POST',{kind:'task',title,day:today(),status:'pending',details:{}});await load();render()}
  catch(error){toast(error.message)}finally{form.querySelector('button').disabled=false}
 }
 async function record(kind,title,details){try{await api('/entries','POST',{kind,title,details,day:today(),status:'completed'});await load();render();toast('Saved')}catch(e){toast(e.message)}}
 const composer=$('#today-chat');
 if(composer)composer.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const message=String(new FormData(composer).get('message')).trim();if(!message)return;
  const submit=composer.querySelector('button');submit.disabled=true;busy=true;
  try{await api('/chat','POST',{message});helperChat=await api('/chat/history')}
  catch(error){toast(error.message)}
  finally{busy=false;render()}
 };
 const close=$('#close-day');if(close)close.onclick=()=>{
  const dialog=$('#editor'), tasks=by('task',today()), habits=by('habit',today());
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
 quickLog('#today-steps','Steps logged',{amount:1000,unit:'steps',metric:'steps'},'.step-fill i','width',8000);
 const note=$('#day-note');if(note)note.onsubmit=e=>{e.preventDefault();const value=String(new FormData(note).get('note')).trim();if(value)void record('note',value.slice(0,100),{notes:value})};
 document.querySelectorAll('[data-mood]').forEach(button=>button.onclick=()=>record('journal','Mood check-in',{mood:button.dataset.mood}));
 document.querySelectorAll('[data-focus]').forEach(button=>button.onclick=()=>{const minutes=Number(button.dataset.focus);focusDuration=minutes||25;focusEnd=minutes?Date.now()+minutes*60000:0;showFocus()});showFocus()
}

function taskPage(){let all=by('task'),items=all.filter(x=>taskFilter==='all'||x.status===taskFilter);let groups=taskFilter==='all'?['pending','in_progress','completed']:[taskFilter];return heading('PRODUCTIVITY','Tasks','Make progress one task at a time.','<button class="primary" data-add="task">＋ New task</button>')+`<div class="summary-panel"><div><span>Task completion</span><h2>${progress(all)}%</h2>${bar(progress(all))}</div><div><span>Pending</span><h2>${all.filter(x=>x.status==='pending').length}</h2></div><div><span>In progress</span><h2>${all.filter(x=>x.status==='in_progress').length}</h2></div><div><span>Completed</span><h2>${countDone(all)}</h2></div></div><div class="filters">${['all','pending','in_progress','completed'].map(v=>`<button class="${taskFilter===v?'selected':''}" data-filter="${v}">${v.replace('_',' ')}</button>`).join('')}</div>${groups.map(s=>panel(s==='in_progress'?'In progress':s[0].toUpperCase()+s.slice(1),items.filter(x=>x.status===s).map(row).join('')||empty('No tasks in this group.'))).join('')}`}
function plannerCommand(mode){
 const dialog=$('#editor'),adding=mode==='add';
 const kinds=['task','event','habit','workout','expense','book','goal','journal','note'];
 dialog.innerHTML=`<section class="planner-dialog"><header><h2>${adding?'Quick add':'Search planner'}</h2><button class="secondary" id="command-close">Close</button></header>
 <form id="command-form">${adding?`<label>Record type<select name="kind">${kinds.map(k=>`<option value="${k}">${config[k][0]}</option>`).join('')}</select></label>`:''}
 <label>${adding?'Title':'Search pages and records'}<input name="query" required maxlength="160" autocomplete="off" placeholder="${adding?'Pick up groceries':'Search calendar, tasks, notes?'}"></label>
 ${adding?`<label>Date<input name="day" type="date" value="${page==='Calendar'?selectedDay:today()}" required></label><label>Time<input name="time" type="time"></label><button class="primary">Add record</button>`:''}</form><div id="command-results"></div><p id="command-error" role="alert"></p></section>`;
 dialog.showModal();$('#command-close').onclick=()=>dialog.close();
 const form=$('#command-form'),query=form.elements.query;query.focus();
 function results(){
  const q=query.value.trim().toLowerCase(),destinations=[...pages,...Object.values(collections).flatMap(sections=>Object.keys(sections).map(label=>[label]))].filter(([name])=>name.toLowerCase().includes(q)).map(([name])=>({label:name,open:()=>{dialog.close();navigate(name)}}));
  const records=q?data.filter(r=>[r.title,r.details.notes,r.details.category].some(value=>String(value||'').toLowerCase().includes(q))).slice(0,12).map(r=>({label:r.title+' ? '+r.day,open:()=>{dialog.close();editor(r.kind,r)}})):[];
  const matches=[...destinations,...records];$('#command-results').innerHTML=matches.length?matches.map((m,i)=>`<button class="command-result" data-result="${i}">${esc(m.label)} <span>?</span></button>`).join(''):empty('No matching pages or records.');
  dialog.querySelectorAll('[data-result]').forEach(button=>button.onclick=matches[Number(button.dataset.result)].open);
 }
 if(!adding){query.oninput=results;results()}
 form.onsubmit=async e=>{
  e.preventDefault();if(!adding){$('#command-results button')?.click();return}
  const f=new FormData(form), title=String(f.get('query')).trim();if(!title)return;
  const submit=form.querySelector('button');submit.disabled=true;
  try{const kind=String(f.get('kind')),time=String(f.get('time')||'');await api('/entries','POST',{kind,title,day:f.get('day'),details:{...(time?{time}:{}),...(kind==='note'?{notes:title}:{})}});await load();dialog.close();render();toast('Added '+title)}
  catch(error){$('#command-error').textContent=error.message;submit.disabled=false}
 };
}
document.addEventListener('keydown',event=>{
 if(!me||$('#editor').open||event.target.closest('input,textarea,select,[contenteditable]'))return;
 const key=event.key.toLowerCase();
 if((event.ctrlKey||event.metaKey)&&key==='k'||key==='/'&&!event.ctrlKey&&!event.metaKey){event.preventDefault();plannerCommand('search')}
 else if(key==='n'&&!event.ctrlKey&&!event.metaKey&&!event.altKey){event.preventDefault();plannerCommand('add')}
});
function weeklyReview(){
 const dialog=$('#editor'),start=new Date();start.setDate(start.getDate()-6);
 const recent=data.filter(r=>r.day>=localDate(start)&&r.day<=today()),complete=recent.filter(r=>r.status==='completed');
 const names=['Numbers','Habits','Highlights','Goals','Next week'];
 let step=0;const journal={highlights:'',next:''};
 function draw(){
  const bodies=[
   `<div class="month-summary"><div><strong>${complete.filter(r=>r.kind==='task').length}</strong>Tasks done</div><div><strong>${complete.filter(r=>r.details.metric==='focus').reduce((n,r)=>n+(Number(r.details.amount)||0),0)}</strong>Focus minutes</div></div>`,
   `<p>${complete.filter(r=>r.kind==='habit').length} completed habit records in the last seven days.</p>`,
   `<label>What went well?<textarea id="review-input" rows="5" maxlength="1500">${esc(journal.highlights)}</textarea></label>`,
   by('goal').map(r=>`<div class="review-goal"><strong>${esc(r.title)}</strong><span>${Number(r.details.progress)||0}%</span>${bar(r.details.progress)}</div>`).join('')||empty('No goals recorded.'),
   `<label>What matters next week?<textarea id="review-input" rows="5" maxlength="1500">${esc(journal.next)}</textarea></label>`
  ];
  dialog.innerHTML=`<section class="planner-dialog review-dialog"><header><div><small>Weekly review &middot; ${step+1} of 5</small><h2>${names[step]}</h2></div><button class="secondary" id="review-close">Close</button></header><div class="review-tabs">${names.map((name,i)=>`<span ${i===step?'aria-current="step"':''}>${name}</span>`).join('')}</div><div class="review-body">${bodies[step]}</div><p id="review-error" role="alert"></p><footer><button class="secondary" id="review-back" ${step===0?'disabled':''}>Back</button><button class="primary" id="review-next">${step===4?'Save review':'Next'}</button></footer></section>`;
  const input=$('#review-input');if(input)input.oninput=()=>journal[step===2?'highlights':'next']=input.value;
  $('#review-close').onclick=()=>dialog.close();$('#review-back').onclick=()=>{if(step>0){step--;draw()}};
  $('#review-next').onclick=async e=>{if(step<4){step++;draw();return}const button=e.currentTarget;button.disabled=true;
   try{await api('/entries','POST',{kind:'journal',title:'Weekly review',day:today(),status:'completed',details:{notes:'Highlights\n'+journal.highlights+'\n\nNext week\n'+journal.next}});await load();dialog.close();toast('Weekly review saved to Journal')}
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
 const controls=`<div class="cal-controls"><button class="secondary" id="week-toggle">${weekMode?'Month':'Week'}</button><button class="secondary" id="jump-today">Today</button><button class="primary" id="open-review">Weekly review</button><button class="secondary" data-add="event">+ Event</button></div>`;
 const days=Array.from({length:weekMode?7:Math.ceil((offset+max)/7)*7},(_,i)=>{let d=weekMode?new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+i):new Date(y,m,i-offset+1),key=localDate(d),items=data.filter(x=>onCalendar(x)&&x.day===key);return `<button class="day-cell ${d.getMonth()!==m?'other':''} ${key===selectedDay?'selected':''} ${key===today()?'today':''}" data-day="${key}"><b>${d.getDate()}</b>${items.slice(0,weekMode?items.length:2).map(e=>`<span class="cal-event" data-kind="${esc(e.kind)}" draggable="true" data-drag="${esc(e.id)}">${esc(e.details.time||"")} ${esc(e.title)}</span>`).join('')}${!weekMode&&items.length>2?'<small>+'+(items.length-2)+'</small>':''}</button>`}).join('');return heading('CALENDAR','Every date, one place.','Select a date or drag an activity to reschedule it.',controls)+panel(month.toLocaleDateString('en-IN',{month:'long',year:'numeric'}),`<div class="tray"><b>To schedule</b> &middot; Drag to a day or tap to edit<div>${by('task').filter(r=>r.status!=='completed'&&!r.details.time).slice(0,10).map(r=>`<button draggable="true" data-drag="${esc(r.id)}">&#8942; ${esc(r.title)}</button>`).join('')||'<button data-add="task">+ Add task</button>'}</div></div><div class="calendar-head">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<span>'+d+'</span>').join('')}</div><div class="calendar-grid">${days}</div>`,'<div class="cal-controls"><button class="secondary small" id="prev">‹</button><button class="secondary small" id="next">›</button></div>')+panel('Schedule · '+fmtDate(selectedDay),timeline(data.filter(x=>onCalendar(x)&&x.day===selectedDay))) + `<div class="split">${panel('Coming up',timeline(data.filter(x=>onCalendar(x)&&x.day>selectedDay&&x.status!=='completed').sort((a,b)=>a.day.localeCompare(b.day)).slice(0,8), true))}${panel('Month at a glance',`<div class="month-summary">${['event','task','workout','bill'].map(kind=>`<div><strong>${data.filter(x=>x.kind===kind&&x.day.slice(0,7)===localDate(first).slice(0,7)).length}</strong><span>${kind}</span></div>`).join('')}</div>` )}</div>`}
function onCalendar(entry){return ['task','event','workout','sport','bill','trip','person'].includes(entry.kind)}

function cardEntry(x){let d=x.details||{},n=d.progress??(d.target?Math.round(Number(d.amount||0)/Number(d.target)*100):null);return `<article class="module-card"><div class="module-top"><span class="module-symbol">${pages.find(p=>p[2]===x.kind)?.[1]||'✦'}</span><button class="plain" data-edit="${esc(x.id)}" title="Edit item">···</button></div><h3>${esc(x.title)}</h3>${(d.pdf_attachment||d.photo_attachment)?`<a href="/api/journal/${encodeURIComponent(x.id)}/pdf">Download ${d.photo_attachment?'photo':'PDF'}</a>`:""}<p class="muted">${esc(d.notes||d.category||fmtDate(x.day))}</p>${d.amount!==undefined?`<h2>${x.kind==='expense'||x.kind==='saving'?money(d.amount):esc(d.amount)+' '+esc(d.unit||'')}${d.target?'<small> / '+esc(d.target)+'</small>':''}</h2>`:''}${n!==null?`<div class="metric-line"><span>Progress</span><b>${Math.round(n)}%</b></div>${bar(n)}`:''}${d.duration?`<span class="tiny">${esc(d.duration)} minutes ${esc(d.time||'')}</span>`:''}${d.sets?`<span class="tiny">${esc(d.sets)} sets · ${esc(d.reps||'—')} reps · ${esc(d.weight||'—')} kg</span>`:''}${d.mood?`<span class="status completed">${esc(d.mood)}</span>`:''}<div class="module-foot"><span class="status ${x.status}">${x.status.replace('_',' ')}</span><button class="secondary small" data-check="${esc(x.id)}">${x.status==='completed'?'Reopen':'✓ Complete'}</button></div></article>`}
function metricIcon(label){
 const paths={Water:'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z',Steps:'M4 11Q1 2 7 2Q11 2 9 11ZM5 14h4q0 5-4 0ZM15 16Q13 7 17 7Q23 7 20 16ZM15 19h4q-4 6-4 0Z',Reading:'M3 4L12 6L21 4V19L12 21L3 19ZM12 6V21','Bills due':'M3 5H20V20H3ZM20 10H14V15H20','Coming up':'M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7'}
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="${paths[label]}"/></svg>`
}
function landscape(){
 return `<svg class="valley" viewBox="0 0 860 360" preserveAspectRatio="none" aria-hidden="true">
 <path fill="#ffcf5f" d="M0 159Q165 146 261 163T460 159T860 148V360H0Z"/>
 <path fill="#82d88e" d="M0 199Q82 232 218 202T403 213T584 209T860 224V360H0Z"/>
 <path fill="#26b79c" d="M0 256Q197 236 325 253T617 246T860 254V360H0Z"/>
 <path fill="#248fd6" d="M0 283Q125 302 225 287T445 291T694 289T860 294V360H0Z"/>
 <path fill="#3c4ec9" d="M0 330Q250 319 407 330T860 324V360H0Z"/>
 ${[95,165,223,360,422,493,557,636,779,835].map((x,i)=>`<g transform="translate(${x} ${[292,240,287,294,247][i%5]})"><path stroke="#795740" stroke-width="3" d="M0 4V-17"/>${i%2?`<path fill="${i%3?'#ef6477':'#0d9971'}" d="M-10 -6L0 -34L10 -6Z"/>`:`<ellipse fill="${['#ffae28','#8557ef','#fb89bc'][i%3]}" cy="-16" rx="10" ry="15"/>`}</g>`).join('')}</svg>`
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
function modulePage(kind){let list=by(kind),label=config[kind][1],descs={habit:'Build routines that last.',workout:'Track sessions and keep moving.',sport:'Make time for play.',wellness:'Track your own wellness metrics.',goal:'Small milestones, meaningful growth.',book:'Keep learning, a page at a time.',journal:'A space to slow down and reflect.',person:'Stay connected to the people who matter.',vision:'Keep your aspirations in sight.'};return heading(kind==='goal'?'PLANS':kind==='wellness'?'HEALTH':'LIFE MODULE',kind==='goal'?'Your year, step by step':kind==='wellness'?'Look after you, today':label,descs[kind]||'Keep track of what matters.',`<button class="primary" data-add="${kind}">＋ Add ${config[kind][0].toLowerCase()}</button>`)+ illustratedCollection(kind,list)+ (kind==='habit'?panel('Today',by('habit',today()).map(row).join('')||empty()):'')+ `<div class="module-grid">${list.map(cardEntry).join('')||empty()}</div>`}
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
function reminderPanel(){
 clearTimeout(reminderTimer)
 if(!me)return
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
  const hide=()=>{card.remove();clearTimeout(reminderTimer);reminderTimer=setTimeout(next,240000)}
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
 reminderTimer=setTimeout(next,reminderIndex?45000:6000)
}
function wrapped(){let days=Array.from({length:7},(_,i)=>{let d=new Date();d.setDate(d.getDate()-6+i);return localDate(d)});let week=data.filter(x=>days.includes(x.day)),tasks=week.filter(x=>x.kind==='task'),h=week.filter(x=>x.kind==='habit'),w=week.filter(x=>x.kind==='workout'),vals=days.map(d=>countDone(by('task',d))),max=Math.max(1,...vals);return heading('YOUR STORY','Life Wrapped','Seven days of small wins and meaningful progress.')+`<section class="wrapped-hero"><div class="eyebrow">LAST 7 DAYS</div><h1>${countDone(tasks)}<br><span>tasks completed.</span></h1><p>Every action is a step forward.</p></section><div class="summary-panel"><div><span>Task completion</span><h2>${progress(tasks)}%</h2></div><div><span>Habits done</span><h2>${countDone(h)}</h2></div><div><span>Workouts done</span><h2>${countDone(w)}</h2></div></div>`+panel('Monthly badges',`<p class="muted">Based on completed tasks, habits, workouts, sports, goals and events. Gold starts at 85% and Silver at 65%.</p><div class="monthly-badges">${monthlyReport().map(r=>`<article data-medal="${r.badge}"><strong>${r.badge}</strong><span>${r.month}</span><small>${r.completed} / ${r.planned} complete</small></article>`).join('')}</div>`,'<button class="primary" data-report>Export report (CSV)</button>')+panel('Completed tasks by day',`<div class="chart">${days.map((d,i)=>`<div><b>${vals[i]}</b><div class="chart-track"><i style="height:${vals[i]/max*100}%"></i></div><span>${fmtDate(d)}</span></div>`).join('')}</div>`)+panel('Weekly reflection','<p class="muted">Review what worked, what was hard, and what to prioritize next week.</p><button class="primary" data-nav="AI Agent">Ask the reflection agent</button>')}
function mountAgent(){
 const dialog=document.createElement('dialog')
 dialog.id='agent-popup'
 dialog.classList.toggle('expanded',agentExpanded)
 dialog.setAttribute('aria-label','Life agent')
 dialog.innerHTML=`<div class="agent-window-controls"><div class="agent-window-title"><span aria-hidden="true">&#10022;</span><h2>Life agent</h2></div><button type="button" class="secondary" id="agent-expand">${agentExpanded?'Restore size':'Full screen'}</button><button type="button" class="secondary" id="agent-close" aria-label="Close agent" autofocus>&#215;</button></div>`+agentPage()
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
  document.querySelector('header [data-nav="AI Agent"]')?.focus()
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
 return `<div class="agent-conversation">`+`<div id="messages" aria-live="polite">${chat.length?chat.map(x=>`<div class="bubble ${x.role}"><small>${x.role==='user'?'YOU':esc(x.provider||'AGENT').toUpperCase()}</small><p>${esc(x.text)}</p></div>`).join(''):'<div class="agent-intro"><span class="big-icon">✧</span><h2>What should we plan?</h2><p class="muted">Try “add task Practice system design” or “help plan tomorrow”.</p></div>'}</div>${proposal?`<div class="proposal"><b>Review proposed changes</b>${periodPicker()}${visibleActions().map((e,i)=>`<small>${esc(e.details?.source_section||"")} &middot; ${esc(e.kind)} ${esc(sessionSummary(e.details))}</small><label>Title<input id="proposal-title-${i}" value="${esc(e.title)}" maxlength="160"></label><label>Date<input type="date" id="proposal-day-${i}" value="${esc(e.day)}"></label><label>Time<input type="time" id="proposal-time-${i}" value="${esc(e.details?.time||"")}"></label>`).join('')}<button class="primary" id="approve" ${visibleActions().length?"":"disabled"}>Approve & save</button> <button class="secondary" id="dismiss">Dismiss</button></div>`:''}`+`</div>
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

function workspaceContent(){
 const content=pageContent();
 if(page==='Today')return content;
 const now=new Date();
 const upcoming=data.filter(r=>onCalendar(r)&&r.status!=='completed'&&r.day>=today()).sort((a,b)=>(a.day+(a.details.time||'99')).localeCompare(b.day+(b.details.time||'99'))).filter(r=>r.day!==today()||!r.details.time||dayMinute(r.details.time)+Number(r.details.duration||30)>now.getHours()*60+now.getMinutes()).slice(0,4);
 const notes=by('note').slice(-5).reverse().map(r=>`<button class="rail-note" data-edit="${esc(r.id)}">${esc(r.details.notes||r.title)}</button>`).join('');
 return `<div class="studio-layout"><div class="studio-body">${content}</div><div class="studio-side">${panel('Coming up next',timeline(upcoming,true))}${panel('Day notes',notes+`<form id="rail-form"><input name="note" required maxlength="160" placeholder="Jot a note" aria-label="Day note"><button class="primary">Save</button></form>`)}</div></div>`;
}
function bindWorkspace(){
 reminderPanel()
 document.querySelectorAll('[data-report]').forEach(button=>button.onclick=exportReport)
 const reset=$('#reset-planner')
 if(reset)reset.onclick=()=>confirmDeletion(null)


 const upload=$('#doc-plan')
 if(upload)upload.onsubmit=async event=>{
  event.preventDefault()
  const file=upload.elements.file.files[0]
  if(!file)return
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
   upload.reset()
   const attach=$('#agent-attach')
   if(attach)attach.disabled=Boolean(proposal)||busy
   const status=$('#agent-voice-status')
   if(status?.textContent.startsWith('Importing '))status.textContent=''
  }
 }

 bindHealth({data,api,load,render,today,toast})
 const night=$('#night-theme');
 syncTheme()
 night.onclick=()=>{
  localStorage.setItem('planner-theme',document.body.classList.contains('night-view')?'light':'night')
  syncTheme()
 }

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
 const links=[['Footsteps','steps'],['Water','water'],['Gym','gym'],['Sports','sports'],['Wellness history','wellness-history']]
 const shortcuts=links.map(([label,id])=>`<a class="secondary" href="#fitness-${id}">${label}</a>`).join(' ')
 const history=(kind)=>by(kind).map(cardEntry).join('')||empty('No entries yet.')
 return heading('HEALTH','Health & Fitness','', '<button class="primary" data-add="wellness">+ Wellness metric</button>')+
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
function pageContent(){if(Object.hasOwn(collections,page))return collectionPage();if(page==='Today')return dashboard();if(page==='Tasks')return taskPage();if(page==='Calendar')return cal();if(page==='Money')return finance();if(page==='Wrapped')return wrapped();if(page==='Settings')return heading('ACCOUNT','Settings','Manage your personal workspace.')+panel('Your account',`<p><b>${esc(me.name)}</b></p><p class="muted">${me.demo?'Demo account':esc(me.email)}</p><button class="secondary" id="export">Export planner JSON</button> <button class="secondary" data-report>Export report (CSV)</button> <button class="danger" id="reset-planner">Delete all planner data</button><button class="secondary" id="logout2">Sign out</button>`)+panel('Display','<p>Dashboard follows your device time by default. Use the dashboard time controls to preview the four phases.</p>');let kind=pages.find(p=>p[0]===page)?.[2];return modulePage(kind)}
function editor(kind,x){let d=x?.details||{},fields={task:['time','category','priority','notes'],event:['time','duration','category','notes'],habit:['category','notes'],workout:['time','duration','sets','reps','weight','notes'],sport:['time','duration','notes'],wellness:['amount','target','unit','notes'],goal:['progress','category','notes'],expense:['amount','category','notes'],saving:['amount','target','notes'],book:['progress','notes'],journal:['mood','notes'],person:['notes'],vision:['category','notes'],trip:['destination','notes'],income:['amount','category','notes'],budget:['amount','category','notes'],bill:['amount','category','notes'],subscription:['amount','category','notes'],preference:['notes'],note:['notes']}[kind];let labels={sets:'Sets',reps:'Repetitions',weight:'Weight (kg)',amount:'Amount',target:'Target',progress:'Progress (%)',duration:'Duration (minutes)',time:'Time',category:'Category',priority:'Priority',notes:'Notes',mood:'Mood',unit:'Unit'};let dialog=$('#editor');dialog.innerHTML=`<form id="entry-form"><div class="panel-head"><h2>${x?'Edit':'New'} ${config[kind][0]}</h2><button type="button" class="plain" id="closeDlg">✕</button></div><label>Title<input required name="title" maxlength="160" value="${esc(x?.title||'')}"></label><div class="form-grid"><label>Date<input type="date" name="day" required value="${esc(x?.day||(page==='Calendar'?selectedDay:today()))}"></label><label>Status<select name="status">${['pending','in_progress','completed'].map(s=>`<option value="${s}" ${x?.status===s?'selected':''}>${s.replace('_',' ')}</option>`).join('')}</select></label></div>${fields.map(f=>`<label>${labels[f]}${f==='notes'?'<textarea name="notes" rows="3">'+esc(d[f]||'')+'</textarea>':`<input name="${f}" type="${['amount','target','duration','progress','sets','reps','weight'].includes(f)?'number':f==='time'?'time':'text'}" ${['amount','target','duration','progress','sets','reps','weight'].includes(f)?'min="0" step="any"':''} ${f==='progress'?'max="100"':''} value="${esc(d[f]??'')}">`}</label>`).join('')}${kind==='workout'?targetFields(d,x?.title||''):''}<div class="dialog-actions"><button class="primary" type="submit">Save</button>${x?'<button class="danger" type="button" id="deleteEntry">Delete</button>':''}</div></form>`;dialog.showModal();$('#closeDlg').onclick=()=>dialog.close();$('#entry-form').onsubmit=async e=>{e.preventDefault();let form=Object.fromEntries(new FormData(e.target));let details={...d};if(kind==='workout')details.targets=new FormData(e.target).getAll('muscle');fields.forEach(f=>{if(form[f]==='')delete details[f];else details[f]=['amount','target','duration','progress','sets','reps','weight'].includes(f)?Number(form[f]):form[f]});try{await api('/entries'+(x?'/'+x.id:''),x?'PUT':'POST',{kind,title:form.title,day:form.day,status:form.status,details});dialog.close();await load();render();toast('Saved')}catch(e){toast(e.message)}};if(x)$('#deleteEntry').onclick=()=>confirmDeletion(x)}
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
    data=[];chat=[];helperChat=[];dayReview=null;proposal=null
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

async function toggle(id,el){let x=data.find(y=>y.id===id);if(!x)return;let status=x.status==='completed'?'pending':'completed';if(status==='completed'){let row=el.closest('.entry,.module-card');row?.classList.add('completing');el.classList.add('checked');if(el.classList.contains('check'))el.textContent='✓'}try{await api('/entries/'+id,'PUT',{...x,status});await new Promise(r=>setTimeout(r,330));await load();render();toast(status==='completed'?'Nice work! Completed.':'Reopened')}catch(e){render();toast(e.message)}}
function bind(){document.querySelectorAll('[data-nav]').forEach(el=>el.onclick=()=>navigate(el.dataset.nav));document.querySelectorAll('[data-add]').forEach(el=>el.onclick=()=>editor(el.dataset.add));document.querySelectorAll('[data-edit]').forEach(el=>el.onclick=()=>{let x=data.find(y=>y.id===el.dataset.edit);editor(x.kind,x)});document.querySelectorAll('[data-check]').forEach(el=>el.onclick=()=>toggle(el.dataset.check,el));document.querySelectorAll('.hero button[data-phase]').forEach(el=>el.onclick=()=>{autoPlay=false;clearInterval(autoTimer);phaseOverride=el.dataset.phase==='live'?null:Number(el.dataset.phase);updateHero()});document.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{taskFilter=el.dataset.filter;render()});document.querySelectorAll('[data-drag]').forEach(el=>{el.ondragstart=e=>{e.dataTransfer.setData('text/plain',el.dataset.drag);e.dataTransfer.effectAllowed='move'};el.onclick=e=>{e.stopPropagation();let x=data.find(y=>y.id===el.dataset.drag);if(x)editor(x.kind,x)}});document.querySelectorAll('[data-day]').forEach(el=>{el.onclick=()=>{selectedDay=el.dataset.day;render()};el.ondragover=e=>{e.preventDefault();el.classList.add('drop-target')};el.ondragleave=()=>el.classList.remove('drop-target');el.ondrop=async e=>{e.preventDefault();let x=data.find(y=>y.id===e.dataTransfer.getData('text/plain'));if(!x)return;try{await api('/entries/'+x.id,'PUT',{...x,day:el.dataset.day});await load();render();toast('Rescheduled')}catch(err){toast(err.message)}}});if($('#prev'))$('#prev').onclick=()=>{moveCalendar(-1)};if($('#next'))$('#next').onclick=()=>{moveCalendar(1)};if($('#play'))$('#play').onclick=()=>{autoPlay=!autoPlay;clearInterval(autoTimer);if(autoPlay){phaseOverride=phase();autoTimer=setInterval(()=>{phaseOverride=(phase()+1)%4;updateHero()},2600)}updateHero()};$('#quickAdd').onclick=()=>plannerCommand('add');$('#searchPlanner').onclick=()=>plannerCommand('search');const review=$('#open-review');if(review)review.onclick=()=>weeklyReview();$('#menuToggle').onclick=()=>document.querySelector('.shell').classList.toggle('menu-open');let logout=async()=>{await api('/logout','POST');me=null;agentOpen=false;data=[];chat=[];helperChat=[];dayReview=null;proposal=null;autoPlay=false;clearInterval(autoTimer);auth()};$('#logout').onclick=logout;if($('#logout2'))$('#logout2').onclick=logout;if($('#export'))$('#export').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='life-wrapped-export.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};if($('#agent-form'))$('#agent-form').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target),msg=f.get('message');chat.push({role:'user',text:msg});busy=true;proposal=null;render();try{let r=await api('/agent','POST',{message:msg,provider:f.get('provider'),timezone_offset:timezoneOffset(),share_journal:f.has('journal')});chat.push({role:'agent',text:r.reply,provider:r.provider});if(r.proposal_id)proposal=r}catch(err){chat.push({role:'agent',text:err.message,provider:'error'})}busy=false;render()};if($('#import-period'))$('#import-period').onchange=e=>{proposal.period=e.target.value;render();$('#import-period')?.focus()};if($('#approve'))$('#approve').onclick=async()=>{try{await api('/agent/apply/'+proposal.proposal_id+(proposal.import_windows?'?period='+encodeURIComponent(proposal.period||'week'):''),'POST',visibleActions().map((entry,i)=>({...entry,title:$('#proposal-title-'+i).value,day:$('#proposal-day-'+i).value,details:{...entry.details,time:$('#proposal-time-'+i).value}})));proposal=null;await load();render();toast('Approved tasks saved')}catch(e){toast(e.message)}};if($('#dismiss'))$('#dismiss').onclick=async()=>{try{await api('/agent/reject/'+proposal.proposal_id,'POST');proposal=null;render()}catch(e){toast(e.message)}}}
function syncTheme(){
 const preference=localStorage.getItem('planner-theme')
 const dark=preference?preference==='night':phase()===3
 document.body.classList.toggle('night-view',dark)
 const toggle=$('#night-theme')
 if(toggle){
  toggle.setAttribute('aria-pressed',String(dark))
  toggle.title=dark?'Switch to light theme':'Switch to dark theme'
 }
}
function updateHero(){syncTheme();document.body.dataset.phase=phNames[phase()].toLowerCase();let h=$('.hero');if(!h)return;h.dataset.heroPhase=phase();h.querySelector('.hero-copy h1').innerHTML='Good '+['morning','afternoon','evening','night'][phase()]+',<br>'+esc(me.name.split(' ')[0])+'.';h.querySelector('.hero-copy p').textContent=phaseMotivation[phase()];h.querySelector('.hero-clock span').textContent=phaseOverride==null?new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}):['07:00','12:30','18:00','22:00'][phase()];h.querySelector('.hero-clock small').textContent=phaseOverride==null?'LIVE CLOCK':'TIME PREVIEW';h.querySelectorAll('[data-phase]').forEach(el=>el.classList.toggle('sel',Number(el.dataset.phase)===phase()));$('#play').textContent=autoPlay?'Ⅱ':'▶'}
setInterval(()=>{if(me&&phaseOverride==null)updateHero()},1000);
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