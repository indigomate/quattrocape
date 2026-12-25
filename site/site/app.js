const $ = id => document.getElementById(id)
const ALLOWANCE_KM = 150

const placeData = [
  { id: 'airport', label: 'Cape Town Airport', aliases: ['cape town airport', 'airport', 'cpt'], point: [-33.97, 18.597] },
  { id: 'cbd', label: 'Cape Town CBD', aliases: ['cape town cbd', 'cbd', 'cape town city centre', 'cape town'], point: [-33.925, 18.424] },
  { id: 'sea-point', label: 'Sea Point', aliases: ['sea point'], point: [-33.917, 18.388] },
  { id: 'waterfront', label: 'V&A Waterfront', aliases: ['v&a waterfront', 'va waterfront', 'waterfront'], point: [-33.904, 18.421] },
  { id: 'cticc', label: 'CTICC', aliases: ['cticc', 'convention centre', 'cape town international convention centre'], point: [-33.915, 18.425] },
  { id: 'green-point', label: 'Green Point', aliases: ['green point'], point: [-33.908, 18.405] },
  { id: 'clifton', label: 'Clifton', aliases: ['clifton'], point: [-33.94, 18.377] },
  { id: 'camps-bay', label: 'Camps Bay', aliases: ['camps bay'], point: [-33.95, 18.378] },
  { id: 'hout-bay', label: 'Hout Bay', aliases: ['hout bay'], point: [-34.043, 18.35] },
  { id: 'chapmans-peak', label: 'Chapman’s Peak', aliases: ['chapmans peak', 'chapmans peak drive', 'chapman peak'], point: [-34.088, 18.359] },
  { id: 'cape-point', label: 'Cape Point', aliases: ['cape point', 'cape of good hope'], point: [-34.353, 18.49] },
  { id: 'boulders', label: 'Boulders Beach', aliases: ['boulders beach', 'boulders'], point: [-34.197, 18.45] },
  { id: 'simons-town', label: 'Simon’s Town', aliases: ['simons town', 'simons-town'], point: [-34.193, 18.43] },
  { id: 'kalk-bay', label: 'Kalk Bay', aliases: ['kalk bay'], point: [-34.128, 18.449] },
  { id: 'muizenberg', label: 'Muizenberg', aliases: ['muizenberg'], point: [-34.108, 18.47] },
  { id: 'constantia', label: 'Constantia', aliases: ['constantia'], point: [-34.025, 18.44] },
  { id: 'kirstenbosch', label: 'Kirstenbosch', aliases: ['kirstenbosch', 'kirstenbosch gardens'], point: [-33.988, 18.431] },
  { id: 'table-mountain', label: 'Table Mountain', aliases: ['table mountain'], point: [-33.949, 18.403] },
  { id: 'stellenbosch', label: 'Stellenbosch', aliases: ['stellenbosch'], point: [-33.936, 18.86] },
  { id: 'franschhoek', label: 'Franschhoek', aliases: ['franschhoek'], point: [-33.91, 19.12] },
  { id: 'paarl', label: 'Paarl', aliases: ['paarl'], point: [-33.735, 18.96] },
  { id: 'somerset-west', label: 'Somerset West', aliases: ['somerset west'], point: [-34.084, 18.843] },
  { id: 'hermanus', label: 'Hermanus', aliases: ['hermanus'], point: [-34.418, 19.235] }
]

const allAliases = placeData.flatMap(place => place.aliases.map(alias => ({ alias, place })))
  .sort((a, b) => b.alias.length - a.alias.length)
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const map = L.map('map', { zoomControl: false, scrollWheelZoom: true, zoomSnap: 0.5, preferCanvas: true }).setView([-34.06, 18.48], 10)
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}{r}.png', {
  attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19, subdomains: 'abc'
}).addTo(map)
L.control.zoom({ position: 'bottomright' }).addTo(map)

const routeLayer = L.layerGroup().addTo(map)
const stopLayer = L.layerGroup().addTo(map)
let routeBounds = null
let version = 0
let estimate = ''
let date = ''
let lastResult = null

const normalise = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[’']/g, '').replace(/[^a-z0-9&]+/g, ' ').replace(/\s+/g, ' ').trim()

function parseStops(value) {
  const text = normalise(value)
  const hits = []
  allAliases.forEach(({ alias, place }) => {
    const needle = normalise(alias)
    const pattern = new RegExp(`(^|\\s)${escapeRegExp(needle)}(?=\\s|$)`, 'g')
    let match
    while ((match = pattern.exec(text))) hits.push({ start: match.index + match[1].length, end: match.index + match[1].length + needle.length, place })
  })
  hits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start))
  const selected = []
  hits.forEach(hit => { if (!selected.some(item => hit.start < item.end && hit.end > item.start)) selected.push(hit) })
  return selected.sort((a, b) => a.start - b.start).map(hit => hit.place)
}

