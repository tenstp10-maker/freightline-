/* Freightline UI: renders the game for phones and desktops. Depends on window.FL from the engine. */
(function () {
'use strict';
const FL = window.FL, N = FL.NODES, money = FL.money;
const app = document.getElementById('app');
const KEY = 'freightline-save-v1', BEST = 'freightline-best-v1';
const store = {
  get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
  del(k) { try { window.localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } },
};
let S = null;
const ui = { tab: 'orders', sheet: null, toast: null, view: 'world', express: false, coachOff: {}, seed: '' };
let toastTimer = null;
const framed = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MODE_COL = { air: 'var(--air)', ocean: 'var(--ocean)', rail: 'var(--rail)', truck: 'var(--truck)' };
const wk = w => 'Week ' + (w + 1);
const tonnes = kg => (kg / 1000 >= 100 ? Math.round(kg / 1000) : (kg / 1000).toFixed(1)) + ' t CO₂';

function save() { if (S) store.set(KEY, JSON.stringify(S)); }
function loadSave() {
  const t = store.get(KEY); if (!t) return null;
  try { const s = JSON.parse(t); if (s && s.v === 1 && FL.SCENARIOS.some(x => x.id === s.scn)) return s; } catch (e) { /* corrupt save */ }
  return null;
}
function bests() { try { return JSON.parse(store.get(BEST) || '{}') || {}; } catch (e) { return {}; } }
function toast(msg) {
  ui.toast = msg; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = null; render(); }, 4500);
}

// ---------- Start screen ----------
function startScreen() {
  const saved = loadSave(), b = bests();
  return `<div class="start">
    <div class="brand big">${logo()}<div><h1>Freightline</h1><p>Run a global supply chain by air, ocean, rail and truck.</p></div></div>
    ${saved && !saved.over ? `<div class="card cont"><div><b>Continue</b><div class="muted">${esc(FL.SCENARIOS.find(s => s.id === saved.scn).name)} · ${wk(saved.week)} of ${FL.SCENARIOS.find(s => s.id === saved.scn).weeks} · ${money(saved.cash)}</div></div><button class="btn primary" data-a="continue">Continue</button></div>` : ''}
    <div class="card seed"><label for="seed"><b>Team code</b> <span class="muted">(optional)</span></label>
      <div class="muted small">Teams that enter the same code get the same orders and disruptions, so scores are comparable.</div>
      <input id="seed" inputmode="numeric" maxlength="9" placeholder="Random" value="${esc(ui.seed)}" data-c="seed"></div>
    <h2 class="sec">Scenarios</h2>
    ${FL.SCENARIOS.map(sc => `<div class="card scn">
      <div class="scn-h"><span class="num">${sc.id}</span><div><b>${esc(sc.name)}</b><div class="muted small">${sc.weeks} weeks · ${esc(sc.lesson)}</div></div></div>
      <p>${esc(sc.brief)}</p>
      <div class="row"><span class="muted small">${b[sc.id] != null ? 'Best score ' + b[sc.id] : 'Not played yet'}</span><button class="btn primary" data-a="start" data-id="${sc.id}">Play</button></div>
    </div>`).join('')}
    <p class="muted small foot">Jet Stream and Mile Markers Freight are the featured carriers. Every company, customer and figure in the game is invented or simplified for training.</p>
  </div>`;
}
function logo() {
  return `<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="var(--accent)"/><path d="M8 26h24M8 26l4-10h10l4 10M22 16l6-6 4 2-5 6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="13" cy="29" r="2" fill="#fff"/><circle cx="27" cy="29" r="2" fill="#fff"/></svg>`;
}

// ---------- Frame ----------
function header() {
  const sc = FL.scenario(S), k = FL.kpis(S);
  return `<header>
    <div class="brand">${logo()}<div><b>Freightline</b><div class="muted small">${esc(sc.name)}</div></div></div>
    <div class="hstats">
      <div><span class="muted small">Week</span><b>${Math.min(S.week + 1, sc.weeks)}/${sc.weeks}</b></div>
      <div><span class="muted small">Cash</span><b class="${S.cash < 100000 ? 'neg' : ''}">${money(S.cash)}</b></div>
      <div><span class="muted small">Score</span><b>${k.score}</b></div>
      <button class="icon" data-a="sheet" data-s="settings" aria-label="Settings and facilitator controls">${gear()}</button>
    </div>
  </header>`;
}
function gear() { return `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1L15 3.4h-4L10.7 6a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L4.6 11a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.7 1l.3 2.6h4l.3-2.6a7 7 0 0 0 1.7-1l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>`; }
const TABS = [['orders', 'Orders'], ['map', 'Map'], ['ships', 'In transit'], ['network', 'Network'], ['score', 'Score']];
function tabbar() {
  const open = S.orders.filter(o => o.status === 'open').length;
  return `<nav class="tabs">${TABS.map(([id, l]) => `<button class="${ui.tab === id ? 'on' : ''}" data-a="tab" data-t="${id}">${l}${id === 'orders' && open ? `<span class="badge">${open}</span>` : ''}</button>`).join('')}</nav>`;
}
function footer() {
  if (S.over) return '';
  const open = S.orders.filter(o => o.status === 'open').length;
  return `<div class="endbar"><div class="muted small">${open ? `${open} order${open > 1 ? 's' : ''} not booked` : 'All orders booked'}</div>
    <button class="btn primary" data-a="end" ${S.event ? 'disabled' : ''}>End ${wk(S.week).toLowerCase()} →</button></div>`;
}

