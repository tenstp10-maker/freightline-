/* Freightline engine: pure game logic, no DOM. Exposes window.FL (or global FL). */
(function (G) {
'use strict';

// ---------- World ----------
const NODES = {
  SZX: { n: 'Shenzhen', c: 'China', lat: 22.54, lon: 114.06, land: 'CN', reg: 'AS', caps: ['factory', 'port', 'air'] },
  CKG: { n: 'Chongqing', c: 'China', lat: 29.56, lon: 106.55, land: 'CN', reg: 'AS', caps: ['rail'] },
  SGN: { n: 'Ho Chi Minh City', c: 'Vietnam', lat: 10.82, lon: 106.63, land: 'VN', reg: 'AS', caps: ['factory', 'port', 'air'] },
  PNQ: { n: 'Pune', c: 'India', lat: 18.52, lon: 73.86, land: 'IN', reg: 'AS', caps: ['factory'] },
  MUM: { n: 'Mumbai', c: 'India', lat: 19.0, lon: 72.9, land: 'IN', reg: 'AS', caps: ['port', 'air'] },
  MTY: { n: 'Monterrey', c: 'Mexico', lat: 25.69, lon: -100.32, land: 'NA', reg: 'NA', caps: ['factory', 'air', 'rail'] },
  MZO: { n: 'Manzanillo', c: 'Mexico', lat: 19.05, lon: -104.32, land: 'NA', reg: 'NA', caps: ['port'] },
  LAX: { n: 'Los Angeles', c: 'USA', lat: 33.74, lon: -118.27, land: 'NA', reg: 'NA', caps: ['port', 'rail'] },
  KCK: { n: 'Kansas City', c: 'USA', lat: 39.1, lon: -94.58, land: 'NA', reg: 'NA', caps: ['rail', 'dc'] },
  MEM: { n: 'Memphis', c: 'USA', lat: 35.04, lon: -89.98, land: 'NA', reg: 'NA', caps: ['air'] },
  CHI: { n: 'Chicago', c: 'USA', lat: 41.88, lon: -87.63, land: 'NA', reg: 'NA', caps: ['customer', 'rail'], cust: 'Lakeshore Motors car plant' },
  NYC: { n: 'New York', c: 'USA', lat: 40.68, lon: -74.04, land: 'NA', reg: 'NA', caps: ['customer', 'port'], cust: 'Hudson retail and hospitals' },
  DAL: { n: 'Dallas', c: 'USA', lat: 32.78, lon: -96.8, land: 'NA', reg: 'NA', caps: ['customer'], cust: 'Lone Star grocers and assembly plant' },
  BHZ: { n: 'Belo Horizonte', c: 'Brazil', lat: -19.92, lon: -43.94, land: 'BR', reg: 'BR', caps: ['factory'] },
  SSZ: { n: 'Santos', c: 'Brazil', lat: -23.96, lon: -46.33, land: 'BR', reg: 'BR', caps: ['port'] },
  SAO: { n: 'São Paulo', c: 'Brazil', lat: -23.55, lon: -46.63, land: 'BR', reg: 'BR', caps: ['customer', 'air', 'dc'], cust: 'Paulista hospitals and retail' },
  RTM: { n: 'Rotterdam', c: 'Netherlands', lat: 51.95, lon: 4.14, land: 'EU', reg: 'EU', caps: ['port', 'rail'] },
  DUI: { n: 'Duisburg', c: 'Germany', lat: 51.43, lon: 6.76, land: 'EU', reg: 'EU', caps: ['rail', 'dc'] },
  FRA: { n: 'Frankfurt', c: 'Germany', lat: 50.04, lon: 8.56, land: 'EU', reg: 'EU', caps: ['air'] },
  BER: { n: 'Berlin', c: 'Germany', lat: 52.52, lon: 13.4, land: 'EU', reg: 'EU', caps: ['customer'], cust: 'Spree retail chain' },
  PAR: { n: 'Paris', c: 'France', lat: 48.86, lon: 2.35, land: 'EU', reg: 'EU', caps: ['customer'], cust: 'Seine hospitals and grocers' },
};
const REGIONS = { EU: 'Europe', NA: 'North America', BR: 'Brazil', AS: 'Asia' };
const DCS = { EU: 'DUI', NA: 'KCK', BR: 'SAO' };

// Carriers. Jet Stream and Mile Markers Freight are the featured carriers; the other two are invented.
const MODES = {
  air:   { n: 'Air',   carrier: 'Jet Stream',           rate: 0.42,  hand: 250, speed: 9000, fixed: 1.0, co2: 0.60,  risk: 0.05, dmin: 1, dmax: 2, cap: 150 },
  ocean: { n: 'Ocean', carrier: 'Bluewake Shipping',    rate: 0.008, hand: 60,  speed: 620,  fixed: 4.0, co2: 0.010, risk: 0.20, dmin: 3, dmax: 8, cap: 1500 },
  rail:  { n: 'Rail',  carrier: 'Ironline Rail',        rate: 0.035, hand: 40,  speed: 850,  fixed: 1.5, co2: 0.025, risk: 0.15, dmin: 2, dmax: 5, cap: 300 },
  truck: { n: 'Truck', carrier: 'Mile Markers Freight', rate: 0.11,  hand: 15,  speed: 650,  fixed: 0.5, co2: 0.095, risk: 0.10, dmin: 1, dmax: 2, cap: 500 },
};
const TRUCK_MAX = { CN: 1800, VN: 0, IN: 400, NA: 2600, BR: 700, EU: 1300 };

// Ocean lanes: [a, b, km, canal, km if the canal is closed]
const OCEAN = [
  ['SZX', 'RTM', 18500, 'suez', 24500], ['SZX', 'LAX', 11700], ['SZX', 'NYC', 19800, 'panama', 21800], ['SZX', 'SSZ', 19500],
  ['SGN', 'RTM', 16500, 'suez', 21800], ['SGN', 'LAX', 13300], ['SGN', 'NYC', 19000, 'suez', 23500], ['SGN', 'SSZ', 17000],
  ['MUM', 'RTM', 11500, 'suez', 19500], ['MUM', 'NYC', 14800, 'suez', 20500], ['MUM', 'LAX', 17500], ['MUM', 'SSZ', 14000],
  ['MZO', 'RTM', 10900, 'panama', 15500], ['MZO', 'SSZ', 9800, 'panama', 12800], ['MZO', 'NYC', 6000, 'panama', 13500],
  ['SSZ', 'RTM', 10200], ['SSZ', 'NYC', 9300], ['SSZ', 'LAX', 12800, 'panama', 16500],
];
// Rail lanes: [a, b, km, border crossing]
const RAIL = [
  ['SZX', 'CKG', 1400], ['CKG', 'DUI', 11000, true], ['RTM', 'DUI', 220], ['LAX', 'CHI', 3600], ['LAX', 'DAL', 2300],
  ['NYC', 'CHI', 1300], ['MTY', 'KCK', 1500, true], ['KCK', 'CHI', 800], ['KCK', 'DAL', 800],
];

function gc(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const laneKey = (m, a, b) => m + ':' + [a, b].sort().join('-');

const EDGES = [];
function addEdge(a, b, m, km, x) {
  const lane = laneKey(m, a, b);
  EDGES.push(Object.assign({ a, b, m, km: Math.round(km), lane }, x || {}));
  EDGES.push(Object.assign({ a: b, b: a, m, km: Math.round(km), lane, rev: true }, x || {}));
}
(function buildEdges() {
  const ids = Object.keys(NODES);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const A = NODES[ids[i]], B = NODES[ids[j]];
    if (A.land === B.land) {
      const km = gc(A, B) * 1.25;
      if (km <= TRUCK_MAX[A.land]) addEdge(ids[i], ids[j], 'truck', km);
    } else if (A.caps.includes('air') && B.caps.includes('air')) {
      addEdge(ids[i], ids[j], 'air', gc(A, B) * 1.05);
    }
  }
  OCEAN.forEach(([a, b, km, canal, alt]) => addEdge(a, b, 'ocean', km, canal ? { canal, alt } : null));
  RAIL.forEach(([a, b, km, border]) => addEdge(a, b, 'rail', km, border ? { border: true } : null));
})();
const ADJ = {};
EDGES.forEach(e => (ADJ[e.a] = ADJ[e.a] || []).push(e));

// ---------- Cargo ----------
const CLASSES = {
  elec:    { n: 'Electronics',     origins: ['SZX', 'SGN'], dests: ['BER', 'NYC', 'SAO'], t: [8, 30],  urg: [0.2, 1.1], pen: 0.25, shelf: 0,  dc: true,  note: 'High value, no shelf life' },
  pharma:  { n: 'Pharmaceuticals', origins: ['PNQ'],        dests: ['PAR', 'NYC', 'SAO'], t: [2, 8],   urg: [0.0, 0.3], pen: 0.6,  shelf: 21, dc: false, note: 'Temperature-controlled; no rail; reefer ocean costs 50% more' },
  produce: { n: 'Fresh produce',   origins: ['MTY'],        dests: ['DAL', 'CHI', 'PAR'], t: [10, 25], urg: [0.0, 0.3], pen: 0.5,  shelf: 10, dc: false, note: 'Spoils 10 days after dispatch' },
  auto:    { n: 'Auto parts',      origins: ['MTY', 'PNQ'], dests: ['CHI', 'DAL', 'BER'], t: [10, 40], urg: [0.1, 1.0], pen: 0.5,  shelf: 0,  dc: true,  note: 'Late parts stop a plant' },
  apparel: { n: 'Apparel',         origins: ['SGN', 'PNQ'], dests: ['BER', 'PAR', 'NYC', 'DAL'], t: [10, 40], urg: [0.6, 1.2], pen: 0.2, shelf: 0, dc: true, seasonal: 2, note: 'Seasonal: worthless if more than 2 weeks late' },
  raw:     { n: 'Raw materials',   origins: ['BHZ'],        dests: ['CHI', 'BER'],        t: [30, 60], urg: [0.8, 1.3], pen: 0.1,  shelf: 0,  dc: true,  note: 'Low value, bulky' },
};
const ALL = Object.keys(CLASSES);

// ---------- Scenarios ----------
const ALL_EVENTS = ['canal', 'port', 'typhoon', 'fuel', 'border', 'drivers', 'surge', 'cyber', 'containers', 'carbon'];
const SCENARIOS = [
  { id: 1, name: 'Tutorial: First Shipment', weeks: 8, cash: 500000, lambda: 2, classes: { elec: 1 }, origins: ['SZX'], dests: ['BER', 'NYC'],
    events: [], freq: 0, lesson: 'What each mode costs and how fast it is', tutorial: true,
    brief: 'One factory in Shenzhen, two customers. Compare air, ocean, rail and truck on every order. No disruptions.' },
  { id: 2, name: 'Peak Season', weeks: 16, cash: 900000, lambda: 3, classes: { apparel: 3, elec: 1 },
    peak: { from: 8, to: 14, mult: 2.2, cls: 'apparel' }, events: ['fuel', 'port', 'drivers', 'containers'], freq: 0.25,
    lesson: 'Forecasting and pre-positioning stock',
    brief: 'Apparel demand more than doubles in weeks 9 to 15. Open distribution centres and move stock early by ocean, or pay for air later.' },
  { id: 3, name: 'The Canal Is Blocked', weeks: 16, cash: 900000, lambda: 3, classes: { elec: 3, apparel: 1 }, origins: ['SZX', 'SGN'], dests: ['BER', 'PAR'],
    script: { 6: { k: 'canal', dur: 3 } }, events: ['fuel', 'typhoon', 'containers'], freq: 0.2,
    lesson: 'Agility and intermodal rerouting',
    brief: 'Electronics and apparel from Asia to Europe. The Suez Canal closes in week 7. Rail via Chongqing to Duisburg is your alternative.' },
  { id: 4, name: 'Cold Chain', weeks: 12, cash: 1200000, lambda: 3, classes: { pharma: 1 }, shelf: { pharma: 14 },
    events: ['fuel', 'typhoon', 'port', 'drivers'], freq: 0.25,
    lesson: 'Speed versus cost on high-value goods',
    brief: 'Vaccines from Pune to hospitals in Paris, New York and São Paulo, with a 14-day shelf life. Jet Stream is the only cold-chain certified airline.' },
  { id: 5, name: 'Net Zero by Year End', weeks: 26, cash: 1000000, lambda: 3, classes: { elec: 2, apparel: 2, auto: 2, raw: 1, produce: 1 },
    carbon: { 0: 40, 7: 80, 13: 120, 20: 160 }, events: ['fuel', 'port', 'border', 'drivers', 'containers'], freq: 0.25,
    lesson: 'Sustainability as a cost driver',
    brief: 'A carbon tax starts at $40 per tonne of CO2 and rises to $160. Shift freight from air and truck to ocean and rail without missing due dates.' },
  { id: 6, name: 'Just-in-Time Under Fire', weeks: 16, cash: 900000, lambda: 4, classes: { auto: 3, raw: 1 }, dests: ['CHI', 'DAL', 'BER'],
    penaltyMult: 2, events: ALL_EVENTS.filter(e => e !== 'carbon'), freq: 0.6,
    lesson: 'Lean versus resilient supply chains',
    brief: 'Car plants hold almost no stock and late parts cost double. Disruptions hit most weeks. Buffer stock and contracts pay off here.' },
  { id: 7, name: 'Global Network', weeks: 52, cash: 1500000, lambda: 4, classes: { elec: 3, apparel: 3, auto: 2, pharma: 1, produce: 1, raw: 1 },
    peak: { from: 39, to: 47, mult: 1.8, cls: 'apparel' }, events: ALL_EVENTS, freq: 0.3,
    lesson: 'Integrated, balanced decisions',
    brief: 'Every region, every cargo class, every disruption, over a full year with three quarterly stakeholder reviews and a final score.' },
];
const DEFAULT_WEIGHTS = { otif: 30, cost: 25, co2: 15, inv: 15, res: 15 };
const KPI_NAMES = { otif: 'On-time in-full', cost: 'Total landed cost', co2: 'Carbon emissions', inv: 'Inventory health', res: 'Resilience' };

// ---------- RNG ----------
function rand(S) {
  let a = (S.rs + 0x6D2B79F5) | 0; S.rs = a >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rint = (S, lo, hi) => lo + Math.floor(rand(S) * (hi - lo + 1));
const pick = (S, arr) => arr[Math.floor(rand(S) * arr.length)];
function wpick(S, weights) {
  const ks = Object.keys(weights), tot = ks.reduce((s, k) => s + weights[k], 0);
  let r = rand(S) * tot;
  for (const k of ks) { r -= weights[k]; if (r < 0) return k; }
  return ks[ks.length - 1];
}
function poisson(S, l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rand(S); } while (p > L); return k - 1; }
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// ---------- Scenario helpers ----------
const scn = S => SCENARIOS.find(s => s.id === S.scn);
function classesOf(S) { return Object.keys(scn(S).classes); }
function originsFor(S, cls) { const sc = scn(S); return CLASSES[cls].origins.filter(o => !sc.origins || sc.origins.includes(o)); }
function destsFor(S, cls) { const sc = scn(S); return CLASSES[cls].dests.filter(d => !sc.dests || sc.dests.includes(d)); }
function shelfOf(S, cls) { const sc = scn(S); return (sc.shelf && sc.shelf[cls]) || CLASSES[cls].shelf; }

// ---------- Paths ----------
const PATHS = {};
function candidatePaths(from, to, cls) {
  const key = from + '>' + to + ':' + (cls === 'pharma' ? 'p' : 'g');
  if (PATHS[key]) return PATHS[key];
  const out = [];
  (function dfs(n, legs, seen) {
    if (n === to) { if (legs.length) out.push(legs.slice()); return; }
    if (legs.length >= 4) return;
    for (const e of ADJ[n] || []) {
      if (seen.has(e.b)) continue;
      const prev = legs[legs.length - 1];
      if (prev && prev.m === 'truck' && e.m === 'truck') continue;
      if (prev && prev.m === e.m && e.m !== 'rail') continue;
      if (cls === 'pharma' && e.m === 'rail') continue;
      seen.add(e.b); legs.push(e); dfs(e.b, legs, seen); legs.pop(); seen.delete(e.b);
    }
  })(from, [], new Set([from]));
  // group by main-haul signature, keep the cheapest and a meaningfully faster one
  const groups = {};
  for (const p of out) {
    const main = p.filter(e => e.m !== 'truck').map(e => e.m);
    const nAir = main.filter(m => m === 'air').length, nOc = main.filter(m => m === 'ocean').length;
    if (nAir > 1 || nOc > 1) continue;
    if (nAir && (nOc || main.includes('rail'))) continue;
    const sig = main.length ? main.filter((m, i) => m !== main[i - 1]).join('+') : 'truck';
    const nom = nominal(p, cls);
    (groups[sig] = groups[sig] || []).push({ p, sig, cost: nom.cost, days: nom.days });
  }
  const res = [];
  for (const sig in groups) {
    const g = groups[sig];
    const cheap = g.slice().sort((x, y) => x.cost - y.cost || x.days - y.days)[0];
    const fast = g.slice().sort((x, y) => x.days - y.days || x.cost - y.cost)[0];
    res.push(cheap);
    if (fast !== cheap && fast.days < cheap.days - 2 && fast.cost < cheap.cost * 1.6) res.push(fast);
  }
  res.sort((x, y) => x.days - y.days);
  PATHS[key] = res.slice(0, 7);
  return PATHS[key];
}
function handover(pm, m) { if (pm === 'air' && m === 'truck') return 0; if (pm === 'rail' && m === 'rail') return 0.5; return 1; }
function nominal(p, cls) {
  let cost = 0, days = 0;
  p.forEach((e, i) => {
    const M = MODES[e.m];
    if (i) days += handover(p[i - 1].m, e.m);
    days += M.fixed + e.km / M.speed + (e.border ? 3 : 0);
    let c = M.rate * e.km + M.hand; if (cls === 'pharma' && e.m === 'ocean') c *= 1.5;
    cost += c;
  });
  return { cost, days };
}
function eastbound(e) { const A = NODES[e.a], B = NODES[e.b]; return ((B.lon - A.lon + 540) % 360) - 180 > 0; }

// ---------- Modifiers ----------
function mods(S, k, day) { return S.mods.filter(m => m.k === k && m.from <= day && day < m.until); }
function mod1(S, k, day, f) { return mods(S, k, day).find(f || (() => true)); }
function carbonRate(S, day) { let r = S.carbonTax; mods(S, 'levy', day).forEach(m => (r += m.rate)); return r; }
function stars(S, c) { return S.carriers[c].stars; }
function spotCap(S, m) {
  const day = S.week * 7;
  let c = MODES[m].cap;
  if (m === 'air' && stars(S, 'jet') >= 4) c *= 1.5;
  if (m === 'truck') { const d = mod1(S, 'drivers', day); if (d && stars(S, 'mm') < 4) c *= d.factor; }
  return Math.round(c);
}
function frozen(S, m, day) { const c = mod1(S, 'cyber', day, x => x.mode === m); return c ? (c.backup ? 'backup' : 'frozen') : null; }
function priceMult(S, m, day, o) {
  let x = 1;
  const f = mod1(S, 'fuel', day); if (f && (m === 'air' || m === 'truck')) x *= f.mult;
  const c = mod1(S, 'containers', day); if (c && m === 'ocean') x *= c.mult;
  if (frozen(S, m, day) === 'backup') x *= 1.3;
  const a = mod1(S, 'aircost', day); if (a && m === 'air' && !o.express) x *= a.mult;
  if (mod1(S, 'green', day) && (m === 'rail' || m === 'ocean')) x *= 0.9;
  if (m === 'air' && stars(S, 'jet') <= 2) x *= 1.15;
  if (m === 'truck' && stars(S, 'mm') <= 2) x *= 1.15;
  if (m === 'air' && o.express) x *= 2;
  return x;
}

// Evaluate one candidate path for t tonnes dispatched on `day`.
function evalPath(S, cand, t, cls, day, o) {
  o = o || {};
  const legs = [], tags = [];
  let cur = day, cost = 0, co2 = 0, ok = true, why = '';
  const rem = o.nominal ? null : {
    air: spotCap(S, 'air') - S.used.air, ocean: spotCap(S, 'ocean') - S.used.ocean,
    rail: spotCap(S, 'rail') - S.used.rail, truck: spotCap(S, 'truck') - S.used.truck,
    block: S.carriers.jet.block - S.used.block, ded: S.carriers.mm.trailers * 20 - S.used.ded,
  };
  const use = { air: 0, ocean: 0, rail: 0, truck: 0, block: 0, ded: 0 };
  cand.p.forEach((e, i) => {
    const M = MODES[e.m];
    if (i) { cur += handover(cand.p[i - 1].m, e.m); if (cand.p[i - 1].m === 'air' && e.m === 'truck' && !tags.includes('Jet-to-Door')) tags.push('Jet-to-Door'); }
    const express = e.m === 'air' && o.express;
    if (!o.nominal) {
      if (e.border && mod1(S, 'border', cur, b => b.lane === e.lane)) { ok = false; why = 'Border closed: ' + NODES[e.a].n + ' to ' + NODES[e.b].n; }
      if (frozen(S, e.m, cur) === 'frozen') { ok = false; why = MODES[e.m].carrier + ' bookings frozen (cyberattack)'; }
    }
    let km = e.km;
    if (e.canal && mod1(S, 'canal', cur, c => c.canal === e.canal)) { km = e.alt; if (!tags.includes('Canal detour')) tags.push('Canal detour'); }
    let start = cur;
    if (e.m !== 'truck') {
      const ty = mod1(S, 'typhoon', start, x => x.lands.includes(NODES[e.a].land));
      const immune = e.m === 'air' && (express || stars(S, 'jet') >= 4);
      if (ty && !immune) { start = ty.until; if (!tags.includes('Typhoon hold')) tags.push('Typhoon hold'); }
    }
    if (e.m === 'ocean') { const pc = mod1(S, 'port', start, x => x.node === e.a); if (pc) { start = pc.until; tags.push('Port closed'); } }
    let dur = M.fixed + km / M.speed + (e.border ? 3 : 0);
    if (e.m === 'air' && km > 6000 && eastbound(e)) { dur -= 0.5; if (!tags.includes('Tailwind')) tags.push('Tailwind'); }
    let end = start + dur;
    if (e.m === 'ocean') { const pc = mod1(S, 'port', end, x => x.node === e.b); if (pc) { end = pc.until + 0.5; if (!tags.includes('Port closed')) tags.push('Port closed'); } }
    let rate = M.rate * km, hand = M.hand;
    const mult = priceMult(S, e.m, start, o);
    let via = 'spot';
    if (!o.nominal) {
      if (e.m === 'air' && !express && rem.block - use.block >= t) { use.block += t; rate = 0; via = 'block'; if (!tags.includes('Block space')) tags.push('Block space'); }
      else if (e.m === 'truck' && rem.ded - use.ded >= t) { use.ded += t; rate = 0; via = 'fleet'; if (!tags.includes('Dedicated fleet')) tags.push('Dedicated fleet'); }
      else if (!express) {
        if (rem[e.m] - use[e.m] < t) { ok = false; why = why || ('No ' + M.n.toLowerCase() + ' space left this week'); }
        use[e.m] += t;
      }
    }
    if (express) tags.push('Express');
    let c = (rate + hand) * mult;
    if (cls === 'pharma' && e.m === 'ocean') c *= 1.5;
    const kg = M.co2 * km * t;
    cost += c * t + kg / 1000 * carbonRate(S, start);
    co2 += kg;
    legs.push({ a: e.a, b: e.b, m: e.m, km, start, end, lane: e.lane, rev: !!e.rev, canal: e.canal || null, border: !!e.border, via, express: !!express, risk: 0, delay: 0 });
    cur = end;
  });
  const days = cur - day;
  const shelf = shelfOf(S, cls);
  if (shelf && days > shelf) tags.push('Spoils');
  return { sig: cand.sig, key: cand.p.map(e => e.m + e.a + e.b).join('|'), label: label(cand.p), legs, cost, co2, days, arr: cur, arrWeek: Math.floor(cur / 7), ok, why, tags, use };
}
function label(p) {
  const main = p.filter(e => e.m !== 'truck').map(e => MODES[e.m].n);
  const lab = [];
  p.forEach(e => { const n = MODES[e.m].n; if (lab[lab.length - 1] !== n) lab.push(n); });
  return main.length ? lab.join(' → ') : 'Truck';
}

// ---------- Game creation ----------
function newGame(scnId, seed, opts) {
  const sc = SCENARIOS.find(s => s.id === scnId);
  if (!sc) throw new Error('Unknown scenario ' + scnId);
  seed = (seed >>> 0) || 1;
  const S = {
    v: 1, scn: scnId, seed, rs: seed, week: 0, cash: sc.cash, startCash: sc.cash,
    orders: [], ships: [], nextId: 1, mods: [], carbonTax: 0, used: null,
    carriers: { jet: { block: 0, stars: 3 }, mm: { trailers: 0, stars: 3 } },
    dcs: {}, // region -> { stock: {cls: t}, val: {cls: $} }
    weights: Object.assign({}, DEFAULT_WEIGHTS), freq: sc.freq, queued: null,
    st: { del: 0, ontime: 0, cancelled: 0, allow: 0, freight: 0, fees: 0, pen: 0, evcost: 0, co2: 0, base: 0, aff: 0, affOk: 0, tonnes: 0, revenue: 0, inv: [] },
    demand: { EU: [], NA: [], BR: [] },
    event: null, review: null, over: null, log: [], reviews: [], hist: [],
  };
  if (opts && opts.weights) S.weights = Object.assign({}, opts.weights);
  if (opts && typeof opts.freq === 'number') S.freq = opts.freq;
  startWeek(S);
  return S;
}

function log(S, kind, msg, amt) { S.log.push({ w: S.week + 1, kind, msg, amt: amt == null ? null : Math.round(amt) }); }

// ---------- Orders ----------
function makeOrder(S, cls, dest) {
  const origin = pick(S, originsFor(S, cls));
  dest = dest || pick(S, destsFor(S, cls));
  const ct = CLASSES[cls];
  const t = rint(S, ct.t[0], ct.t[1]);
  const day = S.week * 7;
  const cands = candidatePaths(origin, dest, cls);
  const ev = cands.map(c => evalPath(S, c, t, cls, day, { nominal: true }));
  const shelf = shelfOf(S, cls);
  const viable = ev.filter(x => !shelf || x.days <= shelf);
  const pool = viable.length ? viable : ev;
  const fastest = pool.reduce((a, b) => (b.days < a.days ? b : a));
  const cheapest = pool.reduce((a, b) => (b.cost < a.cost ? b : a));
  const fOff = Math.floor(fastest.arr / 7) - S.week, cOff = Math.floor(cheapest.arr / 7) - S.week;
  const u = ct.urg[0] + rand(S) * (ct.urg[1] - ct.urg[0]);
  const lead = Math.max(fOff, fOff + Math.round(u * (cOff - fOff + 1)));
  const due = S.week + lead;
  const onTime = pool.filter(x => x.arrWeek <= due);
  const base = onTime.length ? onTime.reduce((a, b) => (b.cost < a.cost ? b : a)) : fastest;
  const allowT = Math.round((base.cost / t) * (onTime.length ? 1.3 : 1.15) + 20);
  // Price tiers: what slower service is worth. A late delivery earns the price of the cheapest route that arrives that late.
  const tiers = {};
  pool.forEach(x => { const off = x.arrWeek - S.week, c = x.cost / t; if (tiers[off] == null || c < tiers[off]) tiers[off] = c; });
  const o = { id: S.nextId++, cls, origin, dest, t, week: S.week, due, allowT, baseCo2: base.co2, tiers, status: 'open', ship: null };
  S.orders.push(o);
  return o;
}
function earnedT(ord, arrWeek) {
  const off = arrWeek - ord.week;
  let best = null;
  for (const k in ord.tiers) if (+k <= off && (best == null || ord.tiers[k] < best)) best = ord.tiers[k];
  return best == null ? ord.allowT : Math.min(ord.allowT, Math.round(best * 1.3 + 20));
}
// Revenue and penalty for delivering `ord` in `arrWeek`. Used for settlement and for the booking preview.
function settle(S, ord, arrWeek, spoiled) {
  const sc = scn(S), ct = CLASSES[ord.cls];
  const late = Math.max(0, arrWeek - ord.due);
  const allow = ord.allowT * ord.t;
  const price = late ? earnedT(ord, arrWeek) * ord.t : allow;
  const pm = (sc.penaltyMult || 1) * mods(S, 'penalty', S.week * 7).reduce((x, m) => x * m.mult, 1);
  const dead = spoiled || (ct.seasonal && late > ct.seasonal);
  const rev = dead ? 0 : price;
  const pen = spoiled ? 0.5 * allow : Math.min(1, late * ct.pen * pm) * price;
  return { late, allow, rev, pen, dead };
}
function preview(S, orderId, opt) {
  const ord = S.orders.find(x => x.id === orderId);
  if (!ord) return null;
  const r = settle(S, ord, opt.arrWeek, opt.tags.includes('Spoils'));
  return { rev: r.rev, pen: r.pen, net: r.rev - r.pen - opt.cost - (opt.stockCost || 0), late: r.late };
}
function peakMult(S, w, cls) { const p = scn(S).peak; return p && p.cls === cls && w >= p.from && w <= p.to ? p.mult : 1; }
function genOrders(S) {
  const sc = scn(S), w = S.week, cls = classesOf(S);
  const wsum = cls.reduce((s, c) => s + sc.classes[c], 0);
  cls.forEach(c => {
    const lam = sc.lambda * sc.classes[c] / wsum * peakMult(S, w, c);
    const n = poisson(S, lam);
    for (let i = 0; i < n; i++) makeOrder(S, c);
  });
  mods(S, 'surge', w * 7).forEach(m => {
    const cs = cls.filter(c => destsFor(S, c).includes(m.cust));
    if (!cs.length) return;
    const n = poisson(S, (sc.lambda / 3) * (m.mult - 1));
    for (let i = 0; i < n; i++) makeOrder(S, pick(S, cs), m.cust);
  });
  if (w === 0 && !S.orders.length) makeOrder(S, cls[0]);
}

function forecast(S) {
  const sc = scn(S), cls = classesOf(S), wsum = cls.reduce((s, c) => s + sc.classes[c], 0);
  const out = [];
  for (let k = 1; k <= 4; k++) {
    const w = S.week + k; if (w >= sc.weeks) break;
    const row = { week: w, byCls: {} , total: 0 };
    cls.forEach(c => {
      const ct = CLASSES[c];
      const tt = sc.lambda * sc.classes[c] / wsum * peakMult(S, w, c) * (ct.t[0] + ct.t[1]) / 2;
      row.byCls[c] = tt; row.total += tt;
    });
    row.lo = row.total * 0.65; row.hi = row.total * 1.35;
    out.push(row);
  }
  return out;
}

// ---------- Options & booking ----------
function orderOptions(S, orderId, o) {
  const ord = S.orders.find(x => x.id === orderId);
  if (!ord || ord.status !== 'open') return [];
  const day = S.week * 7;
  const res = candidatePaths(ord.origin, ord.dest, ord.cls).map(c => evalPath(S, c, ord.t, ord.cls, day, o || {}));
  res.forEach(r => { r.onTime = r.arrWeek <= ord.due && !r.tags.includes('Spoils'); r.lateBy = Math.max(0, r.arrWeek - ord.due); });
  const dc = dcOption(S, ord);
  if (dc) res.unshift(dc);
  return res;
}
function dcOption(S, ord) {
  const reg = NODES[ord.dest].reg, node = DCS[reg], dc = S.dcs[reg];
  if (!dc || !CLASSES[ord.cls].dc || (dc.stock[ord.cls] || 0) < ord.t) return null;
  const day = S.week * 7;
  let legs = [];
  let cost = 0, co2 = 0, cur = day, ok = true, why = '';
  const tags = ['From stock'];
  const unit = dc.val[ord.cls] / dc.stock[ord.cls];
  if (node !== ord.dest) {
    const e = (ADJ[node] || []).find(x => x.b === ord.dest && x.m === 'truck');
    if (!e) return null;
    const cand = { p: [e], sig: 'stock' };
    const r = evalPath(S, cand, ord.t, ord.cls, day, {});
    legs = r.legs; cost = r.cost; co2 = r.co2; cur = r.arr; ok = r.ok; why = r.why; r.tags.forEach(t => tags.includes(t) || tags.push(t));
    return { sig: 'stock', key: 'stock', label: 'From ' + NODES[node].n + ' stock', legs, cost, co2, days: cur - day, arr: cur, arrWeek: Math.floor(cur / 7), ok, why, tags, use: r.use, stockCost: unit * ord.t, onTime: Math.floor(cur / 7) <= ord.due, lateBy: Math.max(0, Math.floor(cur / 7) - ord.due) };
  }
  return { sig: 'stock', key: 'stock', label: 'From ' + NODES[node].n + ' stock', legs: [], cost: 0, co2: 0, days: 0.5, arr: day + 0.5, arrWeek: S.week, ok: true, why: '', tags, use: {}, stockCost: unit * ord.t, onTime: true, lateBy: 0 };
}
function applyUse(S, use) { for (const k in use) S.used[k] += use[k]; }
function addRisk(S, legs) {
  legs.forEach((l, i) => {
    if (l.express) return;
    const M = MODES[l.m];
    if (rand(S) < M.risk) {
      const d = M.dmin + rand(S) * (M.dmax - M.dmin);
      l.risk = d; l.end += d;
      for (let j = i + 1; j < legs.length; j++) { legs[j].start += d; legs[j].end += d; }
    }
  });
}
function book(S, orderId, key, o) {
  if (S.event || S.over) return { ok: false, why: 'Resolve the current card first' };
  const ord = S.orders.find(x => x.id === orderId);
  if (!ord || ord.status !== 'open') return { ok: false, why: 'Order is not open' };
  const opt = orderOptions(S, orderId, o).find(x => x.key === key);
  if (!opt) return { ok: false, why: 'Route no longer available' };
  if (!opt.ok) return { ok: false, why: opt.why };
  const day = S.week * 7;
  let stockCost = 0;
  if (opt.sig === 'stock') {
    const dc = S.dcs[NODES[ord.dest].reg];
    stockCost = opt.stockCost;
    dc.stock[ord.cls] -= ord.t; dc.val[ord.cls] -= stockCost;
    if (dc.stock[ord.cls] <= 1e-9) { dc.stock[ord.cls] = 0; dc.val[ord.cls] = 0; }
  }
  applyUse(S, opt.use || {});
  const legs = opt.legs.map(l => Object.assign({}, l));
  addRisk(S, legs);
  S.cash -= opt.cost;
  const sh = { id: S.nextId++, kind: 'order', order: ord.id, cls: ord.cls, t: ord.t, origin: ord.origin, dest: ord.dest, legs, dispatch: day,
    plannedArr: opt.arr, cost: opt.cost, stockCost, co2: opt.co2, label: opt.label, tags: opt.tags.slice(), week: S.week, affected: false, done: false };
  if (!legs.length) sh.plannedArr = opt.arr;
  S.ships.push(sh);
  ord.status = 'shipped'; ord.ship = sh.id;
  log(S, 'book', `Order #${ord.id} ${CLASSES[ord.cls].n} ${ord.t} t ${NODES[ord.origin].n} → ${NODES[ord.dest].n} by ${opt.label}${o && o.express ? ' (Express)' : ''}; ETA week ${opt.arrWeek + 1}, due week ${ord.due + 1}`, -opt.cost);
  return { ok: true, ship: sh };
}

function stockOptions(S, reg, cls, origin, t, o) {
  const dest = DCS[reg], day = S.week * 7;
  return candidatePaths(origin, dest, cls).map(c => evalPath(S, c, t, cls, day, o || {}));
}
function bookStock(S, reg, cls, origin, t, key, o) {
  if (S.event || S.over) return { ok: false, why: 'Resolve the current card first' };
  if (!S.dcs[reg]) return { ok: false, why: 'Open the distribution centre first' };
  if (!CLASSES[cls].dc) return { ok: false, why: CLASSES[cls].n + ' cannot be stored' };
  const opt = stockOptions(S, reg, cls, origin, t, o).find(x => x.key === key);
  if (!opt) return { ok: false, why: 'Route no longer available' };
  if (!opt.ok) return { ok: false, why: opt.why };
  applyUse(S, opt.use);
  const legs = opt.legs.map(l => Object.assign({}, l));
  addRisk(S, legs);
  S.cash -= opt.cost;
  const sh = { id: S.nextId++, kind: 'stock', reg, cls, t, origin, dest: DCS[reg], legs, dispatch: S.week * 7, plannedArr: opt.arr,
    cost: opt.cost, stockCost: 0, co2: opt.co2, label: opt.label, tags: opt.tags.slice(), week: S.week, affected: false, done: false };
  S.ships.push(sh);
  log(S, 'stock', `Stock ${CLASSES[cls].n} ${t} t ${NODES[origin].n} → ${NODES[DCS[reg]].n} DC by ${opt.label}`, -opt.cost);
  return { ok: true, ship: sh };
}
function openDC(S, reg) {
  if (S.dcs[reg] || !DCS[reg]) return false;
  S.dcs[reg] = { stock: {}, val: {}, opened: S.week };
  log(S, 'dc', `Leased ${REGIONS[reg]} distribution centre at ${NODES[DCS[reg]].n} ($4k/week)`, 0);
  return true;
}
function setContract(S, c, v) {
  const C = S.carriers[c];
  if (c === 'jet') {
    v = clamp(Math.round(v), 0, 60);
    if (v < S.used.block) return { ok: false, why: 'Already using ' + S.used.block + ' t of block space this week' };
    if (v < C.block) { C.stars = clamp(C.stars - 0.5, 1, 5); log(S, 'contract', `Cut Jet Stream block space to ${v} t/week (rating −0.5)`); }
    else if (v > C.block) log(S, 'contract', `Jet Stream block space set to ${v} t/week`);
    C.block = v;
  } else {
    v = clamp(Math.round(v), 0, 8);
    if (v * 20 < S.used.ded) return { ok: false, why: 'Trailers already in use this week' };
    if (v < C.trailers) { C.stars = clamp(C.stars - 0.5, 1, 5); log(S, 'contract', `Cut Mile Markers dedicated fleet to ${v} trailers (rating −0.5)`); }
    else if (v > C.trailers) log(S, 'contract', `Mile Markers dedicated fleet set to ${v} trailers`);
    C.trailers = v;
  }
  return { ok: true };
}
const FEES = { block: 2600, trailer: 900, dc: 4000, hold: 5 };

// ---------- Events ----------
function activeShips(S) { return S.ships.filter(s => !s.done); }
function shift(sh, i, d) {
  const now = sh._now;
  sh.legs.forEach((l, j) => {
    if (j < i) return;
    if (j === i && l.start <= now) l.end += d; else { l.start += d; l.end += d; }
  });
  sh.legs[i].delay += d;
}
function forLegs(S, pred, fn) {
  const now = S.week * 7;
  let n = 0, t = 0;
  activeShips(S).forEach(sh => {
    sh._now = now;
    for (let i = 0; i < sh.legs.length; i++) {
      const l = sh.legs[i];
      if (l.end <= now) continue;
      if (pred(l, sh)) { if (fn(l, sh, i) !== false) { sh.affected = true; n++; t += sh.t; } break; }
    }
    delete sh._now;
  });
  return { n, t };
}
const EVENTS = {
  canal: {
    title: 'Suez Canal blocked', modes: ['ocean'],
    make: (S, p) => ({ canal: 'suez', dur: (p && p.dur) || rint(S, 1, 3) }),
    desc: e => 'A grounded ship blocks the Suez Canal. Asia–Europe and India–US East Coast sailings are stuck. Reopening is expected in 1 to 3 weeks; nobody knows exactly.',
    options: [
      { l: 'Wait it out', d: 'No extra cost. Ships queue at the canal until it reopens.',
        apply(S, e) { const until = S.week * 7 + e.dur * 7; S.mods.push({ k: 'canal', canal: 'suez', from: S.week * 7, until });
          const r = forLegs(S, l => l.canal === 'suez' && l.m === 'ocean' && l.start < until, (l, sh, i) => { const now = S.week * 7; const d = until - Math.max(l.start, now); if (d <= 0) return false; sh._now = now; shift(sh, i, d); });
          return `${r.n} shipments wait at the canal. It reopens after ${e.dur} week${e.dur > 1 ? 's' : ''}.`; } },
      { l: 'Reroute ships via the Cape', d: '$40 per tonne on affected cargo. Adds about 9 to 13 days, but the delay is certain.',
        apply(S, e) { const until = S.week * 7 + e.dur * 7; S.mods.push({ k: 'canal', canal: 'suez', from: S.week * 7, until });
          let cost = 0;
          const r = forLegs(S, l => l.canal === 'suez' && l.m === 'ocean' && l.start < until, (l, sh, i) => { const edge = EDGES.find(x => x.lane === l.lane && x.m === 'ocean'); const extra = (edge.alt - edge.km) / MODES.ocean.speed; cost += 40 * sh.t; l.km = edge.alt; sh._now = S.week * 7; shift(sh, i, extra); });
          S.cash -= cost; S.st.evcost += cost;
          return `${r.n} shipments rerouted around Africa for ${money(cost)}. The canal reopens after ${e.dur} week${e.dur > 1 ? 's' : ''}.`; } },
    ],
  },
  port: {
    title: 'Port strike', modes: ['ocean', 'truck'],
    make: (S) => { const ports = ['RTM', 'LAX', 'NYC', 'SSZ']; return { node: pick(S, ports), dur: rint(S, 2, 4) }; },
    desc: e => `Dock workers at ${NODES[e.node].n} walk out. The port is closed to ships for 2 to 4 weeks.`,
    options: [
      { l: 'Wait for the port to reopen', d: 'No extra cost. Ships for this port anchor offshore.',
        apply(S, e) { return portStrike(S, e, false); } },
      { l: 'Divert to another port and truck the gap', d: '$120 per tonne on affected cargo. Adds about 3 days.',
        apply(S, e) { return portStrike(S, e, true); } },
    ],
  },
  typhoon: {
    title: 'Typhoon in the South China Sea', modes: ['ocean', 'air', 'rail'],
    make: () => ({}),
    desc: () => 'A typhoon will close ports and airports in southern China and Vietnam for a week. Departures from Shenzhen and Ho Chi Minh City wait until it passes.',
    options: [
      { l: 'Hold cargo until it passes', d: 'No cost. Anything leaving Shenzhen or Ho Chi Minh City this week waits 7 days (Express air and 4-star Jet Stream partners still fly).',
        apply(S) { return typhoon(S, false); } },
      { l: 'Pay to load ahead of landfall', d: '$60 per tonne on cargo already booked. Each shipment has a 50% chance to get out before the storm.',
        apply(S) { return typhoon(S, true); } },
    ],
  },
  fuel: {
    title: 'Fuel price spike', modes: ['air', 'truck'],
    make: () => ({ dur: 4 }),
    desc: () => 'Jet fuel and diesel jump. Jet Stream and Mile Markers Freight add a 40% surcharge for 4 weeks.',
    options: [
      { l: 'Absorb the surcharge', d: 'Air and truck cost 40% more for 4 weeks.',
        apply(S, e) { S.mods.push({ k: 'fuel', mult: 1.4, from: S.week * 7, until: (S.week + e.dur) * 7 }); return 'Air and truck surcharge of 40% for 4 weeks.'; } },
      { l: 'Buy a fuel hedge for $60k', d: 'Pay $60k now; the surcharge drops to 15%.',
        apply(S, e) { S.cash -= 60000; S.st.evcost += 60000; S.mods.push({ k: 'fuel', mult: 1.15, from: S.week * 7, until: (S.week + e.dur) * 7 }); return 'Hedge bought for $60k. Surcharge 15% for 4 weeks.'; } },
    ],
  },
  border: {
    title: 'Border closure', modes: ['rail', 'truck'],
    make: (S) => ({ lane: pick(S, ['rail:CKG-DUI', 'rail:KCK-MTY']), dur: rint(S, 2, 6) }),
    desc: e => `Customs halts trains on the ${laneName(e.lane)} corridor for 2 to 6 weeks. No new bookings on it until it reopens.`,
    options: [
      { l: 'Wait at the border', d: 'No extra cost. Trains already on the corridor wait until it reopens.',
        apply(S, e) { return border(S, e, false); } },
      { l: 'Pay for expedited customs', d: '$50 per tonne on affected cargo. Each train has a 60% chance to clear in 5 days.',
        apply(S, e) { return border(S, e, true); } },
    ],
  },
  drivers: {
    title: 'Driver shortage', modes: ['truck'],
    make: () => ({ dur: 3 }),
    desc: () => 'Truck drivers are scarce. Mile Markers Freight can only offer half its usual spot capacity for 3 weeks. Your dedicated fleet is not affected, and a 4-star rating keeps full capacity.',
    options: [
      { l: 'Live with half capacity', d: 'Spot trucking capacity falls 50% for 3 weeks.',
        apply(S, e) { S.mods.push({ k: 'drivers', factor: 0.5, from: S.week * 7, until: (S.week + e.dur) * 7 }); return 'Spot trucking capacity halved for 3 weeks.'; } },
      { l: 'Fund a $40k driver bonus', d: 'Capacity only falls 25%.',
        apply(S, e) { S.cash -= 40000; S.st.evcost += 40000; S.mods.push({ k: 'drivers', factor: 0.75, from: S.week * 7, until: (S.week + e.dur) * 7 }); return 'Driver bonus paid. Capacity down 25% for 3 weeks.'; } },
    ],
  },
  surge: {
    title: 'Demand surge', modes: [],
    make: (S) => { const ds = [...new Set(classesOf(S).flatMap(c => destsFor(S, c)))]; return { cust: pick(S, ds) }; },
    desc: e => `${NODES[e.cust].cust || NODES[e.cust].n} in ${NODES[e.cust].n} wants to triple its orders for the next 2 weeks.`,
    options: [
      { l: 'Accept every order', d: 'Orders from this customer triple for 2 weeks.',
        apply(S, e) { S.mods.push({ k: 'surge', cust: e.cust, mult: 3, from: S.week * 7, until: (S.week + 2) * 7 }); return 'Accepted. Expect up to 3× orders for 2 weeks.'; } },
      { l: 'Ration to 1.5× volume', d: 'Fewer extra orders, but the customer charges a $30k service-failure fee.',
        apply(S, e) { S.cash -= 30000; S.st.evcost += 30000; S.mods.push({ k: 'surge', cust: e.cust, mult: 1.5, from: S.week * 7, until: (S.week + 2) * 7 }); return 'Rationed. $30k fee paid; orders up 50% for 2 weeks.'; } },
    ],
  },
  cyber: {
    title: 'Cyberattack on a carrier', modes: ['ocean', 'rail'],
    make: (S) => ({ mode: pick(S, ['ocean', 'rail']), dur: 2 }),
    desc: e => `${MODES[e.mode].carrier}'s booking system is down for 2 weeks. Cargo already moving keeps moving, but no new ${MODES[e.mode].n.toLowerCase()} bookings can be made.`,
    options: [
      { l: 'Wait for systems to recover', d: `No cost. No new bookings on that mode for 2 weeks.`,
        apply(S, e) { S.mods.push({ k: 'cyber', mode: e.mode, backup: false, from: S.week * 7, until: (S.week + e.dur) * 7 }); return `${MODES[e.mode].n} bookings frozen for 2 weeks.`; } },
      { l: 'Activate a backup carrier for $80k', d: 'Pay $80k now; bookings continue at 30% higher rates.',
        apply(S, e) { S.cash -= 80000; S.st.evcost += 80000; S.mods.push({ k: 'cyber', mode: e.mode, backup: true, from: S.week * 7, until: (S.week + e.dur) * 7 }); return `Backup ${MODES[e.mode].n.toLowerCase()} carrier active at +30% for 2 weeks.`; } },
    ],
  },
  containers: {
    title: 'Container shortage', modes: ['ocean'],
    make: () => ({ dur: 3 }),
    desc: () => 'Empty containers are stuck in the wrong ports. Ocean rates double for 3 weeks.',
    options: [
      { l: 'Pay spot rates', d: 'Ocean costs double for 3 weeks.',
        apply(S, e) { S.mods.push({ k: 'containers', mult: 2, from: S.week * 7, until: (S.week + e.dur) * 7 }); return 'Ocean rates doubled for 3 weeks.'; } },
      { l: 'Pre-book containers for $50k', d: 'Pay $50k now; ocean costs rise only 20%.',
        apply(S, e) { S.cash -= 50000; S.st.evcost += 50000; S.mods.push({ k: 'containers', mult: 1.2, from: S.week * 7, until: (S.week + e.dur) * 7 }); return 'Containers secured. Ocean +20% for 3 weeks.'; } },
    ],
  },
  carbon: {
    title: 'New carbon tax', modes: ['air', 'ocean', 'rail', 'truck'],
    make: () => ({ rate: 60 }),
    desc: () => 'Regulators add a carbon price of $60 per tonne of CO2 on every shipment, permanently.',
    options: [
      { l: 'Comply', d: 'All shipments pay $60 per tonne of CO2 from now on.',
        apply(S, e) { S.carbonTax += e.rate; return `Carbon tax now $${S.carbonTax} per tonne of CO2.`; } },
      { l: 'Invest $150k in efficiency', d: 'Pay $150k now; the tax applies at 75% ($45 per tonne).',
        apply(S, e) { S.cash -= 150000; S.st.evcost += 150000; S.carbonTax += Math.round(e.rate * 0.75); return `Efficiency programme funded. Carbon tax now $${S.carbonTax} per tonne of CO2.`; } },
    ],
  },
};
function laneName(lane) { const [a, b] = lane.split(':')[1].split('-'); return NODES[a].n + '–' + NODES[b].n; }
function portStrike(S, e, divert) {
  const now = S.week * 7, until = now + e.dur * 7;
  S.mods.push({ k: 'port', node: e.node, from: now, until });
  let cost = 0;
  const r = forLegs(S, l => l.m === 'ocean' && ((l.b === e.node && l.end >= now && l.end < until) || (l.a === e.node && l.start >= now && l.start < until)), (l, sh, i) => {
    sh._now = now;
    if (divert) { cost += 120 * sh.t; shift(sh, i, 3); }
    else { const d = l.b === e.node ? until - l.end + 0.5 : until - l.start; shift(sh, i, d); }
  });
  if (divert) { S.cash -= cost; S.st.evcost += cost; return `${r.n} shipments diverted for ${money(cost)}. ${NODES[e.node].n} stays closed for ${e.dur} weeks.`; }
  return `${r.n} shipments wait. ${NODES[e.node].n} is closed for ${e.dur} weeks.`;
}
function typhoon(S, pay) {
  const now = S.week * 7, until = now + 7;
  S.mods.push({ k: 'typhoon', lands: ['CN', 'VN'], from: now, until });
  let cost = 0, escaped = 0;
  const r = forLegs(S, (l) => l.m !== 'truck' && ['CN', 'VN'].includes(NODES[l.a].land) && l.start >= now && l.start < until && !(l.m === 'air' && (l.express || stars(S, 'jet') >= 4)), (l, sh, i) => {
    sh._now = now;
    if (pay) { cost += 60 * sh.t; if (rand(S) < 0.5) { escaped++; return false; } }
    shift(sh, i, until - l.start);
  });
  if (pay) { S.cash -= cost; S.st.evcost += cost; return `Paid ${money(cost)}. ${escaped} shipments got out; ${r.n} are held for the storm.`; }
  return `${r.n} shipments held until the typhoon passes.`;
}
function border(S, e, pay) {
  const now = S.week * 7, until = now + e.dur * 7;
  S.mods.push({ k: 'border', lane: e.lane, from: now, until });
  let cost = 0, cleared = 0;
  const r = forLegs(S, l => l.lane === e.lane && l.start < until, (l, sh, i) => {
    sh._now = now;
    let d = until - Math.max(l.start, now);
    if (pay) { cost += 50 * sh.t; if (rand(S) < 0.6) { d = Math.min(d, 5); cleared++; } }
    if (d > 0) shift(sh, i, d);
  });
  if (pay) { S.cash -= cost; S.st.evcost += cost; return `Paid ${money(cost)}. ${cleared} of ${r.n} trains clear in 5 days. The corridor reopens after ${e.dur} weeks.`; }
  return `${r.n} trains wait at the border. The corridor reopens after ${e.dur} weeks.`;
}
function rollEvent(S) {
  const sc = scn(S), w = S.week;
  let k = null, params = null;
  if (sc.script && sc.script[w]) { k = sc.script[w].k; params = sc.script[w]; }
  else if (S.queued) { k = S.queued; S.queued = null; }
  else if (sc.events.length && w > 0 && rand(S) < S.freq) {
    const day = w * 7;
    const pool = sc.events.filter(x => {
      if (x === 'canal') return !mod1(S, 'canal', day);
      if (x === 'carbon') return S.carbonTax < 120 && !sc.carbon;
      if (['fuel', 'drivers', 'containers', 'typhoon'].includes(x)) return !mod1(S, x, day);
      if (x === 'cyber') return !mod1(S, 'cyber', day);
      return true;
    });
    if (pool.length) k = pick(S, pool);
  }
  if (!k) return;
  const E = EVENTS[k];
  S.event = Object.assign({ k }, E.make(S, params));
}
function chooseEvent(S, idx) {
  if (!S.event) return null;
  const E = EVENTS[S.event.k], opt = E.options[idx];
  if (!opt) return null;
  const msg = opt.apply(S, S.event);
  log(S, 'event', `${E.title}: chose "${opt.l}". ${msg}`);
  S.event = null;
  return msg;
}

// ---------- Weekly cycle ----------
function startWeek(S) {
  const sc = scn(S);
  S.used = { air: 0, ocean: 0, rail: 0, truck: 0, block: 0, ded: 0 };
  if (sc.carbon && sc.carbon[S.week] != null) { S.carbonTax = sc.carbon[S.week]; if (S.week) log(S, 'carbon', `Carbon tax rises to $${S.carbonTax} per tonne of CO2`); }
  S.mods = S.mods.filter(m => m.until > S.week * 7);
  genOrders(S);
  rollEvent(S);
  if (S.week > 0 && S.week % 13 === 0) quarterlyReview(S);
}
function deliver(S, sh) {
  sh.done = true;
  const last = sh.legs.length ? sh.legs[sh.legs.length - 1].end : sh.plannedArr;
  sh.arr = last; sh.arrWeek = Math.floor(last / 7);
  S.st.freight += sh.cost + sh.stockCost; S.st.co2 += sh.co2;
  if (sh.kind === 'stock') {
    const dc = S.dcs[sh.reg];
    dc.stock[sh.cls] = (dc.stock[sh.cls] || 0) + sh.t;
    dc.val[sh.cls] = (dc.val[sh.cls] || 0) + 0; // freight already counted in KPI cost when it lands
    log(S, 'arrive', `${sh.t} t ${CLASSES[sh.cls].n} arrived at ${NODES[sh.dest].n} DC`);
    return;
  }
  const ord = S.orders.find(o => o.id === sh.order);
  const shelf = shelfOf(S, sh.cls);
  const spoiled = !!shelf && (last - sh.dispatch) > shelf;
  const { late, allow, rev, pen } = settle(S, ord, sh.arrWeek, spoiled);
  S.cash += rev - pen;
  S.st.revenue += rev; S.st.pen += pen; S.st.allow += allow; S.st.short = (S.st.short || 0) + (allow - rev); S.st.del++; S.st.tonnes += sh.t; S.st.base += ord.baseCo2;
  const ok = late === 0 && !spoiled;
  if (ok) S.st.ontime++;
  if (sh.affected) { S.st.aff++; if (ok) S.st.affOk++; }
  ord.status = 'delivered'; ord.late = late; ord.spoiled = spoiled; ord.rev = rev; ord.pen = pen;
  const what = spoiled ? 'spoiled on arrival' : late ? `${late} week${late > 1 ? 's' : ''} late` : 'on time';
  log(S, 'deliver', `Order #${ord.id} delivered to ${NODES[ord.dest].n} ${what}`, rev - pen);
}
function endWeek(S) {
  if (S.over) return;
  if (S.event) return { ok: false, why: 'Resolve the disruption card first' };
  if (S.review) S.review = null;
  const d1 = (S.week + 1) * 7;
  // fixed weekly costs
  const C = S.carriers;
  let fees = C.jet.block * FEES.block + C.mm.trailers * FEES.trailer;
  let hold = 0;
  for (const r in S.dcs) { fees += FEES.dc; for (const c in S.dcs[r].stock) hold += S.dcs[r].stock[c] * FEES.hold; }
  fees += hold;
  let credit = 0;
  if (C.mm.trailers && S.used.ded >= C.mm.trailers * 10) credit = C.mm.trailers * 300;
  S.cash -= fees - credit; S.st.fees += fees - credit;
  if (fees) log(S, 'fees', `Weekly contracts, distribution centres and storage${credit ? `; backhaul credit ${money(credit)}` : ''}`, -(fees - credit));
  // deliveries
  activeShips(S).forEach(sh => {
    const last = sh.legs.length ? sh.legs[sh.legs.length - 1].end : sh.plannedArr;
    if (last < d1) deliver(S, sh);
  });
  // stale orders
  S.orders.forEach(o => {
    if (o.status === 'open' && S.week >= o.due + 4) {
      const ct = CLASSES[o.cls], allow = o.allowT * o.t;
      const pen = Math.min(1, 4 * ct.pen * (scn(S).penaltyMult || 1)) * allow;
      o.status = 'cancelled'; o.pen = pen;
      S.cash -= pen; S.st.pen += pen; S.st.cancelled++;
      log(S, 'cancel', `Order #${o.id} cancelled by ${NODES[o.dest].n} after 4 weeks overdue`, -pen);
    }
  });
  // demand history (tonnes ordered this week per region, storable classes)
  ['EU', 'NA', 'BR'].forEach(r => {
    const t = S.orders.filter(o => o.week === S.week && NODES[o.dest].reg === r && CLASSES[o.cls].dc).reduce((s, o) => s + o.t, 0);
    S.demand[r].push(t);
  });
  // inventory health sample
  const regs = Object.keys(S.dcs);
  if (regs.length) {
    const vals = regs.map(r => {
      const stock = Object.values(S.dcs[r].stock).reduce((a, b) => a + b, 0);
      const h = S.demand[r].slice(-6); const avg = Math.max(5, h.reduce((a, b) => a + b, 0) / Math.max(1, h.length));
      const cover = stock / avg;
      return cover < 0.5 ? 60 + 80 * cover : cover <= 3 ? 100 : Math.max(0, 100 - 20 * (cover - 3));
    });
    S.st.inv.push(vals.reduce((a, b) => a + b, 0) / vals.length);
  } else S.st.inv.push(75);
  // carrier ratings
  const airT = S.used.air + S.used.block, truckT = S.used.truck + S.used.ded;
  const jet = C.jet, mm = C.mm;
  let dj = 0, dm = 0;
  if (jet.block) dj += S.used.block >= jet.block * 0.8 ? 0.15 : S.used.block < jet.block * 0.3 ? -0.05 : 0;
  if (airT >= 20) dj += 0.05;
  if (mm.trailers) dm += S.used.ded >= mm.trailers * 16 ? 0.15 : S.used.ded < mm.trailers * 6 ? -0.05 : 0;
  if (truckT >= 40) dm += 0.05;
  if (S.cash < 0) { dj -= 0.5; dm -= 0.5; }
  jet.stars = clamp(Math.round((jet.stars + dj) * 100) / 100, 1, 5);
  mm.stars = clamp(Math.round((mm.stars + dm) * 100) / 100, 1, 5);
  const k = kpis(S);
  S.hist.push({ w: S.week, cash: Math.round(S.cash), score: k.score });
  S.week++;
  const sc = scn(S);
  if (S.cash < 0) { S.over = 'bankrupt'; log(S, 'end', 'Cash ran out. The board ends your tenure.'); return { ok: true }; }
  if (S.week >= sc.weeks) {
    // Cargo still moving lands on its current schedule so every booked order counts in the final score.
    const moving = activeShips(S);
    if (moving.length) log(S, 'end', `${moving.length} shipment${moving.length > 1 ? 's' : ''} still in transit settled on schedule for the final score`);
    moving.sort((a, b) => a.legs.length && b.legs.length ? a.legs[a.legs.length - 1].end - b.legs[b.legs.length - 1].end : 0).forEach(sh => deliver(S, sh));
    S.over = 'done';
    log(S, 'end', `Scenario complete. Final score ${kpis(S).score}.`);
    return { ok: true };
  }
  startWeek(S);
  return { ok: true };
}

// ---------- KPIs ----------
function kpis(S) {
  const st = S.st;
  const n = st.del + st.cancelled;
  const otifPct = n ? st.ontime / n : 1;
  const otif = n ? clamp((otifPct - 0.5) * 200, 0, 100) : 100;
  const costNum = st.freight + st.fees + st.pen + st.evcost + (st.short || 0);
  const ratio = st.allow ? costNum / st.allow : 0.8;
  const cost = st.allow ? clamp((1.25 - ratio) / 0.55 * 100, 0, 100) : 80;
  const cr = st.base ? st.co2 / st.base : 1;
  const co2 = st.base ? clamp(100 - (cr - 1) * 50, 0, 100) : 100;
  const inv = st.inv.length ? st.inv.reduce((a, b) => a + b, 0) / st.inv.length : 75;
  const res = st.aff ? 100 * st.affOk / st.aff : 100;
  const W = S.weights, wsum = Object.values(W).reduce((a, b) => a + b, 0) || 1;
  const vals = { otif, cost, co2, inv, res };
  const score = Math.round(Object.keys(vals).reduce((s, k) => s + vals[k] * (W[k] || 0), 0) / wsum);
  return { otif: Math.round(otif), cost: Math.round(cost), co2: Math.round(co2), inv: Math.round(inv), res: Math.round(res), score,
    raw: { otifPct, ratio, cr, costNum, n, aff: st.aff } };
}
function grade(v) { return v >= 85 ? 'A' : v >= 70 ? 'B' : v >= 55 ? 'C' : v >= 40 ? 'D' : 'F'; }
function quarterlyReview(S) {
  const k = kpis(S), now = S.week * 7, until = now + 13 * 7;
  const items = [];
  // CFO
  if (k.cost >= 70) { S.cash += 200000; items.push({ who: 'CFO', kpi: 'cost', g: grade(k.cost), fx: 'Budget top-up of $200k' }); }
  else if (k.cost < 45) { S.mods.push({ k: 'aircost', mult: 1.25, from: now, until }); items.push({ who: 'CFO', kpi: 'cost', g: grade(k.cost), fx: 'Cost freeze: spot air costs 25% more next quarter (Express exempt)' }); }
  else items.push({ who: 'CFO', kpi: 'cost', g: grade(k.cost), fx: 'No change' });
  // Customers
  if (k.otif >= 80) { S.mods.push({ k: 'penalty', mult: 0.75, from: now, until }); items.push({ who: 'Customers', kpi: 'otif', g: grade(k.otif), fx: 'Preferred supplier: late penalties 25% lower next quarter' }); }
  else if (k.otif < 50) { S.mods.push({ k: 'penalty', mult: 1.5, from: now, until }); items.push({ who: 'Customers', kpi: 'otif', g: grade(k.otif), fx: 'Penalty clause: late penalties 50% higher next quarter' }); }
  else items.push({ who: 'Customers', kpi: 'otif', g: grade(k.otif), fx: 'No change' });
  // Board / sustainability
  if (k.co2 >= 75) { S.mods.push({ k: 'green', from: now, until }); items.push({ who: 'Board', kpi: 'co2', g: grade(k.co2), fx: 'Green-freight subsidy: rail and ocean 10% cheaper next quarter' }); }
  else if (k.co2 < 45) { S.mods.push({ k: 'levy', rate: 80, from: now, until }); items.push({ who: 'Board', kpi: 'co2', g: grade(k.co2), fx: 'Emissions levy: extra $80 per tonne of CO2 next quarter' }); }
  else items.push({ who: 'Board', kpi: 'co2', g: grade(k.co2), fx: 'No change' });
  // CEO / risk
  if (k.res >= 80 && S.st.aff) { S.cash += 100000; items.push({ who: 'CEO', kpi: 'res', g: grade(k.res), fx: 'Risk fund of $100k for strong recovery' }); }
  else items.push({ who: 'CEO', kpi: 'res', g: grade(k.res), fx: S.st.aff ? 'No change' : 'No disruptions tested you yet' });
  S.review = { week: S.week, q: S.week / 13, k, items };
  S.reviews.push(S.review);
  log(S, 'review', `Quarter ${S.week / 13} stakeholder review: ` + items.map(i => `${i.who} ${i.g} (${i.fx})`).join('; '));
}

// ---------- Queries ----------
function eta(S, sh) {
  const now = S.week * 7;
  if (!sh.legs.length) return sh.plannedArr;
  let hidden = 0;
  sh.legs.forEach(l => { if (l.start > now) hidden += l.risk; });
  return sh.legs[sh.legs.length - 1].end - hidden;
}
function position(S, sh) {
  const now = S.week * 7;
  if (!sh.legs.length) return { i: -1, f: 1 };
  for (let i = 0; i < sh.legs.length; i++) {
    const l = sh.legs[i];
    if (now < l.start) return { i, f: 0, waiting: true };
    if (now < l.end) return { i, f: clamp((now - l.start) / (l.end - l.start), 0, 1) };
  }
  return { i: sh.legs.length - 1, f: 1 };
}
function money(x) {
  const s = x < 0 ? '−' : '', a = Math.abs(x);
  if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2) + 'M';
  if (a >= 1e4) return s + '$' + Math.round(a / 1e3) + 'k';
  if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(1) + 'k';
  return s + '$' + Math.round(a);
}
function logCSV(S) {
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  return ['Week,Type,Detail,Cash effect ($)'].concat(S.log.map(r => [r.w, r.kind, q(r.msg), r.amt == null ? '' : r.amt].join(','))).join('\n');
}

G.FL = {
  NODES, REGIONS, DCS, MODES, OCEAN, RAIL, CLASSES, SCENARIOS, EVENTS, DEFAULT_WEIGHTS, KPI_NAMES, FEES, ALL_EVENTS,
  newGame, orderOptions, preview, book, stockOptions, bookStock, openDC, setContract, chooseEvent, endWeek, kpis, grade,
  forecast, eta, position, money, logCSV, spotCap, classesOf, originsFor, destsFor, shelfOf, carbonRate, laneName, mods: (S, k) => mods(S, k, S.week * 7),
  scenario: scn, candidatePaths,
};
})(typeof window !== 'undefined' ? window : globalThis);