function stopIcon(index, total) {
  return L.divIcon({
    className: 'stop-marker-wrap',
    html: `<span class="stop-marker ${index === 0 ? 'is-start' : ''} ${index === total - 1 ? 'is-end' : ''}">${index + 1}</span>`,
    iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -19]
  })
}

function formatDuration(minutes) {
  const rounded = Math.max(1, Math.round(minutes))
  const hours = Math.floor(rounded / 60)
  const remainder = rounded % 60
  return hours ? `${hours}h ${remainder ? `${remainder}m` : ''}`.trim() : `${remainder}m`
}
const formatKm = km => `${Math.max(0, Math.round(km))} km`

function updateAllowance(km = 0) {
  const percent = Math.min(100, Math.round((km / ALLOWANCE_KM) * 100))
  $('allowanceFill').style.width = `${percent}%`
  $('allowanceFill').classList.toggle('is-over', km > ALLOWANCE_KM)
  $('summary').classList.toggle('is-over', km > ALLOWANCE_KM)
  $('allowanceLabel').textContent = !km ? 'Ready when you are' : km > ALLOWANCE_KM ? `${formatKm(km - ALLOWANCE_KM)} over the included allowance` : `${formatKm(ALLOWANCE_KM - km)} remaining`
}

function resetSummary() {
  $('summary').innerHTML = '<strong>0 km</strong><span>of 150 km included</span>'
  updateAllowance()
  $('routeList').innerHTML = ''
}

function clearRoute(message = 'Plan your route to check the stops.') {
  version += 1
  routeLayer.clearLayers(); stopLayer.clearLayers(); routeBounds = null; lastResult = null; estimate = ''
  resetSummary(); $('result').textContent = message
}

function renderStopList(stops, legs = []) {
  $('routeList').innerHTML = stops.map((stop, index) => {
    const leg = legs[index - 1]
    const detail = index === 0 ? 'Pick-up' : leg ? `${formatKm(leg.distance / 1000)} · ${formatDuration(leg.duration / 60)}` : 'Stop'
    return `<li class="route-stop"><span class="route-number">${index + 1}</span><div><b>${stop.label}</b><small>${detail}</small></div></li>`
  }).join('')
}

function drawStops(stops) {
  stopLayer.clearLayers()
  stops.forEach((stop, index) => L.marker(stop.point, { icon: stopIcon(index, stops.length), keyboard: true, title: stop.label })
    .bindPopup(`<strong>${index + 1}. ${stop.label}</strong><br><span>${index === 0 ? 'Pick-up point' : index === stops.length - 1 ? 'Return / final stop' : 'Planned stop'}</span>`).addTo(stopLayer))
}

function updateSummary(km, minutes, rough) {
  const remaining = ALLOWANCE_KM - km
  $('summary').innerHTML = `<strong>${formatKm(km)}</strong><span>${formatDuration(minutes)} drive time · ${remaining >= 0 ? `${formatKm(remaining)} left` : `${formatKm(Math.abs(remaining))} over`}</span>`
  updateAllowance(km)
  estimate = `${rough ? 'Rough estimate' : 'Road estimate'} · ${formatKm(km)} · ${formatDuration(minutes)} drive time`
}