// ---------- Orders tab ----------
function coach() {
  const sc = FL.scenario(S);
  if (!sc.tutorial || ui.coachOff[S.week]) return '';
  const tips = [
    'Each card is an order from a customer. Tap one to compare routes. Air is fast and expensive; ocean is cheap and slow; rail sits in between; trucks do the first and last mile.',
    'Book orders before you tap End week. An order that is still waiting after its due week costs penalties, and after 4 weeks the customer cancels it.',
    'Open the Map tab to watch your cargo move. Tap a dot to see its route and arrival date.',
    'The Score tab shows the five measures the board judges you on. Cheap is good, but late is expensive.',
    'Try the Network tab: a Jet Stream block-space contract makes regular air freight cheaper, but you pay for it every week.',
  ];
  const t = tips[Math.min(S.week, tips.length - 1)];
  return `<div class="coach"><b>Tip</b><p>${esc(t)}</p><button class="link" data-a="coachoff">Got it</button></div>`;
}
function alerts() {
  const day = S.week * 7, list = [];
  const seen = new Set();
  S.mods.forEach(m => {
    if (m.from > day || m.until <= day) return;
    const left = Math.ceil((m.until - day) / 7);
    const w = `${left} wk left`;
    let t = null;
    if (m.k === 'canal') t = `Suez Canal closed · ${w}`;
    if (m.k === 'port') t = `${N[m.node].n} port closed · ${w}`;
    if (m.k === 'typhoon') t = `Typhoon: southern China and Vietnam · ${w}`;
    if (m.k === 'fuel') t = `Fuel surcharge +${Math.round((m.mult - 1) * 100)}% air and truck · ${w}`;
    if (m.k === 'border') t = `${FL.laneName(m.lane)} rail closed · ${w}`;
    if (m.k === 'drivers') t = `Truck spot capacity −${Math.round((1 - m.factor) * 100)}% · ${w}`;
    if (m.k === 'surge') t = `${N[m.cust].n} demand ×${m.mult} · ${w}`;
    if (m.k === 'cyber') t = `${FL.MODES[m.mode].carrier} ${m.backup ? 'on backup carrier (+30%)' : 'bookings frozen'} · ${w}`;
    if (m.k === 'containers') t = `Ocean rates +${Math.round((m.mult - 1) * 100)}% · ${w}`;
    if (m.k === 'aircost') t = `CFO cost freeze: spot air +25% · ${w}`;
    if (m.k === 'penalty') t = `Late penalties ${m.mult < 1 ? '−25%' : '+50%'} · ${w}`;
    if (m.k === 'green') t = `Green subsidy: rail and ocean −10% · ${w}`;
    if (m.k === 'levy') t = `Emissions levy +$${m.rate}/t CO₂ · ${w}`;
    if (t && !seen.has(t)) { seen.add(t); list.push(t); }
  });
  const ct = FL.carbonRate(S, day);
  if (ct) list.push(`Carbon price $${ct} per tonne of CO₂`);
  if (!list.length) return '';
  return `<div class="alerts">${list.map(t => `<span class="chip warn">${esc(t)}</span>`).join('')}</div>`;
}
function forecastCard() {
  const f = FL.forecast(S);
  if (!f.length) return '';
  const max = Math.max(...f.map(r => r.hi), 1);
  return `<div class="card"><div class="row"><b>Demand forecast</b><span class="muted small">tonnes ordered per week</span></div>
    <div class="fc">${f.map(r => `<div class="fc-row"><span class="small">${wk(r.week)}</span>
      <div class="fc-bar"><span class="band" style="left:${r.lo / max * 100}%;width:${(r.hi - r.lo) / max * 100}%"></span><span class="mid" style="left:${r.total / max * 100}%"></span></div>
      <span class="small num">${Math.round(r.lo)}–${Math.round(r.hi)}</span></div>`).join('')}</div>
    <div class="muted small">Band shows the likely range. ${FL.scenario(S).peak ? 'A seasonal peak is coming: watch the bars grow.' : ''}</div></div>`;
}
function orderCard(o) {
  const c = FL.CLASSES[o.cls], left = o.due - S.week;
  const due = left < 0 ? `<span class="neg">${-left} wk overdue</span>` : left === 0 ? '<span class="warn-t">Due this week</span>' : `Due ${wk(o.due)} · in ${left} wk`;
  return `<button class="card order" data-a="book" data-id="${o.id}">
    <div class="row"><span class="cls cls-${o.cls}">${esc(c.n)}</span><span class="muted small">#${o.id}</span></div>
    <div class="route"><b>${esc(N[o.origin].n)}</b> → <b>${esc(N[o.dest].n)}</b></div>
    <div class="row small"><span>${o.t} t · pays ${money(o.allowT * o.t)}</span><span>${due}</span></div>
  </button>`;
}
function ordersTab() {
  const open = S.orders.filter(o => o.status === 'open').sort((a, b) => a.due - b.due || a.id - b.id);
  return `${coach()}${alerts()}
    <h2 class="sec">Open orders</h2>
    ${open.length ? `<div class="grid">${open.map(orderCard).join('')}</div>` : '<div class="card muted">No open orders. Check the forecast, top up stock, or end the week.</div>'}
    ${forecastCard()}`;
}

// ---------- Booking sheet ----------
function legChain(legs, origin) {
  if (!legs.length) return `<div class="chain"><span class="code">${origin}</span></div>`;
  let h = `<div class="chain"><span class="code">${legs[0].a}</span>`;
  legs.forEach(l => { h += `<span class="leg" style="--c:${MODE_COL[l.m]}">${FL.MODES[l.m].n}</span><span class="code">${l.b}</span>`; });
  return h + '</div>';
}
function optionCard(o, ord, action, extra) {
  const pv = ord ? FL.preview(S, ord.id, o) : null;
  const margin = pv ? pv.net : null;
  const status = !ord ? '' : o.tags.includes('Spoils') ? '<span class="neg">Spoils in transit</span>' : o.onTime ? '<span class="pos">On time</span>' : `<span class="neg">${o.lateBy} wk late</span>`;
  const tags = o.tags.filter(t => t !== 'Express').map(t => `<span class="chip ${t === 'Spoils' || t.includes('closed') || t.includes('hold') ? 'warn' : ''}">${esc(t)}</span>`).join('');
  return `<div class="card opt ${o.ok ? '' : 'dis'}">
    <div class="row"><b>${esc(o.label)}</b>${status}</div>
    ${legChain(o.legs, ord ? ord.dest : '')}
    <div class="stats">
      <div><span class="muted small">Cost</span><b>${money(o.cost)}</b>${margin != null ? `<span class="small ${margin >= 0 ? 'pos' : 'neg'}">${margin >= 0 ? '+' : ''}${money(margin)} profit</span>` : ''}</div>
      <div><span class="muted small">Arrives</span><b>${wk(o.arrWeek)}</b><span class="small muted">${o.days.toFixed(1)} days</span></div>
      <div><span class="muted small">CO₂</span><b>${tonnes(o.co2)}</b></div>
    </div>
    ${tags ? `<div class="tags">${tags}</div>` : ''}
    ${o.ok ? `<button class="btn primary full" data-a="${action}" data-k="${esc(o.key)}" ${extra || ''}>Book</button>` : `<div class="why">${esc(o.why)}</div>`}
  </div>`;
}
function bookSheet(id) {
  const ord = S.orders.find(o => o.id === id);
  if (!ord || ord.status !== 'open') return '<p>This order is no longer open.</p>';
  const c = FL.CLASSES[ord.cls], sh = FL.shelfOf(S, ord.cls);
  const opts = FL.orderOptions(S, id, { express: ui.express });
  if (FL.scenario(S).tutorial) {
    const best = opts.filter(o => o.ok && o.onTime).sort((a, b) => a.cost - b.cost)[0];
    if (best && !best.tags.includes('Best on-time profit')) best.tags.unshift('Best on-time profit');
  }
  const hasAir = opts.some(o => o.legs.some(l => l.m === 'air'));
  const left = ord.due - S.week;
  return `<h3>${esc(c.n)} · ${ord.t} t <span class="muted small">#${ord.id}</span></h3>
    <p><b>${esc(N[ord.origin].n)}</b> → <b>${esc(N[ord.dest].n)}</b> <span class="muted">(${esc(N[ord.dest].cust || '')})</span></p>
    <div class="facts">
      <div><span class="muted small">Due</span><b>${wk(ord.due)}</b><span class="small muted">${left < 0 ? -left + ' wk overdue' : left === 0 ? 'this week' : 'in ' + left + ' wk'}</span></div>
      <div><span class="muted small">Pays if on time</span><b>${money(ord.allowT * ord.t)}</b><span class="small muted">${money(ord.allowT)}/t</span></div>
      <div><span class="muted small">If late</span><b>−${Math.round(c.pen * 100 * (FL.scenario(S).penaltyMult || 1))}%/wk</b><span class="small muted">${sh ? 'shelf life ' + sh + ' days' : c.seasonal ? 'seasonal' : 'of the price'}</span></div>
    </div>
    <p class="muted small">${esc(c.note)}. Late deliveries earn only the price of the slower service, minus the penalty. Profit shown assumes no delays.</p>
    ${hasAir ? `<label class="toggle"><input type="checkbox" data-c="express" ${ui.express ? 'checked' : ''}> <span><b>Jet Stream Express</b> · guaranteed space, no delay risk, flies through typhoons. Double the air rate.</span></label>` : ''}
    ${opts.map(o => optionCard(o, ord, 'dobook', `data-id="${ord.id}"`)).join('')}
    <p class="muted small">Delivery risk is hidden: ocean, rail and truck legs can still slip a few days. Air is the most reliable.</p>`;
}

