// One small interface over two map engines: Google Maps (with a key) or Leaflet.
window.AREA_COLORS = {Latifabad: '#ff8a3d', Qasimabad: '#14c8b0', Autobahn: '#ff4fa3', Saddar: '#8b6bff'};
window.createMap = async function (el, areas, roads) {
  const cfg = window.RESQ_CONFIG;
  const at = Object.fromEntries(areas.map(a => [a.name, [a.lat, a.lng]]));
  let google_ = false;
  if (cfg.GOOGLE_MAPS_API_KEY) {
    google_ = await new Promise(done => {
      window.__gm = () => done(true);
      window.gm_authFailure = () => alert('Google Maps rejected the API key. Check it in js/config.js.');
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(cfg.GOOGLE_MAPS_API_KEY)}&callback=__gm`;
      s.onerror = () => done(false);
      document.head.appendChild(s);
    });
  }

  // Ask OpenStreetMap's public OSRM router for a line that follows real streets.
  async function streetLine(names) {
    const straight = names.map(n => at[n]);
    if (!cfg.ONLINE_MAP || names.length < 2) return {points: straight};
    try {
      const coords = straight.map(([lat, lng]) => `${lng},${lat}`).join(';');
      const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`, {signal: AbortSignal.timeout(5000)});
      const r = (await res.json()).routes[0];
      return {points: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]), km: r.distance / 1000, mins: r.duration / 60};
    } catch { return {points: straight}; }
  }
  let turn = 0;

  if (google_) {
    const G = google.maps, ll = ([lat, lng]) => ({lat, lng});
    const map = new G.Map(el, {center: ll([25.3865, 68.3550]), zoom: 13, mapTypeControl: false, streetViewControl: false});
    let pins = [], spots = [], line;
    return {
      engine: 'Google Maps',
      spots(list) {
        spots.forEach(s => s.setMap(null));
        spots = list.map(r => {
          const m = new G.Marker({map, position: {lat: r.lat, lng: r.lng}, title: r.title});
          m.addListener('click', () => window.open(r.link, '_blank', 'noopener'));
          return m;
        });
      },
      resize() { G.event.trigger(map, 'resize'); },
      markers(list) {
        pins.forEach(p => p.setMap(null));
        pins = list.map(m => new G.Marker({map, position: ll(at[m.area]), title: m.title,
          label: {text: m.text, color: '#fff', fontWeight: '700'},
          icon: {path: G.SymbolPath.CIRCLE, scale: 15, fillColor: m.kind === 'centre' ? '#182452' : m.kind === 'need' ? '#a3262a' : '#7a809c', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3}}));
      },
      async route(names) {
        const mine = ++turn, info = await streetLine(names);
        if (mine !== turn) return info;
        line?.setMap(null);
        line = new G.Polyline({map, path: info.points.map(ll), strokeColor: '#a3262a', strokeWeight: 6});
        const b = new G.LatLngBounds(); info.points.forEach(p => b.extend(ll(p))); map.fitBounds(b, 90);
        return info;
      }
    };
  }

  const wide = window.innerWidth > 900;
  // Leave room for the route finder (top) and route card (bottom), which float over wide maps.
  const room = wide ? {paddingTopLeft: [60, 120], paddingBottomRight: [60, 170]} : {padding: [45, 45]};
  const map = L.map(el, {zoomControl: false, zoomSnap: 0.25}).fitBounds(areas.map(a => at[a.name]), room);
  if (wide) L.control.zoom({position: 'topleft'}).addTo(map);
  if (cfg.ONLINE_MAP) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 18, attribution: '© OpenStreetMap contributors'}).addTo(map);
  }
  areas.forEach(a => L.circle(at[a.name], {radius: 750, color: AREA_COLORS[a.name], weight: 2, fillOpacity: 0.22, interactive: false}).addTo(map));
  const spotLayer = L.layerGroup().addTo(map);
  // The demo road network, with its weights.
  roads.forEach(r => L.polyline([at[r.from], at[r.to]], {color: cfg.ONLINE_MAP ? '#5b6078' : '#fff', weight: cfg.ONLINE_MAP ? 2 : 9, dashArray: cfg.ONLINE_MAP ? '5 7' : null})
    .bindTooltip(String(r.weight), {permanent: true, direction: 'center', className: 'weight'}).addTo(map));
  areas.forEach(a => L.circleMarker(at[a.name], {radius: 0, opacity: 0}).bindTooltip(a.name, {permanent: true, direction: 'bottom', offset: [0, 14], className: 'place'}).addTo(map));
  const pins = L.layerGroup().addTo(map);
  let line;
  return {
    resize() { map.invalidateSize(); map.fitBounds(areas.map(a => at[a.name]), room); },
    spots(list) {
      spotLayer.clearLayers();
      list.forEach(r => {
        const box = document.createElement('div');
        box.append(Object.assign(document.createElement('b'), {textContent: r.title}), document.createElement('br'),
          r.address || 'No landmark given', document.createElement('br'), `${r.lat}, ${r.lng}`, document.createElement('br'),
          Object.assign(document.createElement('a'), {href: r.link, target: '_blank', rel: 'noopener', textContent: 'Directions in Google Maps'}));
        L.marker([r.lat, r.lng], {title: r.title, zIndexOffset: 900, icon: L.divIcon({className: '', iconSize: [22, 22], iconAnchor: [11, 26],
          html: `<div class="drop ${r.priority}"></div>`})}).bindPopup(box).addTo(spotLayer);
      });
    },
    engine: cfg.ONLINE_MAP ? 'OpenStreetMap' : 'Schematic map',
    markers(list) {
      pins.clearLayers();
      list.forEach(m => L.marker(at[m.area], {title: m.title, alt: m.title, zIndexOffset: m.kind === 'need' ? 500 : 0,
        icon: L.divIcon({className: '', html: `<div class="pin ${m.kind}" style="width:32px;height:32px">${m.text}</div>`, iconSize: [32, 32], iconAnchor: m.kind === 'need' ? [-2, 34] : [16, 16]})})
        .addTo(pins));
    },
    async route(names) {
      const mine = ++turn, info = await streetLine(names);
      if (mine !== turn) return info;
      line?.remove();
      line = L.polyline(info.points, {color: '#a3262a', weight: 7}).addTo(map);
      map.fitBounds(L.latLngBounds(areas.map(a => at[a.name])).extend(line.getBounds()), room);
      return info;
    }
  };
};