async function planRoute() {
  const trip = $('trip').value.trim()
  if (!trip) { clearRoute('Add at least two Cape Town stops to map your day.'); return }
  clearRoute('Checking the road route…')
  const current = version
  const stops = parseStops(trip)
  const points = stops.map(stop => stop.point)
  if (stops.length < 2) { $('result').textContent = 'Add two or more recognised stops. Try Sea Point, Cape Point, Boulders Beach, Waterfront, Stellenbosch or the airport.'; return }
  if (stops.length > 12) { $('result').textContent = 'That is a full itinerary. Keep the route to 12 stops or fewer so the chauffeur can review it clearly.'; return }
  drawStops(stops); renderStopList(stops); routeBounds = L.latLngBounds(points)
  map.fitBounds(routeBounds, { padding: [40, 40], maxZoom: 13, animate: true })
  $('plan').disabled = true; $('plan').textContent = 'Mapping…'

  let km = 0; let minutes = 0; let path = points; let legs = []; let rough = false
  try {
    const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(';')
    const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error('Routing service unavailable')
    const payload = await response.json(); const route = payload.routes?.[0]
    if (!route) throw new Error('No route returned')
    km = route.distance / 1000; minutes = route.duration / 60; path = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]); legs = route.legs || []
  } catch (error) {
    if (current !== version) return
    rough = true
    legs = points.slice(1).map((point, index) => ({ distance: map.distance(points[index], point) * 1.45, duration: map.distance(points[index], point) * 1.45 / 1000 * 90 }))
    km = legs.reduce((total, leg) => total + leg.distance, 0) / 1000; minutes = legs.reduce((total, leg) => total + leg.duration, 0) / 60
  }
  if (current !== version) return
  const stopTime = Math.max(0, stops.length - 2) * Number.parseInt($('duration').value, 10)
  const totalMinutes = minutes + stopTime
  routeLayer.addLayer(L.polyline(path, { color: '#dce4ff', weight: 12, opacity: 0.94, lineCap: 'round', lineJoin: 'round' }))
  routeLayer.addLayer(L.polyline(path, { color: '#3858f7', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', dashArray: rough ? '8 9' : null }))
  routeBounds = L.latLngBounds(path); map.fitBounds(routeBounds, { padding: [48, 48], maxZoom: 13, animate: true })
  drawStops(stops); renderStopList(stops, legs); updateSummary(km, totalMinutes, rough)
  const distanceNote = km > ALLOWANCE_KM ? 'This is over the included 150 km, so ask for a custom quote.' : 'This fits inside the included 150 km.'
  $('result').textContent = `Matched ${stops.length} stops: ${stops.map(stop => stop.label).join(' → ')}. ${rough ? 'The live road service was unavailable, so the dashed line is a careful distance estimate. ' : ''}${distanceNote}`
  lastResult = { stops, km, minutes: totalMinutes, rough }
  $('plan').disabled = false; $('plan').textContent = 'Plan my route'
}

document.querySelectorAll('[data-route]').forEach(button => button.addEventListener('click', () => { $('trip').value = button.dataset.route; planRoute() }))
$('trip').addEventListener('input', () => clearRoute('Press “Plan my route” when your stops are ready.'))
$('plan').addEventListener('click', planRoute)
$('duration').addEventListener('change', () => { if ($('trip').value.trim()) planRoute() })
$('resetMap').addEventListener('click', () => { if (routeBounds) map.fitBounds(routeBounds, { padding: [48, 48], maxZoom: 13, animate: true }); else map.setView([-34.06, 18.48], 10, { animate: true }) })
map.whenReady(() => window.setTimeout(() => map.invalidateSize(), 100))

const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Johannesburg' })); let offset = 0
function calendar() {
  const year = today.getFullYear(); const month = today.getMonth() + offset
  $('title').textContent = new Date(year, month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); $('prev').disabled = !offset
  const grid = $('calendar'); grid.innerHTML = 'Mon Tue Wed Thu Fri Sat Sun'.split(' ').map(day => `<span>${day}</span>`).join('')
  for (let dayNumber = 1; dayNumber <= new Date(year, month + 1, 0).getDate(); dayNumber += 1) {
    const day = new Date(year, month, dayNumber); const label = day.toLocaleDateString('en-GB', { dateStyle: 'long' }); const button = document.createElement('button')
    button.textContent = dayNumber; button.setAttribute('aria-label', label); if (dayNumber === 1) button.style.gridColumnStart = (day.getDay() + 6) % 7 + 1
    button.disabled = !offset && dayNumber < today.getDate(); if (label === date) button.className = 'active'
    button.onclick = () => { date = label; $('chosen').textContent = `Request ${label}`; calendar() }; grid.append(button)
  }
}
$('prev').onclick = () => { offset -= 1; calendar() }; $('next').onclick = () => { offset += 1; calendar() }; calendar()

document.querySelector('form').onsubmit = event => {
  event.preventDefault()
  if (!date || !$('trip').value.trim()) { $('status').textContent = 'Choose a date and enter your day plan first.'; if (!date) $('calendar').scrollIntoView({ block: 'center' }); else $('trip').focus(); return }
  const routeLine = lastResult ? `${estimate}${lastResult.rough ? ' (rough)' : ''}` : 'Please check the route manually.'
  const message = ['Hi QuattroCape, can you confirm availability and price?', `${date} at ${$('time').value} (Cape Town)`, `${$('guest').value} · ${$('phone').value}`, `${$('people').value} guest(s)`, $('trip').value, routeLine, $('notes').value].join('\n')
  $('status').textContent = 'Your request is ready in WhatsApp. You can also copy the draft below.'; $('draft').hidden = false; $('draft').value = message
  window.open(`https://wa.me/27846929334?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
}
