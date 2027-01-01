import {streets} from './streets.js'
// A private illustrated route sketch. Coordinates are percentages of the canvas.
export function tripMap({by,esc,editor,api,load,render,toast}){
 const trips=by('trip')
 const trip=trips.find(t=>t.id===sessionStorage.getItem('trip-open'))||trips[0]
 const group='trip-'+trip?.id
 const stops=trip?by('event').filter(s=>s.details.group===group):[]
 const days=[...new Set([trip?.day,...stops.map(s=>s.day)])].sort()
 const current=days.includes(sessionStorage.getItem(group))?sessionStorage.getItem(group):days[0]
 const items=stops.filter(s=>s.day===current).sort((a,b)=>(a.details.order??999)-(b.details.order??999)||String(a.details.time).localeCompare(String(b.details.time)))
 const coords=items.map((s,i)=>[s.details.pinX??(25+i*23%54),s.details.pinY??(68-i*21%51)])
 const street=trip&&sessionStorage.getItem(group+'-map')==='street'
 const html=`<section class="route-board">${street?`<div class="street-area">
 <form><input name="place" placeholder="City or public place" aria-label="Search OpenStreetMap" maxlength="150" required><button class="secondary">Find</button></form>
 <small>Search sends your query to OpenStreetMap.</small>
 <div class="street-canvas"></div>
 <select aria-label="Stop to place"><option value="">Choose a stop, then tap the map</option>${items.map((t,i)=>`<option value="${i}">${i+1}. ${esc(t.title)}</option>`).join('')}</select>
 <output></output></div>`:''}<div class="sketch-window" ${street?'hidden':''}><div class="sketch">
 <svg viewBox="0 0 500 470" preserveAspectRatio="none" aria-hidden="true">
 <rect width="500" height="470" fill="#edf0fc"/>
 <path d="M0 385Q190 336 330 229T500 134V470H0Z" fill="#54b9f1"/>
 <path stroke="white" fill="none" stroke-width="9" d="M-10 380Q200 333 325 228T510 126M50 0Q20 120 129 200T247 304M262 0Q196 133 266 290M0 94Q260 85 443 22M0 298Q105 327 385 150M0 213Q50 162 130 160T458 70M142 0L173 119Q196 178 76 352M319 0L346 133L384 197"/>
 <g fill="#8cdeb1"><rect x="49" y="10" width="70" height="55" rx="12"/><rect x="277" y="119" width="45" height="66" rx="12"/><rect x="22" y="221" width="64" height="49" rx="10"/></g>
 <path d="M270 389q15 -7 30 0t30 0m36 -62q15 -7 30 0t30 0" stroke="#c8edff" fill="none" stroke-width="3"/>
 <polyline fill="none" stroke="#3952ee" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>
 ${items.map((t,i)=>`<button class="map-pin" data-pin="${i}" aria-label="Move ${esc(t.title)}" title="Drag or use arrow keys">${i+1}<span>${esc(t.title)}</span></button>`).join('')}
 </div><div class="map-zoom"><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Recenter">◎</button></div><small>Route sketch · drag pins to arrange</small></div>
 <div class="route-card">${trip?`<select aria-label="Trip">${trips.map(t=>`<option value="${esc(t.id)}" ${t===trip?'selected':''}>${esc(t.title)}</option>`).join('')}</select>
 <button id="map-view" class="secondary">${street?'Offline sketch':'Street map (OpenStreetMap)'}</button>
 <div class="route-days">${days.map((day,i)=>`<button data-trip-date="${day}" aria-pressed="${day===current}">Day ${i+1}</button>`).join('')}</div><strong>${current}</strong>
 <div class="stop-list">${items.map((s,i)=>`<div data-stop="${i}" draggable="true"><small>${esc(s.details.time)}</small><b>${i+1}</b><button data-edit="${esc(s.id)}">${esc(s.title)}<small>${Number(s.details.duration)||30} min · ${esc(s.details.category)}</small></button><button data-up="${i}" aria-label="Move up" ${i?'':'disabled'}>↑</button></div>`).join('')}</div>
 <button id="add-stop" class="link">+ Add a place</button> ${items.length>2?'<button id="short-route" class="secondary">Shorten route</button>':''}<small>Stop order is independent of booking times.</small>`:'<h2>Where to next?</h2><p>Create a trip, then add stops and move them on your map.</p><button data-add="trip" class="primary">+ Add trip</button>'}</div></section>`
 return {html,bind(){
  const root=document.querySelector('.route-board'), canvas=root.querySelector('.sketch'),pins=[...canvas.querySelectorAll('.map-pin')]
  let zoom=1,x=0,y=0,drag=null
  function draw(){
   canvas.style.transform=`translate(${x}px,${y}px) scale(${zoom})`
   pins.forEach((b,i)=>{b.style.left=coords[i][0]+'%';b.style.top=coords[i][1]+'%';b.style.setProperty('--inverse',1/zoom)})
   canvas.querySelector('polyline').setAttribute('points',coords.map(([a,b])=>a*5+','+b*4.7).join(' '))
  }
  draw()
  root.querySelectorAll('.map-zoom button').forEach((b,i)=>b.onclick=()=>{zoom=i===2?1:Math.max(1,Math.min(3,zoom+(i?-.5:.5)));if(zoom===1)x=y=0;draw()})
  if(!trip)return
  root.querySelector('#map-view').onclick=()=>{
   sessionStorage.setItem(group+'-map',street?'sketch':'street')
   render()
  }
  const geoDistance=street?streets(root,items,update,toast):null
  root.querySelector('.route-card select').onchange=e=>{sessionStorage.setItem('trip-open',e.target.value);render()}
  root.querySelectorAll('[data-trip-date]').forEach(b=>b.onclick=()=>{sessionStorage.setItem(group,b.dataset.tripDate);render()})
  root.querySelector('#add-stop').onclick=()=>{
   const form=[...document.querySelectorAll('[data-tool-form]')].filter(f=>f.elements.transport)[trips.indexOf(trip)]
   form.elements.day.value=current;form.elements.title.focus()
  }
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
  async function update(i,info){
   const s=items[i],details={...s.details,...info}
   await api('/entries/'+s.id,'PUT',{...s,details})
   s.details=details
  }
  async function savePin(i){
   const [pinX,pinY]=coords[i]
   try{await update(i,{pinX,pinY})}catch(e){toast(e.message);render()}
  }
  canvas.onpointerdown=e=>{
   const pin=e.target.closest('[data-pin]')
   drag={i:pin?+pin.dataset.pin:-1,x:e.clientX,y:e.clientY,left:x,top:y}
   canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
   if(!drag)return
   const box=canvas.getBoundingClientRect()
   if(drag.i<0){
    x=clamp(drag.left+e.clientX-drag.x,-box.width*.42,box.width*.42)
    y=clamp(drag.top+e.clientY-drag.y,-box.height*.42,box.height*.42)
   }else coords[drag.i]=[clamp((e.clientX-box.left)*100/box.width,7,93),clamp((e.clientY-box.top)*100/box.height,10,89)]
   draw()
  }
  canvas.onpointerup=canvas.onpointercancel=()=>{if(drag&&drag.i>=0)savePin(drag.i);drag=null}
  pins.forEach((p,i)=>p.onkeydown=e=>{
   const key=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key)
   if(key<0)return
   e.preventDefault()
   const j=key>>1
   coords[i][j]=clamp(coords[i][j]+(key%2?2:-2),8,90);draw();savePin(i)
  })
  const order=items.map((_,i)=>i)
  async function reorder(ids){
   try{
    for(const [rank,i] of ids.entries())await update(i,{order:rank,pinX:coords[i][0],pinY:coords[i][1]})
    await load();render()
   }catch(e){toast(e.message);render()}
  }
  function move(from,to){
   const ids=order.slice()
   ids.splice(to,0,ids.splice(from,1)[0]);reorder(ids)
  }
  root.querySelectorAll('[data-stop]').forEach((el,i)=>{
   el.ondragstart=e=>e.dataTransfer.setData('application/x-stop',String(i))
   el.ondragover=e=>e.preventDefault()
   el.ondrop=e=>{e.preventDefault();const from=e.dataTransfer.getData('application/x-stop');if(from!=='')move(+from,i)}
   el.querySelector('[data-up]').onclick=()=>move(i,i-1)
  })
  const shorter=root.querySelector('#short-route')
  if(shorter)shorter.onclick=()=>{
   if(street&&items.some(t=>!Number.isFinite(t.details.latitude)||!Number.isFinite(t.details.longitude)))return toast('Place every stop on the map first.')
   const distance=geoDistance||((a,b)=>Math.hypot(coords[a][0]-coords[b][0],coords[a][1]-coords[b][1]))
   const cost=ids=>ids.slice(1).reduce((n,t,i)=>n+distance(ids[i],t),0)
   const ids=[0],rest=order.slice(1)
   while(rest.length){const last=ids.at(-1);rest.sort((a,b)=>distance(last,a)-distance(last,b));ids.push(rest.shift())}
   if(cost(ids)<cost(order))reorder(ids)
   else toast('No shorter order found from this starting point.')
  }
 }}
}
