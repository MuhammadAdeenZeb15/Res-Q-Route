(async () => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rank = {HIGH: 1, MEDIUM: 2, LOW: 3};
  const urgency = {HIGH: 'Urgent', MEDIUM: 'Soon', LOW: 'Can wait'};
  let filter = 'OPEN', data, map, areas, roads, scene, toastTimer, view = '3d', trip = null, touring = false, runs = 0;

  function toast(msg) {
    $('#toast').textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').textContent = '', 5000);
  }

  const mapsLink = r => `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}`;
  const ICON = {Water: '💧', 'Food Packs': '🍲', 'First Aid': '🩹', Blankets: '🛏️'};
  let spot = null, pick, pickPin;

  // Light up the current step of the story.
  const step = n => document.querySelectorAll('#steps li').forEach((li, i) => { li.classList.toggle('now', i === n); li.classList.toggle('past', i < n); });

  async function load() {
    const [requests, inventory, deliveries, centres] = await Promise.all(['/requests','/inventory','/deliveries','/centres'].map(p => api(p)));
    data = {requests, inventory, deliveries, centres};
    $('#conn').textContent = RESQ_CONFIG.DEMO_MODE ? 'Demo board live' : 'Shared board live';
    $('#conn').classList.remove('bad');
    render();
  }

  const centreName = id => data.centres.find(c => c.id === id)?.name || id;

  function render() {
    const {requests, inventory, deliveries, centres} = data;
    const waiting = requests.filter(r => r.status === 'OPEN');
    const moving = deliveries.filter(d => d.status !== 'COMPLETED').length;
    const urgent = waiting.filter(r => r.priority === 'HIGH').length;
    const people = waiting.reduce((n, r) => n + r.people, 0);
    const units = inventory.reduce((n, i) => n + i.quantity, 0);
    $('#summary').innerHTML = [
      ['var(--green)', '🚨', 'Sample requests', requests.length, `${waiting.length} waiting in the priority queue`],
      ['var(--blue)', '💙', 'Open requests', waiting.length, `${urgent} urgent, ${people} people to reach`],
      ['var(--amber)', '🚚', 'Active deliveries', moving, 'Illustrative, not GPS tracking'],
      ['var(--red)', '📦', 'Sample stock (units)', units.toLocaleString('en'), `${centres.length} fictional supply centres`]
    ].map(([c, icon, name, n, sub]) => `<div style="--c:${c}"><i aria-hidden="true">${icon}</i><span>${name}</span><b>${n}</b><small>${sub}</small></div>`).join('');
    $('#navQueue').textContent = waiting.length;
    $('#navLog').textContent = moving;

    const list = requests.filter(r => r.status === filter)
      .sort((a,b) => rank[a.priority] - rank[b.priority] || a.createdAt.localeCompare(b.createdAt));
    const empty = {OPEN: 'No one is waiting. Use “Ask for help” to add a request.', ASSIGNED: 'Nothing is on the way yet.', COMPLETED: 'Completed help will show up here.'};
    $('#requests').innerHTML = list.map(r => `<li class="req ${esc(r.priority)}">
      <strong>${ICON[r.resourceType] || ''} ${esc(r.quantity)} ${esc(r.resourceType)} for <em style="--c:${AREA_COLORS[r.area]}">${esc(r.area)}</em></strong>
      <small>${esc(r.requester)}, ${esc(r.people)} people, ${esc(r.id)}</small>
      ${r.address ? `<small>📍 ${esc(r.address)}</small>` : ''}
      ${r.lat != null ? `<a class="loc" href="${mapsLink(r)}" target="_blank" rel="noopener">${r.lat}, ${r.lng}: open exact spot</a>` : '<small>No exact pin, area only</small>'}
      ${r.details ? `<small>“${esc(r.details)}”</small>` : ''}
      <div class="row"><span class="urg">${urgency[r.priority] || esc(r.priority)}</span>
      ${r.status === 'OPEN' ? `<button class="btn primary small" data-send="${esc(r.id)}">Send help</button>`
        : `<small>from ${esc(centreName(r.assignedCentre))}</small>`}</div></li>`).join('') || `<li class="empty">${empty[filter]}</li>`;

    const max = Math.max(1, ...inventory.map(i => i.quantity));
    $('#stock').innerHTML = centres.map(c => `<div class="centre"><h3>${esc(c.name)}</h3>${inventory.filter(i => i.centreId === c.id)
      .map(i => `<div class="bar ${i.quantity < 20 ? 'low' : ''}"><span>${ICON[i.resourceType] || ''} ${esc(i.resourceType)}<b>${i.quantity}${i.quantity < 20 ? ' (low)' : ''}</b></span><i class="${i.resourceType.split(' ')[0]}"><b style="width:${i.quantity / max * 100}%"></b></i></div>`).join('')}</div>`).join('');

    $('#deliveries').innerHTML = deliveries.slice().sort((a,b) => (a.status > b.status ? 1 : -1)).map(d => `<li class="drow"><div>
      <b>${esc(d.requestId)}</b>, ${esc(d.quantity)} units from ${esc(centreName(d.centreId))}
      <small>${esc(d.routeSummary || '')}</small></div>
      ${d.status === 'COMPLETED' ? '<span class="done">Delivered</span>' : `<button class="btn small primary" data-done="${esc(d.id)}">Mark delivered</button>`}</li>`).join('')
      || '<li class="empty">No deliveries yet. Press “Send help” on a waiting request.</li>';

    const pins = centres.map((c, i) => ({area: c.area, kind: 'centre', text: 'S' + (i + 1), title: c.name}));
    for (const a of areas) {
      const n = waiting.filter(r => r.area === a.name).length;
      if (n) pins.push({area: a.name, kind: 'need', text: n, title: `${n} waiting in ${a.name}`});
      else if (!centres.some(c => c.area === a.name)) pins.push({area: a.name, kind: 'spot', text: '', title: a.name});
    }
    map.markers(pins);
    map.spots(requests.filter(r => r.status !== 'COMPLETED' && r.lat != null)
      .map(r => ({...r, title: `${r.id}: ${r.quantity} ${r.resourceType}`, link: mapsLink(r)})));
    scene?.sync(centres, waiting, deliveries);
  }

  const coords = n => { const a = areas.find(x => x.name === n); return `${a.lat},${a.lng}`; };

  // Google's own map: embedded on your computer, a link in the online preview (which blocks it).
  function googleFrame() {
    if (view !== 'google') return;
    const from = trip && coords(trip[0]);
    const to = trip && (spot ? `${spot.lat},${spot.lng}` : coords(trip[trip.length - 1]));
    if (!RESQ_CONFIG.GOOGLE_EMBED) {
      $('#gopen').href = trip
        ? `https://www.google.com/maps/dir/?api=1&origin=${from}&destination=${to}`
        : 'https://www.google.com/maps/search/?api=1&query=25.3865,68.3550';
      return;
    }
    const q = !trip ? 'q=25.3865,68.3550&z=13' : from === to ? `q=${to}&z=16` : `saddr=${from}&daddr=${to}`;
    const url = `https://maps.google.com/maps?${q}&t=${$('#sat').checked ? 'h' : 'm'}&output=embed`;
    if ($('#gframe').getAttribute('src') !== url) $('#gframe').src = url;
  }

  function setView(v) {
    view = v;
    document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
    $('#scene').hidden = v !== '3d';
    $('#map').classList.toggle('off', v !== 'map');
    const embed = RESQ_CONFIG.GOOGLE_EMBED;
    $('#gframe').hidden = v !== 'google' || !embed;
    $('#satLabel').hidden = v !== 'google' || !embed;
    $('#gcard').hidden = v !== 'google' || embed;
    if (v === 'map') map.resize();
    googleFrame();
  }

  // Dijkstra again, in the browser, only to show each step on screen.
  function steps(from, to) {
    const dist = {[from]: 0}, seen = new Set(), order = [];
    for (;;) {
      const u = Object.keys(dist).filter(n => !seen.has(n)).sort((a,b) => dist[a] - dist[b])[0];
      if (!u) break;
      seen.add(u); order.push({node: u, distance: dist[u]});
      if (u === to) break;
      roads.forEach(r => {
        const v = r.from === u ? r.to : r.to === u ? r.from : null;
        if (v && dist[u] + r.weight < (dist[v] ?? Infinity)) dist[v] = dist[u] + r.weight;
      });
    }
    return order;
  }

  async function showRoute(from, to, heading, request) {
    spot = request && request.lat != null ? request : null;
    const r = await api(`/route?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    if (r.distance < 0) { $('#routeCard').textContent = r.note; return; }
    trip = r.path;
    scene?.route(r.path);
    googleFrame();
    const info = await map.route(r.path);
    const via = r.path.slice(1, -1).map(coords).join('|');
    const link = `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${coords(from)}&destination=${coords(to)}${via ? '&waypoints=' + encodeURIComponent(via) : ''}`;
    const finalLink = spot ? `https://www.google.com/maps/dir/?api=1&origin=${coords(from)}&destination=${spot.lat},${spot.lng}` : link;
    $('#routeCard').innerHTML = `<b>${esc(heading || r.path.join(' → '))}</b><br>
      ${heading ? esc(r.path.join(' → ')) + '<br>' : ''}Shortest by Dijkstra: ${r.distance} demo units.
      ${info.km ? ` By street: about ${info.km.toFixed(1)} km, ${Math.round(info.mins)} min without traffic.` : ''}
      ${spot ? `<br>Exact drop: 📍 ${esc(spot.address || 'pinned spot')} (${spot.lat}, ${spot.lng})<br>` : ''}
      <a href="${finalLink}" target="_blank" rel="noopener">Open in Google Maps</a>`;
  }

  async function act(fn) {
    try { await fn(); } catch (e) { toast(e.message); }
  }

  document.addEventListener('click', e => {
    const send = e.target.closest('[data-send]'), done = e.target.closest('[data-done]'), tab = e.target.closest('[data-f]');
    if (send) act(async () => {
      send.disabled = true;
      try {
        const d = await api(`/requests/${send.dataset.send}/assign`, {method: 'POST'});
        await load();
        const path = d.routeSummary.split(' > ');
        step(2); toast(`Help sent from ${centreName(d.centreId)}.`);
        await showRoute(path[0], path[path.length - 1], `${d.requestId}: on the way from ${centreName(d.centreId)}`, data.requests.find(x => x.id === d.requestId));
      } finally { send.disabled = false; }
    });
    if (done) act(async () => { await api(`/deliveries/${done.dataset.done}/complete`, {method: 'PATCH'}); await load(); step(3); toast('Marked delivered.'); });
    if (tab) {
      filter = tab.dataset.f;
      document.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b === tab));
      if (data) render();
    }
  });
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => setView(b.dataset.v));
  $('#explain').onclick = () => {
    const from = $('#from').value, to = $('#to').value, order = steps(from, to);
    if (scene) setView('3d');
    $('#labOut').innerHTML = '<ol>' + order.map(x => `<li><b>${esc(x.node)}</b><br>cost ${x.distance}</li>`).join('') + '</ol>';
    $('#network').scrollIntoView();
    scene?.explore(order, () => act(() => showRoute(from, to, `Shortest path found: ${from} to ${to}`)));
  };

  // Exhibition mode: plays the whole story by itself, again and again.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function tour(run) {
    const stories = [['Water', 2, 'HIGH', 'Autobahn'], ['Blankets', 1, 'MEDIUM', 'Latifabad'], ['First Aid', 1, 'HIGH', 'Qasimabad'], ['Food Packs', 2, 'LOW', 'Saddar']];
    for (let i = 0; touring && run === runs; i++) {
      try {
        const [resourceType, quantity, priority, area] = stories[i % stories.length];
        const r = await api('/requests', {method: 'POST', body: JSON.stringify({requester: 'Exhibition visitor (sample)', people: quantity * 4, quantity, resourceType, priority, area})});
        step(0); await load(); toast(`New request: ${quantity} ${resourceType} for ${area}.`); await wait(2500);
        step(1); await wait(2000);
        if (!touring || run !== runs) break;
        const d = await api(`/requests/${r.id}/assign`, {method: 'POST'});
        step(2); await load(); const path = d.routeSummary.split(' > ');
        toast(`Truck leaving ${centreName(d.centreId)}.`);
        await showRoute(path[0], path[path.length - 1], `${r.id}: on the way to ${area}`, r); await wait(6000);
        if (!touring || run !== runs) break;
        await api(`/deliveries/${d.id}/complete`, {method: 'PATCH'});
        step(3); await load(); toast(`Delivered to ${area}.`); await wait(2500);
      } catch (e) { toast(e.message); stopTour(); }
    }
  }
  function stopTour() { touring = false; $('#tour').textContent = 'Start auto demo'; }
  $('#tour').onclick = () => {
    if (touring) return stopTour();
    touring = true; $('#tour').textContent = 'Stop auto demo'; tour(++runs);
  };
  // Auto play only runs on sample data, so a live page switches to demo mode first.
  $('#watch').onclick = () => {
    if (!RESQ_CONFIG.DEMO_MODE) { location.search = '?demo=1'; return; }
    setView(scene ? '3d' : 'map'); $('#steps').scrollIntoView();
    if (!touring) $('#tour').click();
  };
  $('#tryIt').onclick = () => $('#newReq').click();
  $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('#network').requestFullscreen().catch(() => toast('Full screen is not available here.'));

  function setPin(lat, lng, keepText) {
    pickPin?.remove();
    pickPin = L.marker([lat, lng], {icon: L.divIcon({className: '', iconSize: [22, 22], iconAnchor: [11, 26], html: '<div class="drop HIGH"></div>'})}).addTo(pick);
    if (!keepText) $('#coords').value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    const near = areas.slice().sort((a, b) => Math.hypot(a.lat - lat, a.lng - lng) - Math.hypot(b.lat - lat, b.lng - lng))[0];
    $('#formArea').value = near.name;
  }
  function clearPin() { pickPin?.remove(); pickPin = null; $('#coords').value = ''; }
  const parseCoords = () => $('#coords').value.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/)?.slice(1).map(Number);

  $('#refresh').onclick = () => act(async () => { await load(); toast('Board refreshed.'); });
  $('#pause').onclick = () => {
    const on = $('#pause').getAttribute('aria-pressed') !== 'true';
    $('#pause').setAttribute('aria-pressed', on);
    $('#pause').textContent = on ? 'Resume motion' : 'Pause motion';
    scene?.pause(on);
  };
  document.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => {
    document.querySelectorAll('nav a').forEach(x => x.classList.toggle('on', x === a));
  }));
  const tick = () => $('#clock').textContent = 'Clock ' + new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  tick(); setInterval(tick, 15000);

  $('#newReq').onclick = () => {
    $('#formMsg').textContent = ''; $('#dlg').showModal();
    if (!pick) {
      pick = L.map('pickMap', {zoomSnap: 0.25});
      if (RESQ_CONFIG.ONLINE_MAP) L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap contributors'}).addTo(pick);
      areas.forEach(a => L.circle([a.lat, a.lng], {radius: 750, color: AREA_COLORS[a.name], fillOpacity: 0.25, interactive: false})
        .bindTooltip(a.name, {permanent: true, direction: 'center', className: 'place'}).addTo(pick));
      pick.on('click', e => setPin(e.latlng.lat, e.latlng.lng));
    }
    pick.invalidateSize();
    pick.fitBounds(areas.map(a => [a.lat, a.lng]), {padding: [30, 30]});
  };
  $('#coords').oninput = () => { const c = parseCoords(); if (c) setPin(c[0], c[1], true); };
  $('#myLoc').hidden = RESQ_CONFIG.DEMO_MODE || !window.isSecureContext || !navigator.geolocation;
  $('#myLoc').onclick = () => navigator.geolocation.getCurrentPosition(
    p => { setPin(p.coords.latitude, p.coords.longitude); pick.setView([p.coords.latitude, p.coords.longitude], 16); },
    () => $('#formMsg').textContent = 'Could not read your location. Tap the map instead.', {enableHighAccuracy: true, timeout: 10000});
  $('#cancel').onclick = () => $('#dlg').close();
  $('#undo').onclick = () => act(async () => { const r = await api('/undo', {method: 'POST'}); await load(); toast(r.message); });
  $('#finder').onsubmit = e => { e.preventDefault(); act(() => showRoute($('#from').value, $('#to').value)); };
  $('#requestForm').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const c = parseCoords();
    if ($('#coords').value.trim() && !c) { $('#formMsg').textContent = 'Write coordinates like 25.3650, 68.3550.'; return; }
    if (c && !(c[0] >= 25.2 && c[0] <= 25.6 && c[1] >= 68.2 && c[1] <= 68.6)) { $('#formMsg').textContent = 'That spot is outside Hyderabad.'; return; }
    try {
      const r = await api('/requests', {method: 'POST', body: JSON.stringify({...f, people: +f.people, quantity: +f.quantity, lat: c?.[0] ?? null, lng: c?.[1] ?? null})});
      e.target.reset(); clearPin(); $('#dlg').close();
      document.querySelector('[data-f=OPEN]').click();
      await load(); step(1); toast(`Request sent. Your number is ${r.id}.`);
    } catch (err) { $('#formMsg').textContent = err.message; }
  };

  async function start() {
    try {
      await api('/seed', {method: 'POST'});
      [areas, roads] = await Promise.all([api('/areas'), api('/roads')]);
      map = await createMap($('#map'), areas, roads);
      scene = createScene($('#scene'), areas, roads);
      $('#sat').onchange = googleFrame;
      setView(scene ? '3d' : 'map');
      if (!scene) $('[data-v="3d"]').hidden = true;
      const opts = areas.map(a => `<option>${esc(a.name)}</option>`).join('');
      ['#from', '#to', '#formArea'].forEach(s => $(s).innerHTML = opts);
      $('#legend').innerHTML = areas.map(a => `<span style="--c:${AREA_COLORS[a.name]}">${esc(a.name)}</span>`).join('');
      $('#to').selectedIndex = 3;
      await load();
      // In live mode auto play would save sample rows into the real database, so keep it to demo mode.
      $('#tour').hidden = !RESQ_CONFIG.DEMO_MODE;
      // Other people may be using the same server, so refresh quietly.
      if (!RESQ_CONFIG.DEMO_MODE) setInterval(() => load().catch(() => { $('#conn').textContent = 'Server offline'; $('#conn').classList.add('bad'); }), 10000);
    } catch (e) {
      $('#conn').textContent = 'Server offline'; $('#conn').classList.add('bad');
      $('#summary').textContent = e.message + ' Retrying in a few seconds.';
      setTimeout(start, 5000);
    }
  }
  start();
})();
