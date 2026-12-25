const $=id=>document.getElementById(id)
const map=L.map('map').setView([-34.06,18.48],10)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map)
const layer=L.layerGroup().addTo(map)
const places={
'cape town airport':[-33.97,18.597],airport:[-33.97,18.597],'cape town':[-33.925,18.424],cbd:[-33.925,18.424],
'sea point':[-33.917,18.388],'cape point':[-34.353,18.49],'boulders beach':[-34.197,18.45],
waterfront:[-33.904,18.421],cticc:[-33.915,18.425],stellenbosch:[-33.936,18.86],franschhoek:[-33.91,19.12],
paarl:[-33.735,18.96],constantia:[-34.025,18.44],'camps bay':[-33.95,18.378],'hout bay':[-34.043,18.35],
'chapmans peak':[-34.088,18.359],'kalk bay':[-34.128,18.449],'simons town':[-34.193,18.43],muizenberg:[-34.108,18.47],
'table mountain':[-33.949,18.403],kirstenbosch:[-33.988,18.431],'green point':[-33.908,18.405],clifton:[-33.94,18.377]
}
const business='Airport → CTICC → Waterfront → Airport', loop='Sea Point → Cape Point → Boulders Beach → Sea Point'
document.querySelectorAll('.preset').forEach((a,i)=>a.onclick=()=>{
 $('trip').value=[business,loop,loop,'Cape Town → Stellenbosch → Franschhoek → Cape Town',business][i]
 planRoute()
})
let version=0,estimate='',date=''
function clearRoute(){
 version++
 layer.clearLayers()
 estimate=''
 $('summary').textContent='0 km · 150 km included per day'
 $('result').textContent='Plan your route to check the stops.'
}
async function planRoute(){
 clearRoute()
 const current=version
 const names=$('trip').value.toLowerCase().replace(/['’]/g,'').match(new RegExp('\\b('+Object.keys(places).join('|')+')\\b','g'))||[]
 const points=names.map(n=>places[n])
 if(points.length<2||points.length>15){
 $('result').textContent='Enter 2–15 recognised stops, such as Sea Point and Waterfront. You can also send your plan directly for a manual quote.'
 return
 }
 points.forEach((p,i)=>L.circleMarker(p,{radius:7,color:'white',fillColor:'#2658ff',fillOpacity:1}).bindTooltip(names[i]).addTo(layer))
 map.fitBounds(points,{padding:[30,30],maxZoom:13})
 $('result').textContent='Checking road distances…'
 let km,minutes,path,rough=false
 try{
 const coords=points.map(([lat,lng])=>lng+','+lat).join(';')
 const response=await fetch('https://router.project-osrm.org/route/v1/driving/'+coords+'?overview=full&geometries=geojson',{signal:AbortSignal.timeout(6000)})
 const route=(await response.json()).routes[0]
 km=Math.ceil(route.distance/1000)
 minutes=route.duration/60
 path=route.geometry.coordinates.map(([lng,lat])=>[lat,lng])
 }catch{
 rough=true
 km=Math.ceil(points.slice(1).reduce((sum,p,i)=>sum+map.distance(points[i],p),0)*1.45/1000)
 minutes=km*1.5
 path=points
 }
 if(version!==current)return
 L.polyline(path,{color:'#3755fa',dashArray:rough?'6 8':null}).addTo(layer)
 const total=Math.round(minutes)+(points.length-2)*parseInt($('duration').value)
 estimate=(rough?'Rough estimate':'Road estimate')+' · '+km+' km · '+Math.floor(total/60)+' h '+total%60+' min'
 $('summary').textContent=estimate
 $('result').textContent='Matched stops only: '+names.join(' → ')+'. '+(rough?'Road routing unavailable. Dashed lines connect stops directly. Distance uses a 45% detour allowance. ':'')+(km>150?'Over 150 km. Ask for a quote.':'Within 150 km on this estimate.')+' Check your stops before sending.'
}
$('trip').oninput=clearRoute
$('plan').onclick=$('duration').onchange=planRoute
const today=new Date(new Date().toLocaleString('en-US',{timeZone:'Africa/Johannesburg'}))
let offset=0
function calendar(){
 const year=today.getFullYear(),month=today.getMonth()+offset
 $('title').textContent=new Date(year,month,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})
 $('prev').disabled=!offset
 const grid=$('calendar')
 grid.innerHTML='Mon Tue Wed Thu Fri Sat Sun'.split(' ').map(d=>'<span>'+d+'</span>').join('')
 for(let d=1;d<=new Date(year,month+1,0).getDate();d++){
 const day=new Date(year,month,d),label=day.toLocaleDateString('en-GB',{dateStyle:'long'})
 const button=document.createElement('button')
 button.textContent=d
 button.setAttribute('aria-label',label)
 if(d===1)button.style.gridColumnStart=(day.getDay()+6)%7+1
 button.disabled=!offset&&d<today.getDate()
 if(label===date)button.className='active'
 button.onclick=()=>{date=label;$('chosen').textContent='Request '+label;calendar()}
 grid.append(button)
 }
}
$('prev').onclick=()=>{offset--;calendar()}
$('next').onclick=()=>{offset++;calendar()}
calendar()
document.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 if(!date||!$('trip').value.trim()){
 $('status').textContent='Choose a date and enter your day plan first.'
 if(!date)$('calendar').scrollIntoView({block:'center'})
 else $('trip').focus()
 return
 }
 const message=['Hi QuattroCape, can you confirm availability and price?',date+' at '+$('time').value+' (Cape Town)', $('guest').value+' · '+$('phone').value,$('people').value+' guest(s)', $('trip').value,estimate||'Please check the route manually.', $('notes').value].join('\n')
 $('status').textContent='Send this request in WhatsApp to check availability. You can also copy it below.'
 $('draft').hidden=false
 $('draft').value=message
 window.open('https://wa.me/27846929334?text='+encodeURIComponent(message),'_blank','noopener')
}