// ---------- Stock sheet ----------
function stockSheet(p) {
  const reg = p.reg;
  const classes = FL.classesOf(S).filter(c => FL.CLASSES[c].dc && FL.destsFor(S, c).some(d => N[d].reg === reg));
  if (!classes.length) return `<p>No cargo in this scenario can be stocked in ${esc(FL.REGIONS[reg])}.</p>`;
  if (!classes.includes(p.cls)) p.cls = classes[0];
  const origins = FL.originsFor(S, p.cls);
  if (!origins.includes(p.origin)) p.origin = origins[0];
  const opts = FL.stockOptions(S, reg, p.cls, p.origin, p.t, { express: false });
  const dc = S.dcs[reg];
  const stock = Object.entries(dc.stock).filter(([, v]) => v > 0).map(([c, v]) => `${FL.CLASSES[c].n} ${Math.round(v)} t`).join(', ') || 'empty';
  return `<h3>Send stock to ${esc(N[FL.DCS[reg]].n)}</h3>
    <p class="muted small">On hand: ${esc(stock)}. Stock lets you fill ${esc(FL.REGIONS[reg])} orders by truck in a day or two. Storage costs $${FL.FEES.hold}/t a week.</p>
    <div class="form">
      <label>Cargo<select data-c="stock-cls">${classes.map(c => `<option value="${c}" ${c === p.cls ? 'selected' : ''}>${esc(FL.CLASSES[c].n)}</option>`).join('')}</select></label>
      <label>From<select data-c="stock-origin">${origins.map(o => `<option value="${o}" ${o === p.origin ? 'selected' : ''}>${esc(N[o].n)}</option>`).join('')}</select></label>
      <label>Tonnes<select data-c="stock-t">${[10, 20, 30, 40, 60, 80].map(t => `<option ${t === p.t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>
    ${opts.map(o => optionCard(o, null, 'dostock')).join('')}`;
}

// ---------- Map ----------
const LAND = [
  [[-168,66],[-140,70],[-95,72],[-80,63],[-64,60],[-56,52],[-66,45],[-70,41],[-76,35],[-81,31],[-80,25],[-82,28],[-84,30],[-90,29],[-97,27],[-97,22],[-94,18],[-87,21],[-88,16],[-83,10],[-79,9],[-80,8],[-85,11],[-92,15],[-105,20],[-110,24],[-112,30],[-115,32],[-117,33],[-121,36],[-124,40],[-124,46],[-123,49],[-130,55],[-140,59],[-152,58],[-165,60]],
  [[-79,9],[-72,12],[-62,10],[-52,5],[-50,0],[-35,-5],[-39,-15],[-41,-22],[-48,-26],[-53,-34],[-58,-38],[-65,-42],[-68,-50],[-70,-55],[-74,-50],[-73,-40],[-71,-30],[-70,-18],[-76,-14],[-81,-5],[-80,0],[-77,4]],
  [[-10,36],[-9,43],[-2,43.5],[-5,48],[2,51],[8,54],[10,57],[5,62],[15,69],[30,70],[40,67],[60,70],[80,73],[105,77],[140,72],[160,70],[180,68],[180,65],[160,60],[155,50],[142,46],[135,43],[130,42],[127,38],[126,35],[121,31],[122,25],[117,23],[110,21],[108,17],[109,12],[105,9],[103,10],[100,13],[100,8],[103,1.5],[98,8],[98,16],[94,17],[92,22],[88,22],[80,15],[78,8],[73,17],[72,21],[67,25],[60,25],[57,22],[52,16],[43,13],[39,21],[35,28],[34,31],[36,36],[30,37],[26,38],[26,40],[29,41],[40,41],[41,43],[30,46],[23,44],[24,38],[22,37],[19,42],[13,45],[16,41],[15,38],[12,42],[8,44],[3,43],[0,39],[-6,36]],
  [[-17,21],[-16,12],[-8,5],[3,6],[9,4],[9,-1],[13,-6],[12,-17],[15,-27],[18,-34],[25,-34],[32,-28],[35,-24],[40,-15],[40,-10],[39,-5],[43,-1],[51,11],[43,12],[38,18],[34,27],[32,31],[25,32],[20,31],[10,33],[10,37],[3,37],[-5,36],[-10,30],[-13,27]],
  [[114,-22],[122,-18],[130,-12],[137,-12],[142,-11],[146,-19],[153,-27],[150,-37],[141,-38],[135,-35],[129,-31],[115,-34]],
  [[-5,50],[1.5,51],[0,53],[-2,57],[-5,58.5],[-6,56],[-3,54.5],[-5,52]],
  [[130,31],[135,34],[140,35],[142,40],[141,45],[139,42],[133,35]],
  [[95,5],[106,-6],[104,-5],[98,1]], [[109,1],[117,7],[119,1],[116,-4],[110,-3]], [[105,-6],[114,-8],[112,-7]],
  [[44,-25],[47,-25],[50,-15],[49,-12],[44,-16]],
  [[-50,60],[-42,60],[-20,70],[-20,80],[-60,82],[-70,77],[-55,68]],
];
// Sea lanes as [lat, lon] waypoints, written from the first node in the lane key to the second.
const W = { SGP: [1.2, 104], MAL: [5.8, 95], LKA: [5.5, 80.5], ARB: [13, 52], BAB: [12.6, 43.4], RED: [20, 38.5], SUZ: [30, 32.6], CRT: [34, 24], GIB: [36, -6], FIN: [43.5, -10], BRT: [48.5, -5.5], CHN: [50.5, 0.5],
  CAPE: [-35.5, 20], IO1: [-10, 80], IO2: [-30, 42], AT1: [-22, 4], AT2: [0, -12], AT3: [20, -22], AT4: [36, -14], SA1: [-28, -20], BRZ: [-5, -33], BRE: [-14, -36.5], SSE: [-25.5, -44.5], NAT: [8, -52], CAR: [12, -70],
  PANP: [8.5, -79.8], PANC: [9.6, -79.9], CB1: [17, -75], CB2: [25, -74], SCS: [9, 109], SZS: [20, 115], P1: [28, 140], P2: [38, 175], P3: [36, -140], PP1: [22, 150], PP2: [15, -150], PP3: [12, -100], MXP: [15, -97] };
const LANES = {
  'ocean:RTM-SZX': ['RTM', 'CHN', 'BRT', 'FIN', 'GIB', 'CRT', 'SUZ', 'RED', 'BAB', 'ARB', 'LKA', 'MAL', 'SGP', 'SCS', 'SZS', 'SZX'],
  'ocean:LAX-SZX': ['LAX', 'P3', 'P2', 'P1', 'SZX'],
  'ocean:NYC-SZX': ['NYC', 'CB2', 'CB1', 'PANC', 'PANP', 'PP3', 'PP2', 'PP1', 'SZS', 'SZX'],
  'ocean:SSZ-SZX': ['SSZ', 'SA1', 'CAPE', 'IO2', 'IO1', 'MAL', 'SGP', 'SCS', 'SZS', 'SZX'],
  'ocean:RTM-SGN': ['RTM', 'CHN', 'BRT', 'FIN', 'GIB', 'CRT', 'SUZ', 'RED', 'BAB', 'ARB', 'LKA', 'MAL', 'SGP', 'SCS', 'SGN'],
  'ocean:LAX-SGN': ['LAX', 'P3', 'P2', 'P1', 'SZS', 'SCS', 'SGN'],
  'ocean:NYC-SGN': ['NYC', 'FIN', 'GIB', 'CRT', 'SUZ', 'RED', 'BAB', 'ARB', 'LKA', 'MAL', 'SGP', 'SCS', 'SGN'],
  'ocean:SGN-SSZ': ['SGN', 'SCS', 'SGP', 'MAL', 'IO1', 'IO2', 'CAPE', 'SA1', 'SSZ'],
  'ocean:MUM-RTM': ['MUM', 'ARB', 'BAB', 'RED', 'SUZ', 'CRT', 'GIB', 'FIN', 'BRT', 'CHN', 'RTM'],
  'ocean:MUM-NYC': ['MUM', 'ARB', 'BAB', 'RED', 'SUZ', 'CRT', 'GIB', 'NYC'],
  'ocean:LAX-MUM': ['LAX', 'P3', 'P2', 'P1', 'SZS', 'SCS', 'SGP', 'MAL', 'LKA', 'MUM'],
  'ocean:MUM-SSZ': ['MUM', 'IO1', 'IO2', 'CAPE', 'SA1', 'SSZ'],
  'ocean:MZO-RTM': ['MZO', 'MXP', 'PANP', 'PANC', 'CB1', 'CB2', 'BRT', 'CHN', 'RTM'],
  'ocean:MZO-SSZ': ['MZO', 'MXP', 'PANP', 'PANC', 'CAR', 'NAT', 'BRZ', 'BRE', 'SSE', 'SSZ'],
  'ocean:MZO-NYC': ['MZO', 'MXP', 'PANP', 'PANC', 'CB1', 'CB2', 'NYC'],
  'ocean:RTM-SSZ': ['RTM', 'CHN', 'BRT', 'AT4', 'AT3', 'BRZ', 'BRE', 'SSE', 'SSZ'],
  'ocean:NYC-SSZ': ['NYC', 'CB2', 'NAT', 'BRZ', 'BRE', 'SSE', 'SSZ'],
  'ocean:LAX-SSZ': ['LAX', 'MXP', 'PANP', 'PANC', 'CAR', 'NAT', 'BRZ', 'BRE', 'SSE', 'SSZ'],
  'rail:CKG-DUI': ['CKG', [36, 103.8], [43.8, 87.6], [44.2, 80.4], [43.2, 76.9], [51.2, 71.4], [53.2, 50.2], [52.2, 21], 'DUI'],
};
// Cape of Good Hope detours for Suez lanes, from the Asian or Indian end.
const CAPE_TAIL_EU = ['CAPE', 'AT1', 'AT2', 'AT3', 'AT4', 'BRT', 'CHN', 'RTM'];
const CAPE_ALT = {
  'ocean:RTM-SZX': ['SZX', 'SZS', 'SCS', 'SGP', 'MAL', 'IO1', 'IO2'].concat(CAPE_TAIL_EU),
  'ocean:RTM-SGN': ['SGN', 'SCS', 'SGP', 'MAL', 'IO1', 'IO2'].concat(CAPE_TAIL_EU),
  'ocean:MUM-RTM': ['MUM', 'IO1', 'IO2'].concat(CAPE_TAIL_EU),
  'ocean:MUM-NYC': ['MUM', 'IO1', 'IO2', 'CAPE', 'AT1', 'AT2', [20, -50], 'NYC'],
  'ocean:NYC-SGN': ['SGN', 'SCS', 'SGP', 'MAL', 'IO1', 'IO2', 'CAPE', 'AT1', 'AT2', [20, -50], 'NYC'],
};
const pt = p => (typeof p === 'string' ? (N[p] ? [N[p].lat, N[p].lon] : W[p]) : p);
function legPts(l) {
  let raw = LANES[l.lane];
  if (l.m === 'ocean' && l.canal === 'suez') { const e = FL.OCEAN.find(o => 'ocean:' + [o[0], o[1]].sort().join('-') === l.lane); if (e && l.km === e[4] && CAPE_ALT[l.lane]) raw = CAPE_ALT[l.lane]; }
  if (!raw) return [pt(l.a), pt(l.b)];
  let pts = raw.map(pt);
  const first = typeof raw[0] === 'string' ? raw[0] : null;
  if (first !== l.a) pts = pts.slice().reverse();
  return pts;
}
const X = lon => (lon + 180) * 4, Y = lat => (90 - lat) * 4;
function unwrap(pts) { const o = [pts[0].slice()]; for (let i = 1; i < pts.length; i++) { let lo = pts[i][1]; const pv = o[i - 1][1]; while (lo - pv > 180) lo -= 360; while (lo - pv < -180) lo += 360; o.push([pts[i][0], lo]); } return o; }
function dOf(pts) {
  const u = unwrap(pts), seg = s => u.map((p, i) => (i ? 'L' : 'M') + X(p[1] + s).toFixed(1) + ' ' + Y(p[0]).toFixed(1)).join('');
  let d = seg(0);
  if (Math.max(...u.map(p => p[1])) > 180) d += seg(-360);
  if (Math.min(...u.map(p => p[1])) < -180) d += seg(360);
  return d;
}
function along(pts, f) {
  const u = unwrap(pts); let tot = 0; const ds = [];
  for (let i = 1; i < u.length; i++) { const d = Math.hypot(u[i][0] - u[i - 1][0], u[i][1] - u[i - 1][1]); ds.push(d); tot += d; }
  let target = f * tot;
  for (let i = 1; i < u.length; i++) {
    if (target <= ds[i - 1] || i === u.length - 1) { const g = ds[i - 1] ? Math.min(1, target / ds[i - 1]) : 0; let lo = u[i - 1][1] + (u[i][1] - u[i - 1][1]) * g; lo = ((lo + 540) % 360) - 180; return [u[i - 1][0] + (u[i][0] - u[i - 1][0]) * g, lo]; }
    target -= ds[i - 1];
  }
  return u[u.length - 1];
}
const VIEWS = { world: '180 92 1140 448', americas: '196 136 420 392', eurasia: '640 100 600 260' };
const VSCALE = { world: 1.7, americas: 1, eurasia: 1.1 };
function mapTab() {
  const k = VSCALE[ui.view] || 1;
  const used = new Set();
  S.ships.filter(s => !s.done).forEach(s => s.legs.forEach(l => used.add(l.lane)));
  const lanes = [];
  Object.keys(LANES).forEach(k => { if (k.startsWith('ocean')) lanes.push(`<path d="${dOf(LANES[k].map(pt))}" class="lane ocean ${used.has(k) ? 'used' : ''}"/>`); });
  FL.RAIL.forEach(([a, b]) => { const k = 'rail:' + [a, b].sort().join('-'); lanes.push(`<path d="${dOf(LANES[k] ? LANES[k].map(pt) : [pt(a), pt(b)])}" class="lane rail ${used.has(k) ? 'used' : ''}"/>`); });
  const active = S.ships.filter(s => !s.done);
  const legsDrawn = [];
  const dots = [];
  active.forEach(sh => {
    const p = FL.position(S, sh);
    if (p.i < 0) return;
    const l = sh.legs[p.i];
    const pts = legPts(l);
    if (l.m === 'air' || l.m === 'truck') legsDrawn.push(`<path d="${dOf(pts)}" class="lane ${l.m} used"/>`);
    if (l.m === 'truck' && !p.waiting) {
      const n = Math.floor(l.km / 100);
      for (let i = 1; i < n; i++) { const q = along(pts, i / n); legsDrawn.push(`<circle cx="${X(q[1])}" cy="${Y(q[0])}" r="${1.2 * k}" class="mm"/>`); }
    }
    const q = along(pts, p.f);
    dots.push(`<g class="ship" data-a="ship" data-id="${sh.id}"><circle cx="${X(q[1])}" cy="${Y(q[0])}" r="${10 * k}" class="hit"/><circle cx="${X(q[1])}" cy="${Y(q[0])}" r="${4.2 * k}" fill="${MODE_COL[l.m]}" class="dot"/></g>`);
  });
  const nodes = Object.entries(N).map(([id, n]) => {
    const role = n.caps.includes('customer') ? 'cust' : n.caps.includes('factory') ? 'fac' : 'hub';
    const dc = n.caps.includes('dc') && S.dcs[n.reg] ? '<circle r="7" class="dcring"/>' : '';
    const dy = ['SSZ', 'DUI', 'MZO', 'MEM'].includes(id) ? 12 : -7;
    return `<g class="node ${role}" transform="translate(${X(n.lon)},${Y(n.lat)}) scale(${k})" data-a="node" data-id="${id}">${dc}<circle r="9" class="hit"/>${role === 'fac' ? '<rect x="-3.5" y="-3.5" width="7" height="7"/>' : role === 'cust' ? '<path d="M0-4.5L4.5 0L0 4.5L-4.5 0z"/>' : '<circle r="3"/>'}<text y="${dy}">${id}</text></g>`;
  });
  const vb = VIEWS[ui.view] || VIEWS.world;
  return `<div class="seg">${[['world', 'World'], ['americas', 'Americas'], ['eurasia', 'Europe and Asia']].map(([v, l]) => `<button class="${ui.view === v ? 'on' : ''}" data-a="view" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="map map-${ui.view}"><svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="World map of your network and shipments">
      <rect x="0" y="0" width="1440" height="720" class="sea"/>
      ${LAND.map(p => `<path d="${dOf(p.map(([lo, la]) => [la, lo]))}Z" class="land"/>`).join('')}
      ${lanes.join('')}${legsDrawn.join('')}${nodes.join('')}${dots.join('')}
    </svg></div>
    <div class="legend">${['air', 'ocean', 'rail', 'truck'].map(m => `<span><i style="background:${MODE_COL[m]}"></i>${FL.MODES[m].n} · ${esc(FL.MODES[m].carrier)}</span>`).join('')}
      <span><i class="sq"></i>Factory</span><span><i class="dia"></i>Customer</span><span><i class="ring"></i>Your DC</span></div>
    <p class="muted small">Dots are shipments: tap one for details. Trucks show a mile marker every 100 km.${ui.view === 'world' ? ' Swipe the map sideways on a phone.' : ''}</p>
    ${active.length ? '' : '<div class="card muted">Nothing is moving yet. Book an order to see it here.</div>'}`;
}

// ---------- Shipments ----------
function shipRow(sh) {
  const e = FL.eta(S, sh), ew = Math.floor(e / 7), p = FL.position(S, sh);
  const ord = sh.kind === 'order' ? S.orders.find(o => o.id === sh.order) : null;
  const l = p.i >= 0 ? sh.legs[p.i] : null;
  const status = ord ? (ew <= ord.due ? '<span class="pos">On track</span>' : `<span class="neg">${ew - ord.due} wk late</span>`) : '<span class="muted">Stock</span>';
  const prog = sh.legs.length ? Math.max(0, Math.min(1, (S.week * 7 - sh.dispatch) / Math.max(0.1, e - sh.dispatch))) : 1;
  return `<button class="card shiprow" data-a="ship" data-id="${sh.id}">
    <div class="row"><b>${ord ? 'Order #' + ord.id : 'Stock'} · ${esc(FL.CLASSES[sh.cls].n)} ${sh.t} t</b>${status}</div>
    <div class="small">${esc(N[sh.origin].n)} → ${esc(N[sh.dest].n)} · ${esc(sh.label)}</div>
    <div class="bar"><span style="width:${(prog * 100).toFixed(0)}%;background:${l ? MODE_COL[l.m] : 'var(--accent)'}"></span></div>
    <div class="row small muted"><span>${l ? (p.waiting ? 'Waiting at ' + l.a : FL.MODES[l.m].n + ' ' + l.a + '→' + l.b) : ''}</span><span>ETA ${wk(ew)}${sh.affected ? ' · disrupted' : ''}</span></div>
  </button>`;
}
function shipsTab() {
  const act = S.ships.filter(s => !s.done).sort((a, b) => FL.eta(S, a) - FL.eta(S, b));
  const done = S.orders.filter(o => o.status === 'delivered' || o.status === 'cancelled').sort((a, b) => b.id - a.id).slice(0, 12);
  return `<h2 class="sec">Moving now (${act.length})</h2>
    ${act.length ? `<div class="grid">${act.map(shipRow).join('')}</div>` : '<div class="card muted">No cargo in transit.</div>'}
    <h2 class="sec">Recently closed</h2>
    ${done.length ? `<div class="card list">${done.map(o => `<div class="row small"><span>#${o.id} ${esc(FL.CLASSES[o.cls].n)} → ${esc(N[o.dest].n)}</span><span>${o.status === 'cancelled' ? '<span class="neg">Cancelled</span>' : o.spoiled ? '<span class="neg">Spoiled</span>' : o.late ? `<span class="neg">${o.late} wk late</span>` : '<span class="pos">On time</span>'} <span class="muted">${money((o.rev || 0) - (o.pen || 0))}</span></span></div>`).join('')}</div>` : '<div class="card muted">Nothing delivered yet.</div>'}`;
}
function shipSheet(id) {
  const sh = S.ships.find(s => s.id === id); if (!sh) return '<p>Shipment not found.</p>';
  const now = S.week * 7, ord = sh.kind === 'order' ? S.orders.find(o => o.id === sh.order) : null;
  const e = FL.eta(S, sh);
  return `<h3>${ord ? 'Order #' + ord.id : 'Stock transfer'} · ${esc(FL.CLASSES[sh.cls].n)} ${sh.t} t</h3>
    <p>${esc(N[sh.origin].n)} → ${esc(N[sh.dest].n)} by ${esc(sh.label)}. Booked ${wk(sh.week)} for ${money(sh.cost)}.</p>
    <div class="facts"><div><span class="muted small">ETA</span><b>${sh.done ? 'Delivered' : wk(Math.floor(e / 7))}</b><span class="small muted">day ${Math.floor(e - sh.dispatch)} of the trip</span></div>
    ${ord ? `<div><span class="muted small">Due</span><b>${wk(ord.due)}</b></div>` : ''}<div><span class="muted small">CO₂</span><b>${tonnes(sh.co2)}</b></div></div>
    <ol class="timeline">${sh.legs.map(l => {
      const st = l.end <= now ? 'done' : l.start <= now ? 'now' : '';
      const hid = l.start > now ? l.risk : 0;
      const delay = (l.delay || 0) + (l.start <= now ? l.risk : 0);
      return `<li class="${st}"><span class="leg" style="--c:${MODE_COL[l.m]}">${FL.MODES[l.m].n}</span> <b>${esc(N[l.a].n)} → ${esc(N[l.b].n)}</b>
        <div class="small muted">${Math.round(l.km).toLocaleString('en-US')} km · ${esc(FL.MODES[l.m].carrier)}${l.via === 'block' ? ' · block space' : l.via === 'fleet' ? ' · dedicated fleet' : ''}${l.express ? ' · Express' : ''} · days ${(l.start - sh.dispatch).toFixed(1)}–${(l.end - hid - sh.dispatch).toFixed(1)}${delay > 0.05 ? ` <span class="neg">(+${delay.toFixed(1)} d delay)</span>` : ''}</div></li>`;
    }).join('')}</ol>`;
}

// ---------- Network ----------
function starsHtml(v) { const f = Math.round(v * 2) / 2; let h = ''; for (let i = 1; i <= 5; i++) h += `<span class="star ${f >= i ? 'on' : f >= i - 0.5 ? 'half' : ''}">★</span>`; return `<span class="stars" aria-label="${v.toFixed(1)} of 5 stars">${h}</span> <span class="small muted">${v.toFixed(1)}</span>`; }
function capRow(m) {
  const cap = FL.spotCap(S, m), u = S.used[m];
  const fz = FL.mods(S, 'cyber').find(x => x.mode === m && !x.backup);
  return `<div class="cap"><span class="small">${FL.MODES[m].n}</span><div class="bar"><span style="width:${Math.min(100, u / cap * 100)}%;background:${MODE_COL[m]}"></span></div><span class="small num">${fz ? 'frozen' : Math.round(u) + '/' + cap + ' t'}</span></div>`;
}
function networkTab() {
  const C = S.carriers, js = C.jet, mm = C.mm;
  const dcCards = Object.keys(FL.DCS).map(reg => {
    const id = FL.DCS[reg], dc = S.dcs[reg];
    const relevant = FL.classesOf(S).some(c => FL.CLASSES[c].dc && FL.destsFor(S, c).some(d => N[d].reg === reg));
    if (!relevant) return '';
    if (!dc) return `<div class="card"><div class="row"><b>${esc(N[id].n)} DC</b><span class="muted small">${esc(FL.REGIONS[reg])}</span></div>
      <p class="small">Lease a distribution centre for $4k a week and hold buffer stock close to customers.</p>
      <button class="btn" data-a="opendc" data-r="${reg}">Lease ${esc(N[id].n)} DC</button></div>`;
    const stock = Object.entries(dc.stock).filter(([, v]) => v > 0);
    const inbound = S.ships.filter(s => !s.done && s.kind === 'stock' && s.reg === reg).reduce((a, s) => a + s.t, 0);
    return `<div class="card"><div class="row"><b>${esc(N[id].n)} DC</b><span class="muted small">${esc(FL.REGIONS[reg])} · since ${wk(dc.opened)}</span></div>
      <div class="small">${stock.length ? stock.map(([c, v]) => `${esc(FL.CLASSES[c].n)} <b>${Math.round(v)} t</b>`).join(' · ') : 'No stock on hand'}${inbound ? ` · <span class="muted">${inbound} t inbound</span>` : ''}</div>
      <button class="btn" data-a="sheet" data-s="stock" data-r="${reg}">Send stock</button></div>`;
  }).join('');
  return `<h2 class="sec">Featured carriers</h2>
    <div class="card carrier"><div class="row"><b>Jet Stream</b><span class="leg" style="--c:var(--air)">Air</span></div>
      <div>${starsHtml(js.stars)}</div>
      <p class="small">Block space: air legs inside your weekly block pay handling only. You pay ${money(FL.FEES.block)} per tonne of block every week, used or not.${js.stars >= 4 ? ' <b>4-star partner:</b> 50% more spot capacity and flights through typhoons.' : ''}${js.stars <= 2 ? ' <span class="neg">Rating 2 or below: prices +15%.</span>' : ''}</p>
      <div class="stepper"><button class="btn" data-a="contract" data-c="jet" data-d="-10" aria-label="Less block space">−</button><span><b>${js.block} t</b>/week · ${Math.round(S.used.block)} t used</span><button class="btn" data-a="contract" data-c="jet" data-d="10" aria-label="More block space">+</button></div>
    </div>
    <div class="card carrier"><div class="row"><b>Mile Markers Freight</b><span class="leg" style="--c:var(--truck)">Truck</span></div>
      <div>${starsHtml(mm.stars)}</div>
      <p class="small">Dedicated fleet: each trailer covers 20 t of truck legs a week at no haul charge, for ${money(FL.FEES.trailer)} a week, and is immune to driver shortages. Busy fleets earn backhaul credits.${mm.stars >= 4 ? ' <b>4-star partner:</b> full spot capacity in driver shortages.' : ''}${mm.stars <= 2 ? ' <span class="neg">Rating 2 or below: prices +15%.</span>' : ''}</p>
      <div class="stepper"><button class="btn" data-a="contract" data-c="mm" data-d="-1" aria-label="Fewer trailers">−</button><span><b>${mm.trailers} trailer${mm.trailers === 1 ? '' : 's'}</b> · ${Math.round(S.used.ded)}/${mm.trailers * 20} t used</span><button class="btn" data-a="contract" data-c="mm" data-d="1" aria-label="More trailers">+</button></div>
    </div>
    <p class="muted small">Ratings rise when you use your contracts and pay on time, and fall when you cut contracts or run out of cash.</p>
    <h2 class="sec">Spot capacity this week</h2>
    <div class="card">${['air', 'ocean', 'rail', 'truck'].map(capRow).join('')}
      <p class="muted small">Ocean: ${esc(FL.MODES.ocean.carrier)} · Rail: ${esc(FL.MODES.rail.carrier)}</p></div>
    <h2 class="sec">Distribution centres</h2>
    ${dcCards || '<div class="card muted">No cargo in this scenario can be stocked.</div>'}`;
}

// ---------- Score ----------
function scoreTab() {
  const k = FL.kpis(S), Wt = S.weights;
  const rows = Object.keys(FL.KPI_NAMES).map(key => `<div class="kpi"><div class="row"><span>${FL.KPI_NAMES[key]} <span class="muted small">${Wt[key]}%</span></span><b>${k[key]}</b></div><div class="bar"><span style="width:${k[key]}%;background:${k[key] >= 70 ? 'var(--pos)' : k[key] >= 45 ? 'var(--warn)' : 'var(--neg)'}"></span></div></div>`).join('');
  const r = k.raw;
  const hist = S.hist.slice(-26);
  let spark = '';
  if (hist.length > 1) {
    const vals = hist.map(h => h.cash), mn = Math.min(...vals, 0), mx = Math.max(...vals, 1);
    const pts = vals.map((v, i) => `${(i / (vals.length - 1) * 300).toFixed(1)},${(70 - (v - mn) / (mx - mn) * 64).toFixed(1)}`).join(' ');
    spark = `<svg viewBox="0 0 300 74" class="spark" role="img" aria-label="Cash by week"><polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2"/></svg>`;
  }
  return `<div class="card scorebig"><span class="muted small">Weighted score</span><b>${k.score}</b><span class="muted small">out of 100</span></div>
    <div class="card">${rows}
      <p class="muted small">On time: ${Math.round(r.otifPct * 100)}% of ${r.n} closed orders · Cost is ${Math.round(r.ratio * 100)}% of what customers pay · CO₂ is ${r.cr.toFixed(2)}× the cheapest on-time route · ${S.st.aff ? `${S.st.affOk} of ${S.st.aff} disrupted shipments still on time` : 'No disrupted shipments yet'}.</p></div>
    ${spark ? `<div class="card"><div class="row"><b>Cash</b><span class="muted small">last ${hist.length} weeks</span></div>${spark}</div>` : ''}
    ${S.reviews.length ? `<h2 class="sec">Stakeholder reviews</h2>${S.reviews.map(rv => `<div class="card"><b>Quarter ${rv.q}</b>${rv.items.map(i => `<div class="row small"><span>${i.who} <b>${i.g}</b></span><span class="muted">${esc(i.fx)}</span></div>`).join('')}</div>`).join('')}` : ''}
    <h2 class="sec">Decision log</h2>
    <div class="card list log">${S.log.slice(-40).reverse().map(l => `<div class="small"><span class="muted">W${l.w}</span> ${esc(l.msg)}${l.amt ? ` <span class="${l.amt < 0 ? 'neg' : 'pos'}">${money(l.amt)}</span>` : ''}</div>`).join('') || '<span class="muted">No decisions yet.</span>'}</div>
    <div class="row gap">${framed ? '' : '<button class="btn" data-a="export">Download log (CSV)</button>'}<button class="btn" data-a="copylog">Copy log (CSV)</button></div>`;
}

// ---------- Settings ----------
function settingsSheet() {
  const sc = FL.scenario(S);
  return `<h3>Settings and facilitator controls</h3>
    <p class="muted small">Scenario ${sc.id}: ${esc(sc.name)} · team code ${S.seed}</p>
    <h4>KPI weights</h4>
    <div class="form">${Object.keys(FL.KPI_NAMES).map(k => `<label>${FL.KPI_NAMES[k]}<input type="number" min="0" max="100" step="5" value="${S.weights[k]}" data-c="weight" data-k="${k}"></label>`).join('')}</div>
    <p class="muted small">Weights are relative; the score rescales them to 100. Change them between rounds to show how priorities change behaviour.</p>
    <h4>Disruptions</h4>
    <div class="form"><label>Chance per week<select data-c="freq">${[0, 0.15, 0.3, 0.5, 0.8].map(f => `<option value="${f}" ${Math.abs(S.freq - f) < 1e-9 ? 'selected' : ''}>${Math.round(f * 100)}%</option>`).join('')}${[0, 0.15, 0.3, 0.5, 0.8].some(f => Math.abs(S.freq - f) < 1e-9) ? '' : `<option selected value="${S.freq}">${Math.round(S.freq * 100)}%</option>`}</select></label>
    <label>Trigger next week<select data-c="queue"><option value="">None</option>${FL.ALL_EVENTS.map(e => `<option value="${e}" ${S.queued === e ? 'selected' : ''}>${esc(FL.EVENTS[e].title)}</option>`).join('')}</select></label></div>
    <h4>Game</h4>
    <div class="row gap wrap"><button class="btn" data-a="sheet" data-s="help">How to play</button>${framed ? '<button class="btn" data-a="copylog">Copy decision log</button>' : '<button class="btn" data-a="export">Download decision log</button>'}<button class="btn danger" data-a="menu">Quit to menu</button></div>
    <p class="muted small">The game saves on this device after every action.</p>`;
}
function helpSheet() {
  return `<h3>How to play</h3>
  <ol class="help">
    <li><b>Orders arrive every week.</b> Each pays a set amount on delivery. Book a route before the due week runs out.</li>
    <li><b>Pick a route.</b> Air (Jet Stream) is fast and costly; ocean is cheap and slow; rail sits in between; Mile Markers Freight trucks do the first and last mile. Profit = what the customer pays, minus late penalties, minus the route cost. A late delivery is only paid at the price of the slower service you actually gave.</li>
    <li><b>End the week.</b> Cargo moves, deliveries pay out, and late orders lose a share of their value per week. Fresh produce and pharmaceuticals spoil if they take too long.</li>
    <li><b>Handle disruptions.</b> Cards offer 2 responses with a visible cost and a hidden risk.</li>
    <li><b>Build resilience.</b> Contracts with Jet Stream and Mile Markers Freight, and stock in distribution centres, cost money every week but help when things break.</li>
    <li><b>Every 13 weeks</b> the CFO, customers, board and CEO grade you and grant a bonus or impose a constraint.</li>
    <li><b>Score</b> = on-time in-full 30%, landed cost 25%, carbon 15%, inventory health 15%, resilience 15%. If cash goes below zero at the end of a week, the game ends.</li>
  </ol>
  <p class="small"><b>Jet-to-Door:</b> a truck that meets a Jet Stream flight loses no handover time. <b>Tailwind:</b> eastbound long-haul flights land half a day sooner.</p>`;
}

// ---------- Modals ----------
function eventModal() {
  const e = S.event, E = FL.EVENTS[e.k];
  return `<div class="modal"><div class="mcard">
    <span class="chip warn">Disruption · ${wk(S.week)}</span>
    <h3>${esc(E.title)}</h3><p>${esc(E.desc(e))}</p>
    ${E.modes.length ? `<div class="tags">${E.modes.map(m => `<span class="leg" style="--c:${MODE_COL[m]}">${FL.MODES[m].n}</span>`).join('')}</div>` : ''}
    ${E.options.map((o, i) => `<button class="card choice" data-a="choose" data-i="${i}"><b>${esc(o.l)}</b><span class="small">${esc(o.d)}</span></button>`).join('')}
  </div></div>`;
}
function reviewModal() {
  const r = S.review;
  return `<div class="modal"><div class="mcard">
    <span class="chip">Quarter ${r.q} review</span><h3>Your stakeholders report back</h3>
    ${r.items.map(i => `<div class="rv"><span class="grade g${i.g}">${i.g}</span><div><b>${i.who}</b> <span class="muted small">${FL.KPI_NAMES[i.kpi]} ${r.k[i.kpi]}</span><div class="small">${esc(i.fx)}</div></div></div>`).join('')}
    <button class="btn primary full" data-a="closereview">Back to work</button></div></div>`;
}
const DEBRIEF = [
  'Which single decision had the biggest effect on your score, and would you make it again?',
  'Where did you trade cost for resilience, and was it worth it?',
  'How did your team decide when priorities disagreed?',
  'Which signals did you ignore before a disruption hit?',
  'What one practice from the game would you bring into your real supply chain?',
];
function endModal() {
  const k = FL.kpis(S), sc = FL.scenario(S), b = bests();
  const best = b[sc.id];
  return `<div class="modal"><div class="mcard">
    <span class="chip ${S.over === 'bankrupt' ? 'warn' : ''}">${S.over === 'bankrupt' ? 'Out of cash' : 'Scenario complete'}</span>
    <h3>${esc(sc.name)}</h3>
    <div class="scorebig"><b>${k.score}</b><span class="muted small">final score${best != null ? ' · best ' + best : ''}</span></div>
    ${Object.keys(FL.KPI_NAMES).map(key => `<div class="row small"><span>${FL.KPI_NAMES[key]}</span><b>${k[key]}</b></div>`).join('')}
    <div class="row small"><span>Cash</span><b>${money(S.cash)}</b></div>
    <h4>Debrief</h4><ol class="help">${DEBRIEF.map(q => `<li>${esc(q)}</li>`).join('')}</ol>
    <div class="row gap wrap">${framed ? '<button class="btn" data-a="copylog">Copy log</button>' : '<button class="btn" data-a="export">Download log</button>'}<button class="btn" data-a="close-end">View final state</button><button class="btn" data-a="again">Play again</button><button class="btn primary" data-a="menu">Menu</button></div>
  </div></div>`;
}

// ---------- Render ----------
function sheetHtml() {
  const s = ui.sheet; if (!s) return '';
  let body = '';
  if (s.type === 'book') body = bookSheet(s.id);
  else if (s.type === 'stock') body = stockSheet(s);
  else if (s.type === 'settings') body = settingsSheet();
  else if (s.type === 'ship') body = shipSheet(s.id);
  else if (s.type === 'help') body = helpSheet();
  else if (s.type === 'node') body = nodeSheet(s.id);
  return `<div class="sheet-bg" data-a="closesheet"></div><div class="sheet" role="dialog" aria-modal="true"><button class="x" data-a="closesheet" aria-label="Close">×</button>${body}</div>`;
}
function nodeSheet(id) {
  const n = N[id];
  const caps = { factory: 'Factory', port: 'Sea port', air: 'Airport (Jet Stream)', rail: 'Rail terminal', customer: 'Customer', dc: 'Distribution centre site' };
  const here = S.ships.filter(s => !s.done && s.legs.some(l => l.a === id || l.b === id)).length;
  return `<h3>${esc(n.n)} <span class="muted small">${id} · ${esc(n.c)}</span></h3>
    <div class="tags">${n.caps.map(c => `<span class="chip">${caps[c]}</span>`).join('')}</div>
    ${n.cust ? `<p>${esc(n.cust)}</p>` : ''}<p class="small muted">${here} active shipment${here === 1 ? '' : 's'} route through here.</p>`;
}
function render() {
  if (!S) { app.innerHTML = startScreen(); return; }
  let main = '';
  if (ui.tab === 'orders') main = ordersTab();
  else if (ui.tab === 'map') main = mapTab();
  else if (ui.tab === 'ships') main = shipsTab();
  else if (ui.tab === 'network') main = networkTab();
  else main = scoreTab();
  let overlay = '';
  if (S.over && !ui.endClosed) overlay = endModal();
  else if (S.event) overlay = eventModal();
  else if (S.review && !ui.reviewSeen) overlay = reviewModal();
  else overlay = sheetHtml();
  const scrollY = window.scrollY, sheetEl = document.querySelector('.sheet'), sheetY = sheetEl ? sheetEl.scrollTop : 0, sheetKey = ui.sheet ? ui.sheet.type + (ui.sheet.id || ui.sheet.reg || '') : '';
  app.innerHTML = header() + `<main>${main}</main>` + footer() + tabbar() + overlay + (ui.toast ? `<div class="toast ${overlay.startsWith('<div class="modal') ? 'top' : ''}" role="status">${esc(ui.toast)}</div>` : '');
  window.scrollTo(0, scrollY);
  const ns = document.querySelector('.sheet');
  if (ns && sheetKey && sheetKey === ui._lastSheetKey) ns.scrollTop = sheetY;
  ui._lastSheetKey = sheetKey;
}
function startGame(id, seedStr) {
  let seed = parseInt(seedStr, 10);
  if (!seed || seed < 1) seed = 1 + Math.floor(Math.random() * 999999);
  S = FL.newGame(id, seed);
  Object.assign(ui, { tab: 'orders', sheet: null, express: false, coachOff: {}, endClosed: false, reviewSeen: false });
  save(); window.scrollTo(0, 0); render();
}
function finishIfOver() {
  if (!S.over) return;
  const b = bests(), k = FL.kpis(S);
  if (S.over === 'done' && (b[S.scn] == null || k.score > b[S.scn])) { b[S.scn] = k.score; store.set(BEST, JSON.stringify(b)); }
}
function download(name, text) {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('Decision log downloaded.');
  } catch (e) { toast('Download is blocked here. Use Copy log instead.'); }
}

const actions = {
  start: d => startGame(+d.id, ui.seed),
  continue: () => { S = loadSave(); Object.assign(ui, { tab: 'orders', sheet: null, endClosed: false, reviewSeen: false }); render(); },
  tab: d => { ui.tab = d.t; ui.sheet = null; window.scrollTo(0, 0); render(); },
  sheet: d => { ui.sheet = { type: d.s, reg: d.r, cls: null, origin: null, t: 30 }; render(); },
  closesheet: () => { ui.sheet = null; render(); },
  book: d => { ui.sheet = { type: 'book', id: +d.id }; ui.express = false; render(); },
  dobook: d => {
    const r = FL.book(S, +d.id, d.k, { express: ui.express });
    if (!r.ok) { toast(r.why); render(); return; }
    ui.sheet = null; toast(`Booked: ETA ${wk(Math.floor(FL.eta(S, r.ship) / 7))}.`); save(); render();
  },
  dostock: d => {
    const s = ui.sheet;
    const r = FL.bookStock(S, s.reg, s.cls, s.origin, s.t, d.k, {});
    if (!r.ok) { toast(r.why); render(); return; }
    ui.sheet = null; toast(`Stock on the way: ETA ${wk(Math.floor(FL.eta(S, r.ship) / 7))}.`); save(); render();
  },
  ship: d => { ui.sheet = { type: 'ship', id: +d.id }; render(); },
  node: d => { ui.sheet = { type: 'node', id: d.id }; render(); },
  view: d => { ui.view = d.v; render(); },
  opendc: d => { FL.openDC(S, d.r); save(); render(); },
  contract: d => {
    const c = S.carriers[d.c], cur = d.c === 'jet' ? c.block : c.trailers;
    const r = FL.setContract(S, d.c, cur + (+d.d));
    if (!r.ok) toast(r.why);
    save(); render();
  },
  choose: d => { const msg = FL.chooseEvent(S, +d.i); if (msg) toast(msg); save(); render(); },
  closereview: () => { ui.reviewSeen = true; render(); },
  coachoff: () => { ui.coachOff[S.week] = true; render(); },
  end: () => {
    const r = FL.endWeek(S);
    if (r && !r.ok) { toast(r.why); render(); return; }
    ui.reviewSeen = false; ui.sheet = null; ui.express = false;
    finishIfOver(); save();
    const delivered = S.log.filter(l => l.kind === 'deliver' && l.w === S.week).length;
    if (!S.over) toast(`${wk(S.week)} begins. ${delivered ? delivered + ' order' + (delivered > 1 ? 's' : '') + ' delivered last week.' : ''}`);
    window.scrollTo(0, 0); render();
  },
  export: () => download(`freightline-${S.scn}-${S.seed}-log.csv`, FL.logCSV(S)),
  copylog: () => {
    const t = FL.logCSV(S);
    try { navigator.clipboard.writeText(t).then(() => { toast('Log copied.'); render(); }, () => { toast('Copy is blocked here.'); render(); }); }
    catch (e) { toast('Copy is blocked here.'); render(); }
  },
  menu: () => { if (S && !S.over) save(); else store.del(KEY); S = null; ui.sheet = null; render(); },
  again: () => { const id = S.scn; store.del(KEY); startGame(id, ''); },
  'close-end': () => { ui.endClosed = true; render(); },
};
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const fn = actions[b.dataset.a];
  if (fn) { e.preventDefault(); fn(b.dataset, b); }
});
app.addEventListener('change', e => {
  const t = e.target, c = t.dataset && t.dataset.c;
  if (!c) return;
  if (c === 'seed') { ui.seed = t.value.replace(/\D/g, ''); return; }
  if (c === 'express') ui.express = t.checked;
  if (c === 'stock-cls') { ui.sheet.cls = t.value; ui.sheet.origin = null; }
  if (c === 'stock-origin') ui.sheet.origin = t.value;
  if (c === 'stock-t') ui.sheet.t = +t.value;
  if (c === 'weight') { S.weights[t.dataset.k] = Math.max(0, Math.min(100, +t.value || 0)); save(); }
  if (c === 'freq') { S.freq = +t.value; save(); }
  if (c === 'queue') { S.queued = t.value || null; save(); }
  render();
});
app.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.c === 'seed') ui.seed = e.target.value.replace(/\D/g, ''); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); } });
render();
})();
