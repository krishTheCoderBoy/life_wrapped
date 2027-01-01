let activeMap,lastQuery=0
const cache=new Map()
export function clearMap(){
 activeMap?.remove()
 activeMap=null
}
export function streets(root,items,update,toast){
 const L=window.L
 const area=root.querySelector('.street-area')
 const map=activeMap=L.map(area.querySelector('.street-canvas'),{worldCopyJump:true,zoomAnimation:!matchMedia('(prefers-reduced-motion:reduce)').matches}).setView([22,20],2)
 const notice=area.querySelector('output'),select=area.querySelector('select')
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'})
 tiles.once('tileerror',()=>notice.textContent='Some map tiles are unavailable. Try the offline sketch.').addTo(map)
 const path=L.polyline([],{color:'#4355ea',weight:4,dashArray:'7 8'}).addTo(map)
 const markers=[]
 const points=()=>markers.filter(Boolean).map(m=>m.getLatLng())
 function draw(){
  const pts=points()
  path.setLatLngs(pts)
  const km=pts.slice(1).reduce((n,p,i)=>n+p.distanceTo(pts[i])/1000,0)
  notice.textContent=pts.length+' of '+items.length+' placed'+(pts.length>1?' · '+km.toFixed(1)+' km straight line':'')
 }
 function place(i,point){
  if(markers[i])return markers[i].setLatLng(point)
  const caption=document.createElement('span')
  caption.textContent=items[i].title
  const marker=markers[i]=L.marker(point,{draggable:true,icon:L.divIcon({className:'street-dot',html:String(i+1),iconSize:[30,30]})}).bindTooltip(caption).addTo(map)
  marker.on('drag',draw).on('dragend',()=>save(i,marker.getLatLng()))
 }
 let busy=false
 async function save(i,p){
  if(busy||!items[i])return
  busy=true
  const latLng=p.wrap(),before=items[i].details
  markers.forEach(m=>m.dragging.disable())
  try{
   await update(i,{latitude:latLng.lat,longitude:latLng.lng})
   if(map!==activeMap)return
   place(i,latLng)
   const missing=items.findIndex((_,j)=>!markers[j])
   select.value=missing<0?'':String(missing)
   toast('Location saved')
  }catch(e){
   if(markers[i])place(i,[before.latitude,before.longitude])
   toast(e.message)
  }finally{
   busy=false
   if(map===activeMap){markers.forEach(m=>m.dragging.enable());draw()}
  }
 }
 items.forEach(({details:d},i)=>{
  if(Number.isFinite(d.latitude)&&Math.abs(d.latitude)<=90&&Number.isFinite(d.longitude)&&Math.abs(d.longitude)<=180)place(i,[d.latitude,d.longitude])
 })
 if(points().length)map.fitBounds(points(),{padding:[30,30],maxZoom:14})
 draw()
 map.on('click',e=>{if(select.value!=='')save(Number(select.value),e.latlng)})
 select.onchange=()=>{const m=markers[select.value];if(m)map.panTo(m.getLatLng())}
 const form=area.querySelector('form')
 form.onsubmit=async event=>{
  event.preventDefault()
  const q=form.elements.place.value.trim()
  if(!q)return
  form.querySelector('button').disabled=true
  try{
   if(!cache.has(q)){
    if(Date.now()-lastQuery<1100)return toast('Wait a second before searching again.')
    lastQuery=Date.now()
    const response=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(q),{referrerPolicy:'strict-origin-when-cross-origin'})
    if(!response.ok)throw Error('Place search unavailable. Pan or zoom to your destination.')
    cache.set(q,(await response.json())[0])
   }
   const hit=cache.get(q)
   if(!hit)return toast('No match. Include the city and country.')
   if(activeMap===map)map.setView([+hit.lat,+hit.lon],14)
  }catch(e){toast(e.message)}
  finally{form.querySelector('button').disabled=false}
 }
 return (a,b)=>markers[a].getLatLng().distanceTo(markers[b].getLatLng())
}
