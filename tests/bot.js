// Headless playtest: loads the engine from index.html (or src/engine.js) and plays every scenario with simple bots.
// Usage: node tests/bot.js [path-to-index.html]
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const m = html.match(/<script id="engine">([\s\S]*?)<\/script>/);
const code = m ? m[1] : html;
const ctx = { console, Math, Object, Array, Set, JSON, String, Number, Error };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(code, ctx);
const FL = ctx.FL;

let failures = 0;
function check(cond, msg) { if (!cond) { failures++; console.error('FAIL:', msg); } }

function invariants(S, tag) {
  check(Number.isFinite(S.cash), tag + ' cash finite');
  const k = FL.kpis(S);
  for (const key of ['otif', 'cost', 'co2', 'inv', 'res', 'score']) check(Number.isFinite(k[key]) && k[key] >= 0 && k[key] <= 100, `${tag} kpi ${key}=${k[key]}`);
  S.ships.forEach(sh => sh.legs.forEach((l, i) => {
    check(l.end >= l.start - 1e-9, `${tag} ship ${sh.id} leg ${i} ends before it starts`);
    if (i) check(l.start >= sh.legs[i - 1].end - 1e-9, `${tag} ship ${sh.id} leg ${i} starts before previous ends`);
  }));
  for (const r in S.dcs) for (const c in S.dcs[r].stock) check(S.dcs[r].stock[c] >= 0, `${tag} negative stock`);
  check(S.used.air <= FL.spotCap(S, 'air') + 1e-9, `${tag} air over capacity`);
  check(S.used.truck <= FL.spotCap(S, 'truck') + 1e-9, `${tag} truck over capacity`);
  check(S.used.block <= S.carriers.jet.block + 1e-9, `${tag} block over`);
  check(S.used.ded <= S.carriers.mm.trailers * 20 + 1e-9, `${tag} fleet over`);
}

// strategy: 'smart' = cheapest on-time option, else fastest; 'air' = always fastest; 'cheap' = always cheapest
function play(scnId, seed, strategy) {
  const S = FL.newGame(scnId, seed);
  const sc = FL.scenario(S);
  if (strategy === 'smart' && (scnId === 2 || scnId === 6 || scnId === 7)) {
    ['EU', 'NA'].forEach(r => FL.openDC(S, r));
    FL.setContract(S, 'mm', 2);
  }
  let guard = 0;
  while (!S.over && guard++ < 200) {
    if (S.event) {
      const idx = Math.floor(((S.week * 7 + seed) % 2));
      const msg = FL.chooseEvent(S, idx);
      check(typeof msg === 'string', 'event message');
    }
    // stock building for smart bot
    if (strategy === 'smart' && Object.keys(S.dcs).length && S.week % 3 === 0) {
      for (const reg of Object.keys(S.dcs)) {
        const cls = FL.classesOf(S).find(c => FL.CLASSES[c].dc && FL.destsFor(S, c).some(d => FL.NODES[d].reg === reg));
        if (!cls) continue;
        const org = FL.originsFor(S, cls)[0];
        const opts = FL.stockOptions(S, reg, cls, org, 30).filter(o => o.ok).sort((a, b) => a.cost - b.cost);
        if (opts.length && S.cash > 400000) { const r = FL.bookStock(S, reg, cls, org, 30, opts[0].key); check(r.ok, 'stock booking ' + r.why); }
      }
    }
    const open = S.orders.filter(o => o.status === 'open');
    for (const o of open) {
      const opts = FL.orderOptions(S, o.id).filter(x => x.ok);
      if (!opts.length) continue;
      let choice;
      if (strategy === 'air') choice = opts.slice().sort((a, b) => a.days - b.days)[0];
      else if (strategy === 'cheap') choice = opts.slice().sort((a, b) => a.cost - b.cost)[0];
      else {
        const on = opts.filter(x => x.onTime);
        choice = on.length ? on.sort((a, b) => a.cost - b.cost)[0] : opts.sort((a, b) => a.days - b.days)[0];
        if (!on.length && o.due >= S.week + 1 && open.length < 12) continue; // wait a week sometimes
      }
      const r = FL.book(S, o.id, choice.key);
      check(r.ok, `book failed ${r.why}`);
    }
    invariants(S, `s${scnId}/${seed}/${strategy}/w${S.week}`);
    const r = FL.endWeek(S);
    check(r && r.ok, 'endWeek ' + (r && r.why));
  }
  check(S.over, 'game finished');
  const k = FL.kpis(S);
  return { over: S.over, weeks: S.week, cash: Math.round(S.cash), k, orders: S.orders.length, ships: S.ships.length, events: S.log.filter(l => l.kind === 'event').length };
}

const results = {};
for (const sc of FL.SCENARIOS) {
  for (const strat of ['smart', 'cheap', 'air']) {
    const rows = [];
    for (let seed = 1; seed <= 12; seed++) {
      try { rows.push(play(sc.id, seed * 7919, strat)); }
      catch (e) { failures++; console.error(`CRASH s${sc.id} seed ${seed} ${strat}:`, e.stack); }
    }
    const avg = f => Math.round(rows.reduce((s, r) => s + f(r), 0) / rows.length);
    results[`${sc.id} ${sc.name} [${strat}]`] = {
      bankrupt: rows.filter(r => r.over === 'bankrupt').length + '/' + rows.length,
      score: avg(r => r.k.score), otif: avg(r => r.k.otif), cost: avg(r => r.k.cost), co2: avg(r => r.k.co2), inv: avg(r => r.k.inv), res: avg(r => r.k.res),
      cash: avg(r => r.cash), orders: avg(r => r.orders), events: avg(r => r.events),
    };
  }
}
console.table(results);
// determinism: same seed, same strategy, same result
const a = play(7, 42, 'smart'), b = play(7, 42, 'smart');
check(JSON.stringify(a) === JSON.stringify(b), 'determinism');
console.log(failures ? `${failures} failures` : 'All checks passed');
process.exit(failures ? 1 : 0);
