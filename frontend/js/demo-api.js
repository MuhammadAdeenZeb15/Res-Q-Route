// Browser-only stand-in for the Java backend, used in demo mode. Mirrors ResqService.
window.createDemoApi = function () {
  const areas = [['Latifabad',25.3650,68.3550],['Qasimabad',25.4080,68.3390],['Autobahn',25.3860,68.3420],['Saddar',25.3920,68.3720]].map(([name,lat,lng]) => ({name,lat,lng}));
  const roads = [['Latifabad','Qasimabad',4],['Qasimabad','Saddar',6],['Latifabad','Saddar',12],['Qasimabad','Autobahn',3],['Autobahn','Saddar',4]].map(([from,to,weight]) => ({from,to,weight}));
  const centres = [['SC-01','Latifabad Community Store','Latifabad'],['SC-02','Qasimabad Help Point','Qasimabad'],['SC-03','Saddar Resource Desk','Saddar']].map(([id,name,area]) => ({id,name,area}));
  const inventory = [['SC-01','Water',180],['SC-01','Food Packs',90],['SC-01','First Aid',35],['SC-02','Water',120],['SC-02','Food Packs',140],['SC-02','Blankets',55],['SC-03','Water',75],['SC-03','First Aid',60],['SC-03','Blankets',80]].map(([centreId,resourceType,quantity]) => ({centreId,resourceType,quantity}));
  const requests = [], deliveries = [], undo = [];
  let seq = 1000;
  const fail = m => { throw new Error(m); };
  function path(from, to) {
    const dist = {[from]: 0}, prev = {}, seen = new Set();
    while (true) {
      const u = Object.keys(dist).filter(n => !seen.has(n)).sort((a,b) => dist[a]-dist[b])[0];
      if (!u || u === to) break;
      seen.add(u);
      for (const r of roads) {
        const v = r.from === u ? r.to : r.to === u ? r.from : null;
        if (v && dist[u] + r.weight < (dist[v] ?? Infinity)) { dist[v] = dist[u] + r.weight; prev[v] = u; }
      }
    }
    if (dist[to] === undefined) return {distance: -1, path: []};
    const p = []; for (let c = to; c; c = prev[c]) p.unshift(c);
    return {distance: dist[to], path: p};
  }
  const stockOf = (c, t) => inventory.find(i => i.centreId === c && i.resourceType === t);
  function create(b) {
    if (!b.requester?.trim() || !(b.quantity >= 1) || !(b.people >= 1)) fail('Enter a name, and at least 1 for people and quantity.');
    const r = {...b, id: 'RQ-' + (++seq), status: 'OPEN', createdAt: new Date().toISOString()};
    requests.push(r); return r;
  }
  function assign(id) {
    const r = requests.find(x => x.id === id);
    if (!r || r.status !== 'OPEN') fail('This request is not open.');
    const options = centres.filter(c => (stockOf(c.id, r.resourceType)?.quantity ?? 0) >= r.quantity)
      .map(c => ({c, route: path(c.area, r.area)})).sort((a,b) => a.route.distance - b.route.distance);
    if (!options.length) fail(`No supply centre has enough ${r.resourceType} for this request.`);
    const {c, route} = options[0];
    stockOf(c.id, r.resourceType).quantity -= r.quantity;
    const d = {id: 'DL-' + (++seq), requestId: r.id, centreId: c.id, quantity: r.quantity, status: 'ASSIGNED', routeSummary: route.path.join(' > ')};
    deliveries.push(d); undo.push(d.id); r.status = 'ASSIGNED'; r.assignedCentre = c.id; return d;
  }
  [['Sana (sample)',40,'Water',60,'HIGH','Autobahn'],['Block C volunteers (sample)',25,'Food Packs',25,'MEDIUM','Latifabad'],['Imran (sample)',12,'Blankets',12,'LOW','Qasimabad'],['Clinic desk (sample)',8,'First Aid',10,'HIGH','Latifabad']]
    .forEach(([requester,people,resourceType,quantity,priority,area], i) => {
      const a = areas.find(x => x.name === area);
      create({requester,people,resourceType,quantity,priority,area,
        lat: +(a.lat + [.0042,-.0038,.0035,-.0045][i]).toFixed(5), lng: +(a.lng + [.0038,.0041,-.0047,-.0036][i]).toFixed(5),
        address: ['Sample: blue gate beside the school','Sample: Block C community hall','Sample: house behind the bakery','Sample: clinic front desk'][i]});
    });

  return async function (url, opts = {}) {
    const [p, query] = url.split('?'), m = opts.method || 'GET', parts = p.split('/');
    const copy = x => JSON.parse(JSON.stringify(x));
    if (p === '/seed') return {};
    if (p === '/areas') return copy(areas);
    if (p === '/roads') return copy(roads);
    if (p === '/centres') return copy(centres);
    if (p === '/inventory') return copy(inventory);
    if (p === '/deliveries') return copy(deliveries);
    if (p === '/requests') return copy(m === 'POST' ? create(JSON.parse(opts.body)) : requests);
    if (p === '/route') { const q = new URLSearchParams(query); return path(q.get('from'), q.get('to')); }
    if (parts[3] === 'assign') return copy(assign(parts[2]));
    if (parts[3] === 'complete') {
      const d = deliveries.find(x => x.id === parts[2]);
      if (!d || d.status !== 'ASSIGNED') fail('This delivery is already completed.');
      d.status = 'COMPLETED'; requests.find(r => r.id === d.requestId).status = 'COMPLETED'; return copy(d);
    }
    if (p === '/undo') {
      while (undo.length) {
        const id = undo.pop(), i = deliveries.findIndex(d => d.id === id && d.status === 'ASSIGNED');
        if (i < 0) continue;
        const [d] = deliveries.splice(i, 1), r = requests.find(x => x.id === d.requestId);
        stockOf(d.centreId, r.resourceType).quantity += d.quantity; r.status = 'OPEN'; r.assignedCentre = null;
        return {message: `Undone: ${r.id} is waiting again and stock is restored.`};
      }
      return {message: 'Nothing to undo.'};
    }
    fail('Unknown request.');
  };
};
