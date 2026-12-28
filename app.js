/* NAVEGANTE 0.1.0 — pantalla. Los cálculos están en nucleo.js */
(() => {
'use strict';
const VER = '0.8.1', G = {}, $ = i => document.getElementById(i) || G[i] || (G[i] = Object.assign(document.createElement('div'), { innerHTML: '<b></b><span></span>' })), esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

/* ---------- Guardado ---------- */
const dbP = new Promise((ok, no) => { const r = indexedDB.open('navegante', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = { get: async k => { const d = await dbP; return new Promise((ok, no) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); },
  set: async (k, v) => { const d = await dbP; return new Promise((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }); },
  del: async k => { const d = await dbP; return new Promise(ok => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => ok(); }); } };
const cfg = Object.assign({ step: 5, maxE: 110, maxR: 80, son: true, auto: true, tema: 'noche', modo: 'recce', off: 0, delay: 0, avisos: [5, 1], gap: 3, cal: 1, pm: 'km', vis: { recce: 'des', enlace: 'des', stage: 'des' }, alt: 5, rPag: 'libro', sRef: 'mejor', sRec: false, rSp: {}, cR: 50, cE: 15, lR: 50, lE: 50, sat: false, norte: false }, JSON.parse(localStorage.getItem('nav-cfg') || '{}'));
cfg.sRec = false; cfg.rSp = cfg.rSp || {}; if (cfg.vis && cfg.vis.recce === 'div') { cfg.vis.recce = 'des'; cfg.rSp.libro = cfg.rSp.libro || 'mapa'; }
if (cfg.layV !== 7) { cfg.lay = {}; cfg.vis = { recce: 'des', enlace: 'des', stage: 'des' }; cfg.layV = 7; }
const saveCfg = () => localStorage.setItem('nav-cfg', JSON.stringify(cfg));
let race = { sectors: [], kml: null, book: null, kmzName: '', pdfName: '', act: 0, rsec: 0, rm: 0, par: 0, parOff: false, odo: 0, cr: { on: false, t0: 0, ac: 0 }, pag: 1 };
let tSave = 0, sim = null;
let save = function (now) { if (sim) return; clearTimeout(tSave); const f = () => kv.set('race', race).catch(e => aviso('No se pudo guardar: ' + e.message)); if (now) return f(); tSave = setTimeout(f, 400); };

/* ---------- Formatos ---------- */
const p2 = n => String(n).padStart(2, '0'), hms = t => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); }, hmF = t => hms(t).slice(0, 5);
const dur = ms => { let s = Math.floor(Math.abs(ms) / 1000); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); s %= 60; return h ? h + ':' + p2(m) + ':' + p2(s) : m + ':' + p2(s); };
const durT = ms => { const t = Math.round(ms / 100); return Math.floor(t / 600) + ':' + p2(Math.floor(t % 600 / 10)) + '.' + t % 10; };
const mk = s => s < 999.5 ? Math.round(s / 10) * 10 + ' m' : (s / 1000).toFixed(1) + ' km';
const durMin = ms => { const m = Math.round(ms / 6e4); return m >= 60 ? Math.floor(m / 60) + ':' + p2(m % 60) : m + ' min'; };
const now = () => sim ? sim.t0 + (performance.now() - sim.p0) * sim.k : Date.now() + cfg.off;
let tAv = 0; function aviso(t, ms) { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(tAv); tAv = setTimeout(() => a.hidden = true, ms || 3500); }
let ac = null; const bip = (f, d, n) => { if (!cfg.son) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); for (let i = 0; i < (n || 1); i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * (d + .07); o.frequency.value = f; o.type = 'square'; g.gain.setValueAtTime(.12, t); g.gain.setValueAtTime(0, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } } catch (e) {} };

/* ---------- Sectores ---------- */
const itin = () => race.sectors.filter(s => s.kind !== 'otro');
const paths = new Map(); const pathOf = s => { if (!s || !s.c) return null; let p = paths.get(s.id); if (!p || p.src !== s.c) { p = N.mkPath(s.c); p.src = s.c; paths.set(s.id, p); } return p; };
const trackable = s => s.c && s.src !== 'aprox' ? pathOf(s) : null;
const D = s => s.km ? s.km * 1000 : s.c ? pathOf(s).len : 0;
const recce = () => cfg.modo === 'recce', stg = () => cfg.modo === 'stage';
const act = () => itin()[recce() ? race.rsec : stg() ? race.stg || 0 : race.act];
const sched = () => N.schedule(itin(), race.act, now(), cfg.delay, cfg.gap);
const splitsOf = s => { const d = D(s), o = [], st = cfg.step * 1000; for (let x = st; x < d - 300; x += st) o.push({ m: x, name: 'Km ' + +(x / 1000).toFixed(1) }); o.push({ m: d, name: s.kind === 'tramo' ? 'Llegada' : (/→\s*(.+)$/.exec(s.name) || [, 'Llegada'])[1], fin: true }); return o; };

/* ---------- Posición dentro del sector ---------- */
let P = null; // {sid, m, trk, off}
function setPos(s, m) { const pt = s && trackable(s); P = { sid: s && s.id, m: m || 0, off: 0, trk: pt ? new N.Tracker(pt, m ? m / D(s) * pt.len : null) : null, seen: !!m, hist: s && !recce() ? (s.rec.h = s.rec.h || []) : [], hm: -1e9 }; if (P.hist.length) P.hm = P.hist[P.hist.length - 1][0]; figKey = ''; }
let movT = 0, last = null, vel = 0, gpsT = 0, gpsAcc = 999, farN = 0, rec = null;
function onFix(f) { // {p:[lng,lat], t, v(m/s)|null, acc, h, dm}
  gpsT = performance.now(); gpsAcc = f.acc; if (f.acc > 60) return pinta();
  let d = 0, dt = 0;
  if (last) { dt = (f.t - last.t) / 1000; if (dt <= 0) return; d = f.dm != null ? f.dm : N.hav(last.p, f.p); if (d / dt > 85) { last = f; return; } }
  const v = f.v != null && f.v >= 0 ? f.v : dt ? d / dt : 0; vel = v; if (v > 2) movT = now();
  const mov = v > 1.2 || d > 25; if (!mov && last && d < 25) { d = 0; f = Object.assign({}, f, { p: last.p }); }
  race.odo += d; if (!race.parOff) { const dc = d * (f.dm != null ? 1 : cfg.cal); race.par += dc; race.t2 = (race.t2 || 0) + dc; }
  if (rec && d && N.hav(rec.c[rec.c.length - 1] || [0, 0], f.p) > 8) rec.c.push(f.p);
  if (stg()) { stageFix(f, dt, v); last = f; mapFix(f); return pinta(); }
  const S = act(); if (!S) { last = f; mapFix(f); return pinta(); }
  if (!P || P.sid !== S.id) setPos(S, recce() ? race.rm : S.rec.m);
  const m0 = P.m, t0 = last ? last.t : f.t;
  if (P.trk) {
    const r = P.trk.fix(f.p, dt, v); P.off = r.off;
    if (r.s != null) { P.m = r.s / P.trk.p.len * D(S); if (!P.seen) { P.seen = true; last = f; if (P.m > 60) { mapFix(f); guardaM(S); return pinta(); } } }
  } else {
    P.off = 0; P.m += d * (f.dm != null ? 1 : cfg.cal); P.seen = true;
    for (const g of S.gps || []) { const gm = (g.km - (S.base || 0)) * 1000, q = N.hav(g.p, f.p); if (q < 40 && Math.abs(gm - P.m) < Math.max(1200, P.m * .06)) P.m = gm; }
    if (P.m > D(S) && !S.rec.arr) P.m = Math.min(P.m, D(S) + 5000);
  }
  if (recce()) autoSector(f);
  guardaM(S); last = f; mapFix(f); pinta();
}
let tM = 0; function guardaM(S) { if (recce()) race.rm = P.m; else S.rec.m = P.m; const t = performance.now(); if (t - tM > 5000) { tM = t; save(); } }
function autoSector(f) {
  if (P.trk && P.off < 100 || !P.trk && itin().every(s => s.kind !== 'tramo' || !s.c)) { farN = 0; return; }
  if (++farN < 5) return; farN = 0; let b = null;
  itin().forEach((s, i) => { const p = trackable(s); if (!p || i === race.rsec) return; const r = N.projectRange(p, f.p, 0, p.len, true); if (r && r.off < 45 && (!b || r.off < b.r.off - 15)) b = { r, i, s, p }; });
  if (b) { race.rsec = b.i; setPos(b.s, b.r.s / b.p.len * D(b.s)); race.rm = P.m; cambio(); aviso(b.s.name); }
}

/* ---------- Tiempos automáticos ---------- */
function eventos(S, a, b, t0, t1, f) {
  const R = S.rec, d = D(S), cross = x => a < x && b >= x ? t0 + (t1 - t0) * (x - a) / (b - a) : null, sc = sched()[race.act]; let ch = false;
  if (R.dep == null) { const x = cross(20); if (x != null && a <= 20) { const v = Math.max(3, (b - a) / ((t1 - t0) / 1000)), det = x - 20 / v * 1000;
    if (S.kind === 'tramo') { const h = N.snapStart(det, sc.start); R.dep = det; if (sc.start == null || Math.abs(h - sc.start) > 1000) nuevaHora(S, h); else R.start = h; } else { R.dep = det; race.t2 = 20; race.par = 20; if (sc.start == null) R.start = N.floorMin(det); } bip(880, .12); ch = true; } }
  R.sp = R.sp || {}; for (const q of splitsOf(S)) if (!q.fin) { const x = cross(q.m); if (x != null && R.sp[q.name] == null) { R.sp[q.name] = x; bip(1200, .07); ch = true; } }
  R.fg = R.fg || {}; for (const q of S.rows || []) { const x = cross((q.km - (S.base || 0)) * 1000); if (x != null && R.fg[q.km] == null) R.fg[q.km] = x; }
  if (S.kind === 'tramo') { if (R.fin == null && (R.start != null || sc.start != null)) { const x = cross(d - 3); if (x != null) { R.fin = x; fin(S, sc); ch = true; } } }
  else if (R.arr == null) { const x = P.trk ? (P.off < 80 ? cross(Math.max(d * .5, d - 60)) : null) : S.z ? (P.m > d * .8 && N.hav(S.z, f.p) < 60 ? t1 : null) : cross(d); if (x != null) { R.arr = x; bip(1500, .12, 2); ch = true; } }
  if (ch) save();
}
function fin(S, sc) { if (S.rec.start == null) S.rec.start = sc.start; bip(1500, .15, 3); aviso(S.name + '  ' + durT(S.rec.fin - S.rec.start) + '  (no oficial)', 7000); if (cfg.auto) ir(race.act + 1, true); }
function ir(i, auto) {
  const L = itin(); if (i < 0 || i >= L.length) return;
  if (recce()) { race.rsec = i; race.rm = 0; setPos(L[i], 0); }
  else { const S = L[race.act], sc = sched()[race.act]; if (auto && S) { if (S.rec.start == null) S.rec.start = sc.start; if (sc.due != null) S.rec.due = sc.due; if (S.kind === 'enlace' && S.rec.ch == null && S.rec.arr != null) S.rec.ch = sc.next; } race.act = i; setPos(L[i], L[i].rec.m); if (L[i].rec.m == null) { race.t2 = 0; race.par = 0; } }
  cambio(); save();
}
// Cambia la hora de largada/salida y avisa cómo queda el próximo control; lo que sigue se recalcula solo
function nuevaHora(S, t) { const L = itin(), i = L.indexOf(S), tr = S.kind === 'tramo', q = tr ? L[i + 1] : S; S.rec.start = t; if (q && q.kind === 'enlace' && q.rec.arr == null) { delete q.rec.due; } const e = q && sched()[L.indexOf(q)]; aviso((tr ? 'Largada ' : 'Salida ') + hms(t).replace(/:00$/, '') + (e && e.due != null && q.kind === 'enlace' ? ' · ' + q.name.split(/→| - /).pop().trim() + ' ahora ' + hmF(e.due) : ''), 7000); pKey = ''; save(); }
const sinSalir = (S, sc) => S.rec.dep == null && S.rec.fin == null && S.rec.arr == null && (S.kind === 'tramo' || !sc.after && P.m < 30);
const sumarMin = n => { const S = act(), sc = sched()[race.act]; nuevaHora(S, (sc.start != null ? sc.start : N.floorMin(now())) + n * 6e4); pinta(); };
function marcar() { if ($('bMarca').classList.contains('hecho')) return aviso('Ya está tomado. Mantené apretado para borrarlo'); // a mano, por si el GPS falla
  const S = act(), R = S.rec, t = now(), sc = sched()[race.act];
  if (S.kind === 'tramo') { if (R.dep == null) { R.dep = t; nuevaHora(S, N.snapStart(t, sc.start)); } else if (R.fin == null) { R.fin = t; fin(S, sc); } }
  else { if (!S.libre && sc.due != null && t < sc.due - 6e4 && !confirm('Faltan ' + dur(sc.due - t) + ' para tu minuto. Presentarte ahora penaliza. ¿Hacer check-in igual?')) return; if (R.arr == null) R.arr = t; R.ch = N.floorMin(t); const q = sc.due != null ? N.penal(R.ch, sc.due, S.libre) : null; aviso('Presentado ' + hmF(R.ch) + (q ? q.seg ? ' · penaliza ' + dur(q.seg * 1000) : ' · sin penalización' : ''), 5000); if (cfg.auto) return ir(race.act + 1, true); }
  bip(900, .1); save(); pinta();
}
const beeps = new Set();
function tick() {
  const t = now(); if (sim) simStep(t);
  for (const h of race.hor || []) if (h.s != null && h.o0 == null && t >= h.s && t - h.s < 6e5) { h.o0 = race.odo; save(); }
  if (cfg.modo === 'enlace') { const h = horA(); if (h) { const rr = Math.ceil((h.t - t) / 1000); for (const [k, f, n] of [...cfg.avisos.map(m => [Math.round(m * 60), 750, 3]), [5, 900, 1], [4, 900, 1], [3, 900, 1], [2, 900, 1], [1, 900, 1], [0, 1500, 2]]) { const id = h.id + h.t + '/' + k; if (rr === k && !beeps.has(id)) { beeps.add(id); bip(f, k ? .1 : .3, n); if (k > 5) aviso(h.n + ' en ' + dur(k * 1000), 5000); } } } }
  alarmas(); alternar(); pinta();
}

/* ---------- Pantalla ---------- */
const V = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const kmh = v => v == null || !isFinite(v) ? '–' : String(Math.round(v * 3.6));
const ICO = { sube: '<path d="M6 34 30 12l24 22M6 58l24-22 24 22M6 82l24-22 24 22"/>', baja: '<path d="m6 10 24 22 24-22M6 34l24 22 24-22M6 58l24 22 24-22"/>', ok: '<path d="m4 48 18 20 34-42"/>', '': '' };
function hero(e, tit, num, uni, eta) { const h = $('hero'); if (h.dataset.e !== e) h.dataset.e = e; V('hTit', tit); V('hNum', num); V('hUni', uni || ''); $('hNum').classList.toggle('lar', num.length > 5); V('hEta', eta || ''); }
function pinta() {
  const t = now(); V('reloj', hms(t)); V('wRel', hms(t)); crono();
  const age = performance.now() - gpsT, g = $('gps'), e = sim ? 'ok' : !gpsT || age > 15000 ? 'off' : gpsAcc > 25 ? 'reg' : 'ok'; g.dataset.e = e; V2(g.lastElementChild, sim ? 'Simulado' : e === 'off' ? 'Sin GPS' : '±' + Math.round(gpsAcc) + ' m');
  if (cfg.modo === 'enlace') return pintaEnlace(t, !sim && age > 6000 ? 0 : vel);
  const S = act(); if (!S) return; if (stg()) return pintaStage(S, !sim && age > 6000 ? 0 : vel);
  if (!P || P.sid !== S.id) setPos(S, recce() ? race.rm : S.rec.m);
  const v = !sim && age > 6000 ? 0 : vel, fu = $('fuera'); const out = P.trk && P.seen && P.off > 100 && v > 2; fu.hidden = !out; if (out) V('fuera', 'Fuera del camino · ' + mk(Math.min(P.off, 99e3)));
  if (recce()) {
    V('rNom', S.name); V('lapN', String(((S.rr || {}).lap || []).length + 1)); V('rVel', kmh(v)); V('rTot', ((S.base || 0) + P.m / 1000).toFixed(2)); V('rPar', (race.par / 1000).toFixed(2)); V('rPL', race.parOff ? 'Parcial detenido' : 'Parcial km'); $('bParcial').classList.toggle('det', race.parOff);
    $('rVel').parentNode.classList.toggle('pasa', v * 3.6 > cfg.maxR + 1); figura(S); if (cfg.rPag === 'marcas') pintaMarcas(); return;
  }
  pintaEnlace(t, v);
}
function crono() { const c = race.cr; const ms = c.ac + (c.on ? Date.now() - c.t0 : 0); V('crN', c.on ? dur(ms) : ms < 36e5 ? durT(ms) : dur(ms)); V('crL', c.on ? 'Tocá para parar' : ms ? 'Mantené para poner en 0' : 'Cronómetro · tocá'); $('bCrono').classList.toggle('on', c.on); }
const V2 = (e, t) => { if (e.textContent !== t) e.textContent = t; };
let pKey = '';
function parciales(S, sc, d, t) {
  const R = S.rec, sp = splitsOf(S), tr = S.kind === 'tramo', nx = sp.find(q => q.m > P.m + 1), ref = sc.dep, key = S.id + [Object.keys(R.sp || {}).length, R.arr, R.fin, sc.due, ref, nx && nx.name, cfg.step, cfg.pm, (R.lap || []).length, cfg.pm === 'fig' ? Object.keys(R.fg || {}).length : 0]; if (key === pKey) return; pKey = key;
  document.querySelectorAll('#pModo button').forEach(b => b.classList.toggle('on', b.dataset.p === cfg.pm));
  const th = a => { $('pH').innerHTML = '<tr>' + a.map(x => '<th>' + x + '</th>').join('') + '</tr>'; }, dif = v => `<td class="${v == null ? '' : v > 10 ? 'r' : 'g'}">${v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + dur(v * 1000)}</td>`;
  if (cfg.pm === 'man') { th(['Parcial', 'Km', 'Tiempo', 'Prom.']); const L = R.lap || []; $('pT').innerHTML = L.map((q, i) => { const a = i ? L[i - 1] : { t: R.start || R.dep || q.t, m: 0 }, s = (q.t - a.t) / 1000, m = q.m - a.m; return `<tr><td>P${i + 1}</td><td>${(m / 1000).toFixed(2)}</td><td>${dur(s * 1000)}</td><td>${s > 3 ? kmh(m / s) : '–'}</td></tr>`; }).reverse().join('') || '<tr><td colspan="4">Tocá Parcial abajo para marcar el primero.</td></tr>'; return; }
  if (cfg.pm === 'fig') { th(['Figura', 'Ideal', 'Real', 'Dif.']); const F = S.rows || [], c = Math.max(0, F.findIndex(q => (q.km - (S.base || 0)) * 1000 > P.m + 1)); $('pT').innerHTML = F.slice(Math.max(0, c - 4), c + 4).map(q => { const id = !tr && ref != null && sc.due != null ? ref + (sc.due - ref) * (q.km - (S.base || 0)) * 1000 / d : null, re = (R.fg || {})[q.km]; return `<tr class="${q === F[c] ? 'prox' : ''}"><td>${q.km.toFixed(2)}</td><td>${id ? hms(id) : '–'}</td><td>${re ? hms(re) : '–'}</td>${dif(id && re ? Math.round((re - id) / 1000) : null)}</tr>`; }).join('') || '<tr><td colspan="4">Hace falta el libro de ruta.</td></tr>'; return; }
  th(['Parcial', 'Ideal', 'Real', 'Dif.']);
  const show = sp.length > 7 ? sp.filter((q, i) => { const c = Math.max(0, sp.indexOf(nx)); return q.fin || (i >= c - 3 && i <= c + 2); }) : sp;
  $('pT').innerHTML = show.map(q => { const id = !tr && ref != null && sc.due != null ? ref + (sc.due - ref) * q.m / d : null, re = q.fin ? (tr ? R.fin : R.arr) : (R.sp || {})[q.name], df = id != null && re != null ? Math.round((re - id) / 1000) : null;
    return `<tr class="${q === nx ? 'prox' : ''}"><td>${esc(q.name)}</td><td>${id ? hms(id) : '–'}</td><td>${re != null ? (tr ? durT(re - (R.start || re)) : hms(re)) : '–'}</td><td class="${df == null ? '' : df > 10 ? 'r' : 'g'}">${df == null ? '–' : (df > 0 ? '+' : df < 0 ? '−' : '') + dur(df * 1000)}</td></tr>`; }).join('');
}
let gKey = '';
function grafico(k, d) { if (!document.getElementById('graf')) return;
  const S = act(); $('graf').hidden = S.kind === 'tramo' || !k.vIdeal; if ($('graf').hidden) return; V('gfIdeal', 'Ideal ' + kmh(k.vIdeal) + ' km/h');
  const c = $('gfC'), w = c.clientWidth, h = c.clientHeight, key = [P.sid, P.hist.length, w, cfg.tema, k.vIdeal | 0] + ''; if (key === gKey || !w) return; gKey = key;
  const r = devicePixelRatio || 1; c.width = w * r; c.height = h * r; const x = c.getContext('2d'); x.scale(r, r); const cs = getComputedStyle(document.documentElement), C = n => cs.getPropertyValue(n).trim();
  const vi = k.vIdeal * 3.6, H = P.hist, rg = Math.min(vi * .5, Math.max(12, ...H.slice(-120).map(q => Math.abs(q[1] - vi) * 1.15))), Y = v => h / 2 - Math.max(-1, Math.min(1, (v - vi) / rg)) * (h / 2 - 8), XX = m => 4 + m / d * (w - 52);
  x.fillStyle = C('--ok'); x.globalAlpha = .28; const b = Math.max(4, vi * .03 / rg * (h / 2)); x.fillRect(0, h / 2 - b, w - 44, b * 2); x.globalAlpha = 1;
  x.strokeStyle = C('--ink'); x.setLineDash([7, 6]); x.lineWidth = 2; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w - 44, h / 2); x.stroke(); x.setLineDash([]);
  if (H.length > 1) { x.lineWidth = 5; x.lineJoin = 'round'; for (let i = 1; i < H.length; i++) { x.strokeStyle = H[i][1] < vi * .97 ? C('--mal') : H[i][1] > vi * 1.03 ? C('--cy') : C('--ok'); x.beginPath(); x.moveTo(XX(H[i - 1][0]), Y(H[i - 1][1])); x.lineTo(XX(H[i][0]), Y(H[i][1])); x.stroke(); } const u = H[H.length - 1]; x.fillStyle = C('--ink'); x.beginPath(); x.arc(XX(u[0]), Y(u[1]), 7, 0, 7); x.fill(); }
  x.fillStyle = C('--dim'); x.font = '600 14px Nav'; x.textAlign = 'right'; x.fillText('+' + Math.round(rg), w - 2, 15); x.fillText('−' + Math.round(rg), w - 2, h - 5); x.fillStyle = C('--ink'); x.fillText(Math.round(vi), w - 2, h / 2 + 5);
}

/* ---------- Libro de ruta ---------- */
let pdf = null, pgCv = new Map(), sigue = true, zoom = 1, rTok = 0, figKey = '', curRow = null;
async function pageCanvas(n) { // hoja recortada (sin los márgenes blancos)
  const key = n; if (pgCv.has(key)) { const v = pgCv.get(key); pgCv.delete(key); pgCv.set(key, v); return v; }
  const job = (async () => {
    const pg = await pdf.getPage(n), mini = pg.getViewport({ scale: .4 }), a = document.createElement('canvas'); a.width = mini.width; a.height = mini.height; await pg.render({ canvasContext: a.getContext('2d', { willReadFrequently: true }), viewport: mini }).promise;
    const q = a.getContext('2d').getImageData(0, 0, a.width, a.height).data; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) { const i = (y * a.width + x) * 4; if (q[i] + q[i + 1] + q[i + 2] < 660) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    const b = x1 - x0 > 40 && y1 - y0 > 40 ? { x: Math.max(0, x0 / .4 - 5), y: Math.max(0, y0 / .4 - 5), w: (x1 - x0) / .4 + 12, h: (y1 - y0) / .4 + 12 } : { x: 0, y: 0, w: mini.width / .4, h: mini.height / .4 };
    const sc = Math.min(4, 1500 / b.w), vp = pg.getViewport({ scale: sc, offsetX: -b.x * sc, offsetY: -b.y * sc }), c = document.createElement('canvas'); c.width = b.w * sc; c.height = b.h * sc; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    return { c, sc, b, H: pg.view[3] };
  })(); pgCv.set(key, job); while (pgCv.size > 5) pgCv.delete(pgCv.keys().next().value); return job;
}
async function verPag(n, row) {
  $('pdfVacio').hidden = !!pdf; $('pdfC').hidden = !pdf; if (!pdf) { V('pNum', '– / –'); return; }
  n = Math.max(1, Math.min(pdf.numPages, n || 1)); race.pag = n; V('pNum', n + ' / ' + pdf.numPages); const tk = ++rTok, g = await pageCanvas(n); if (tk !== rTok) return;
  const box = $('pdfCaja'), w = box.clientWidth * zoom, c = $('pdfC'), r = Math.min(devicePixelRatio || 1, 2); if (w < 10) return; const f = w / g.b.w; c.width = w * r; c.height = g.b.h * f * r; c.style.width = w + 'px'; c.style.height = g.b.h * f + 'px';
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(g.c, 0, 0, c.width, c.height);
  if (row && row.page === n) { const y = (g.H - row.y1 - g.b.y) * f, h = (row.y1 - row.y0) * f; x.lineWidth = 6 * r; x.strokeStyle = $('pdfCaja').classList.contains('inv') ? '#E65300' : '#0091C2'; x.globalAlpha = 1; x.strokeRect(3 * r, y * r, c.width - 6 * r, h * r); x.globalAlpha = .13; x.fillStyle = x.strokeStyle; x.fillRect(3 * r, y * r, c.width - 6 * r, h * r); x.globalAlpha = 1; box.scrollTo({ top: Math.max(0, y - box.clientHeight * .35), behavior: 'smooth' }); } else if (!row) box.scrollTop = 0;
  if (n < pdf.numPages) pageCanvas(n + 1).catch(() => {});
}
function figura(S) { // próxima figura del libro según el km recorrido
  const km = (S.base || 0) + P.m / 1000, rows = S.rows || [], r = rows.find(q => q.km > km + .004), en = r ? (r.km - km) * 1000 : 0;
  if (recce()) { $('pxF').hidden = !r; if (r) { V('pxD', mk(en)); V('pxT', 'Figura ' + (r.fig || '') + ' · km ' + r.km.toFixed(2)); } $('pSigue').classList.toggle('on', sigue); $('pSigue').hidden = !rows.length; }

  const key = S.id + (r ? r.page + '/' + r.km : '-') + cfg.modo; if (key === figKey) return; figKey = key; curRow = r || null;
  if (!pdf) return;
  if (recce()) { if (sigue) { if (r) verPag(r.page, r); else if (S.page) verPag(S.page); } }
  else if (r && document.getElementById('figC')) pageCanvas(r.page).then(g => { if (curRow !== r) return; const c = $('figC'), y = (g.H - r.y1 - g.b.y) * g.sc, h = (r.y1 - r.y0) * g.sc; c.width = g.c.width; c.height = h; c.getContext('2d').drawImage(g.c, 0, y, g.c.width, h, 0, 0, g.c.width, h); }).catch(() => {});
}
const mano = n => { sigue = false; verPag(n); $('pSigue').classList.remove('on'); };

/* ---------- Mapa ---------- */
const LC = { noche: { bg: '#0B0E11', agua: '#12303F', verde: '#111A14', c1: '#3A444E', c2: '#7C8894', c3: '#B9C3CC', tx: '#E8EDF1', hl: '#000', e: '#19D3FF', t: '#FFC821', o: '#4C7F93' }, sol: { bg: '#F2F3F1', agua: '#A9D3E8', verde: '#DFEBD6', c1: '#B4B9BD', c2: '#7B838A', c3: '#444C53', tx: '#000', hl: '#fff', e: '#0057D9', t: '#D62900', o: '#7AA3DA' } };
let tplP = null; const tpl = () => tplP || (tplP = fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => { localStorage.setItem('nav-tpl', j.tiles[0]); return j.tiles[0]; }).catch(() => { const l = localStorage.getItem('nav-tpl'); tplP = null; if (l) return l; throw new Error('sin mapa'); }));
const MC = 'mapa-navegante'; // los mapas guardados no se borran al actualizar la app
async function tile(path) { const k = new Request(location.origin + '/__mapa/' + path), c = window.caches ? await caches.open(MC) : null, h = c && await c.match(k); if (h) return h.arrayBuffer(); let u; if (path[0] === 't') { const [, z, x, y] = path.split('/'); u = (await tpl()).replace('{z}', z).replace('{x}', x).replace('{y}', y); } else u = 'https://tiles.openfreemap.org/fonts/' + path.slice(2) + '.pbf'; let r; try { r = await fetch(u); } catch (e) { if (path[0] === 'f') return new ArrayBuffer(0); throw e; } if (!r.ok && r.status !== 204) throw new Error('mapa ' + r.status); const b = await r.arrayBuffer(); if (c) c.put(k, new Response(b.slice(0))).catch(() => {}); return b; }
maplibregl.addProtocol('nav', async q => ({ data: await tile(decodeURI(q.url.slice(6))) }));
function estilo() {
  const c = LC[cfg.tema], A = act(), F = [], L = itin(); L.forEach(s => { if (s.c) F.push({ type: 'Feature', properties: { k: s.kind, a: s === A ? 1 : 0, x: s.src === 'aprox' ? 1 : 0 }, geometry: { type: 'LineString', coordinates: s.c } }); });
  const cls = (...a) => ['match', ['get', 'class'], a, true, false], W = (a, b) => ['interpolate', ['exponential', 1.5], ['zoom'], 8, a, 16, b], road = (id, f, col, a, b, mz) => ({ id, type: 'line', source: 'm', 'source-layer': 'transportation', minzoom: mz || 0, filter: f, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': col, 'line-width': W(a, b) } });
  const txt = (id, sl, f, field, size, font, pl) => ({ id, type: 'symbol', source: 'm', 'source-layer': sl, filter: f, layout: Object.assign({ 'text-field': field, 'text-size': size, 'text-font': [font] }, pl ? { 'symbol-placement': 'line' } : {}), paint: { 'text-color': cfg.sat ? '#fff' : c.tx, 'text-halo-color': cfg.sat ? '#000' : c.hl, 'text-halo-width': 1.8 } });
  const rl = (id, f, col, w, x) => ({ id, type: 'line', source: 'r', filter: f, layout: { 'line-cap': x ? 'butt' : 'round', 'line-join': 'round' }, paint: Object.assign({ 'line-color': col, 'line-width': w }, x ? { 'line-dasharray': [1.6, 1.2] } : {}) });
  const sc = cfg.sat ? LC.noche : c, ly = [{ id: 'bg', type: 'background', paint: { 'background-color': c.bg } }];
  if (cfg.sat) ly.push({ id: 'sat', type: 'raster', source: 'sat' }); else ly.push({ id: 'v', type: 'fill', source: 'm', 'source-layer': 'landcover', filter: cls('wood', 'grass'), paint: { 'fill-color': c.verde } }, { id: 'w', type: 'fill', source: 'm', 'source-layer': 'water', paint: { 'fill-color': c.agua } }, { id: 'ww', type: 'line', source: 'm', 'source-layer': 'waterway', paint: { 'line-color': c.agua, 'line-width': W(.6, 3) } }, road('r1', cls('minor', 'service', 'track', 'path'), c.c1, .4, 6, 10), road('r2', cls('secondary', 'tertiary'), c.c2, .8, 9), road('r3', cls('motorway', 'trunk', 'primary'), c.c3, 1.2, 12));
  ly.push(txt('tc', 'transportation_name', cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary'), ['coalesce', ['get', 'ref'], ['get', 'name'], ''], 13, 'Noto Sans Regular', 1), txt('tp', 'place', cls('city', 'town', 'village', 'hamlet', 'suburb'), ['coalesce', ['get', 'name'], ''], ['match', ['get', 'class'], 'city', 19, 'town', 17, 14], 'Noto Sans Bold'));
  const is = (k, a, x) => ['all', ['==', ['get', 'k'], k], ['==', ['get', 'a'], a], ['==', ['get', 'x'], x || 0]];
  ly.push(rl('o1', is('enlace', 0), sc.o, 3), rl('o1x', is('enlace', 0, 1), sc.o, 3, 1), rl('o2', is('tramo', 0), sc.t, 3.5), rl('ac', ['==', ['get', 'a'], 1], cfg.tema === 'sol' && !cfg.sat ? '#fff' : '#000', 13), rl('a1', is('enlace', 1), sc.e, 7.5), rl('a1x', is('enlace', 1, 1), sc.e, 7, 1), rl('a2', is('tramo', 1), sc.t, 7.5));
  return { version: 8, glyphs: 'nav://f/{fontstack}/{range}', sources: { m: { type: 'vector', tiles: ['nav://t/{z}/{x}/{y}'], maxzoom: 14, attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © OpenMapTiles · Datos © OpenStreetMap' }, sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 18, attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics' }, r: { type: 'geojson', data: { type: 'FeatureCollection', features: F } } }, layers: ly };
}
let map = null, yo = null, marks = [], follow = true, brg = 0;
try {
  map = new maplibregl.Map({ container: 'mapa', style: estilo(), center: [-64.5, -32.5], zoom: 6, attributionControl: { compact: true }, pitchWithRotate: false, touchPitch: false, fadeDuration: 0 });
  map.on('error', () => {}); const cr = () => { const a = document.querySelector('.maplibregl-ctrl-attrib'); if (a) { a.removeAttribute('open'); a.classList.remove('maplibregl-compact-show'); } }; map.once('load', cr); setTimeout(cr, 600); map.on('dragstart', () => setFollow(false));
} catch (e) { $('mapa').innerHTML = '<p style="padding:20px">Este dispositivo no puede mostrar el mapa.</p>'; }
const setFollow = v => { follow = v; $('bCentro').classList.toggle('on', v); };
function dibuja() {
  if (!map) return; map.setStyle(estilo()); marks.forEach(m => m.remove()); marks = []; const A = act(), put = (p, t, c) => { const d = document.createElement('div'); d.className = 'tag ' + c; d.textContent = t; marks.push(new maplibregl.Marker({ element: d, anchor: 'bottom' }).setLngLat(p).addTo(map)); };
  const seen = new Set(); itin().forEach(s => { if (s.kind === 'tramo' && s.c && s !== A) { const k = s.c[0] + ''; if (A && A.c && k === A.c[0] + '' || seen.has(k)) return; seen.add(k); const same = itin().filter(q => q.kind === 'tramo' && q.c && q.c[0] + '' === k).map(q => q.name.replace(/^PE /, '')); put(N.at(pathOf(s), pathOf(s).len / 2).pt, s.name.startsWith('PE ') ? 'PE ' + same.join('/') : s.name, 't p'); } });
  if (A && (stg() || recce() && A.kind === 'tramo')) return marcasStage(A, put);
  if (A) { const e = A.c, ini = e ? e[0] : A.a, fi = e ? e[e.length - 1] : A.z, [n1, n2] = A.kind === 'tramo' ? ['Largada', 'Llegada'] : A.name.split('→').map(x => x.trim()); if (ini) put(ini, n1, A.kind === 'tramo' ? 't' : ''); if (fi) put(fi, n2 || 'Fin', A.kind === 'tramo' ? 't' : ''); }
}
function verTodo(s) { if (!map) return; const b = new maplibregl.LngLatBounds(); (s ? [s] : itin()).forEach(q => { (q.c || [q.a, q.z].filter(Boolean)).forEach(p => b.extend(p)); }); if (!b.isEmpty()) { setFollow(false); map.resize(); map.fitBounds(b, { padding: 46, bearing: 0, duration: 0, maxZoom: 15 }); } }
let zSet = false;
function mapFix(f) {
  if (!map) return; if (f.h != null && isFinite(f.h) && vel > 1.5) brg = f.h; else if (last && vel > 1.5 && N.hav(last.p, f.p) > 4) brg = N.bearing(last.p, f.p); else if (!stg() && P && P.trk && P.off < 40 && P.seen) brg = N.at(P.trk.p, P.trk.s).brg;
  if (!yo) { const d = document.createElement('div'); d.className = 'yo'; d.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2 4.500 21l7.500-4.200L19.500 21z"/></svg>'; yo = new maplibregl.Marker({ element: d, rotationAlignment: 'map' }).setLngLat(f.p).addTo(map); }
  yo.setLngLat(f.p).setRotation(brg);
  if (follow) { const o = { center: f.p, bearing: cfg.norte ? 0 : brg, duration: sim ? 240 : 900, easing: t => t, offset: [0, cfg.norte ? 0 : map.getContainer().clientHeight * .18] }; if (!zSet) { o.zoom = recce() ? 15 : 14; zSet = true; } map.easeTo(o); }
}

/* ---------- Caminos de los enlaces ---------- */
let ruteando = false;
async function rutear(todo) {
  const L = itin().filter(s => s.kind === 'enlace' && s.a && s.z && (!s.c || (todo && s.src === 'aprox'))); if (ruteando || !L.length) return estadoR(); if (!navigator.onLine) { estadoR(); return; }
  ruteando = true; const memo = new Map(); let i = 0;
  for (const s of L) {
    V('aR', 'Buscando ' + (++i) + ' de ' + L.length + '…'); const key = [s.a, s.z, s.km] + ''; let best = memo.get(key);
    if (!best) { const via = (s.gps || []).map(g => g.p);
      for (const w of via.length ? [[s.a, s.z], [s.a, ...via, s.z]] : [[s.a, s.z]]) { for (const srv of ['https://router.project-osrm.org/route/v1/driving/', 'https://routing.openstreetmap.de/routed-car/route/v1/driving/']) try {
            const j = await (await fetch(srv + w.map(p => p[0].toFixed(5) + ',' + p[1].toFixed(5)).join(';') + '?overview=full&geometries=geojson&alternatives=' + (w.length < 3))).json(); if (j.code !== 'Ok') continue;
            for (const r of j.routes) { const e = Math.abs(r.distance / 1000 - s.km) / s.km; if (!best || e < best.e) best = { e, c: r.geometry.coordinates, d: r.distance }; } await new Promise(r => setTimeout(r, 1100)); break; } catch (e) {} if (best && best.e < .025) break; }
      if (best) memo.set(key, best); }
    if (best && race.sectors.includes(s)) { s.c = best.c; s.src = best.e < .025 || Math.abs(best.d / 1000 - s.km) < .1 ? 'ruta' : 'aprox'; s.kmR = best.d / 1000; }
  }
  ruteando = false; save(); estadoR(); lista(); dibuja(); if (act() && P && !sim) { const m = P.m; setPos(act(), m); } if (!last) verTodo();
}
function estadoR() { const L = itin().filter(s => s.kind === 'enlace'), ok = L.filter(s => s.c && s.src !== 'aprox').length, ap = L.filter(s => s.src === 'aprox').length; V('aR', !L.length ? 'Aparecen al cargar la carrera' : `${ok} de ${L.length} coinciden con el km oficial` + (ap ? ` · ${ap} aproximados` : '')); }
async function bajarMapa() {
  const T = new Set(), b = $('bOff'); const add = (p, z, r) => { const n = 2 ** z, x = Math.floor((p[0] + 180) / 360 * n), y = Math.floor((1 - Math.asinh(Math.tan(p[1] * Math.PI / 180)) / Math.PI) / 2 * n); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) T.add('t/' + z + '/' + (x + i) + '/' + (y + j)); };
  itin().forEach(s => (s.c || [s.a, s.z].filter(Boolean)).forEach(p => { for (let z = 5; z <= 14; z++) add(p, z, 1); })); ['Noto Sans Regular', 'Noto Sans Bold'].forEach(f => ['0-255', '256-511', '8192-8447'].forEach(r => T.add('f/' + f + '/' + r)));
  const L = [...T]; let n = 0, er = 0; b.disabled = true; try { await tpl(); } catch (e) { b.disabled = false; return aviso('Necesitás internet para bajar el mapa'); }
  await Promise.all(Array.from({ length: 6 }, async () => { while (L.length) { const t = L.pop(); try { await tile(t); } catch (e) { er++; } if (++n % 10 === 0) V('aM', 'Bajando ' + Math.round(n / T.size * 100) + ' %'); } })); b.disabled = false;
  const m = er > T.size * .05 ? 'Quedó incompleto, probá de nuevo con mejor señal' : 'Listo: el mapa de caminos funciona sin señal (satélite no)'; race.mapa = m; V('aM', m); save();
}

/* ---------- Carga de archivos ---------- */
const hayT = () => race.sectors.some(s => s.rec && (s.rec.arr || s.rec.fin || s.rec.dep));
function armar() {
  race.sectors = race.book && race.book.length ? N.fromBook(race.book, race.kml) : race.kml ? N.buildSectors(race.kml) : []; race.sectors.forEach(s => { if (s.c && !s.src) s.src = 'kmz'; });
  const L = itin(); race.act = Math.max(0, L.findIndex(s => s.start && s.dia !== 'SH')); race.rsec = 0; race.rm = 0; paths.clear(); P = null; figKey = pKey = '';
  $('inicio').hidden = !!L.length; save(true); cambio(); lista(); verTodo(); estadoR(); if (race.book) rutear(); gps();
}
async function leerKmz(buf) { let t; const u = new Uint8Array(buf); if (u[0] === 0x50 && u[1] === 0x4B) { const z = await JSZip.loadAsync(buf), f = Object.keys(z.files).filter(x => /\.kml$/i.test(x)).sort((a, b) => (b === 'doc.kml') - (a === 'doc.kml'))[0]; if (!f) throw new Error('El KMZ no trae un KML adentro'); t = await z.file(f).async('string'); } else t = new TextDecoder().decode(u); const k = N.parseKml(t, DOMParser); if (!k.lines.length) throw new Error('No encontré ningún trazado en el archivo'); return k; }
async function abrirPdf(buf) { pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false }).promise; pgCv.clear(); }
async function leerLibro() { const o = []; for (let i = 1; i <= pdf.numPages; i++) { if (i % 10 === 1) aviso('Leyendo el libro de ruta: ' + i + ' de ' + pdf.numPages, 9000); const pg = await pdf.getPage(i), t = await pg.getTextContent(); o.push({ n: i, items: t.items.filter(x => x.str.trim()).map(x => ({ t: x.str, x: x.transform[4], y: x.transform[5], w: x.width, z: Math.hypot(x.transform[0], x.transform[1]) })) }); pg.cleanup(); } return N.parseBook(o); }
async function cargar(tipo, file, nombre) {
  try {
    const buf = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
    if (tipo === 'kmz') { const k = await leerKmz(buf); if (hayT() && !confirm('Ya hay tiempos tomados. Al cargar otro KMZ se borran. ¿Seguir?')) return; race.kml = k; race.kmzName = nombre; armar(); aviso(itin().filter(s => s.kind === 'tramo').length + ' tramos y ' + itin().filter(s => s.kind === 'enlace').length + ' enlaces'); }
    else { aviso('Abriendo el PDF…', 9000); await abrirPdf(buf); await kv.set('pdf', buf); race.pdfName = nombre; race.pag = 1; const b = await leerLibro();
      if (b.length) { if (!(hayT() && !confirm('Ya hay tiempos tomados. Si armo el itinerario desde el libro se borran. ¿Seguir?'))) { race.book = b; armar(); } aviso('Itinerario armado desde el libro: ' + itin().length + ' sectores', 5000); }
      else { race.book = null; $('inicio').hidden = !!itin().length; aviso('El libro se puede ver, pero no pude leer el itinerario. Cargá los tiempos a mano.', 6000); } verPag(race.pag); save(); }
    archivos();
  } catch (e) { console.error(e); aviso('No pude leer el archivo. ' + (e.message || ''), 6000); }
}
async function ejemplo() { if (race.sectors.length && !confirm('El ejemplo reemplaza la carrera cargada. ¿Seguir?')) return; try { const [a, b] = await Promise.all(['ejemplo.kmz', 'ejemplo.pdf'].map(f => fetch(f).then(r => r.arrayBuffer()))); race.book = null; race.sectors = []; await abrirPdf(b); await kv.set('pdf', b); race.pdfName = 'Ejemplo inventado'; await cargar('kmz', a, 'Ejemplo inventado'); const L = itin(), T = [25, null, 35, null, 45]; L.forEach((s, i) => { if (T[i]) s.allowed = T[i] * 6e4; s.page = i + 1; }); L[0].start = hmF(now() + 12e4); save(); cambio(); lista(); menu(false); aviso('Ejemplo cargado. Tocá Menú → Simular para verlo andar.', 6000); } catch (e) { aviso('No pude abrir el ejemplo'); } }
function archivos() { V('aK', race.kmzName || 'Sin cargar'); V('aP', race.pdfName || 'Sin cargar'); V('aM', race.mapa || 'Bajá los caminos alrededor del recorrido, con wifi'); }

/* ---------- Menú ---------- */
let abierto = null;
function lista() {
  const sc = sched(), L = itin(), otros = race.sectors.filter(s => s.kind === 'otro');
  $('lista').innerHTML = L.map((s, i) => { const e = sc[i], tr = s.kind === 'tramo', q = s.kind === 'enlace' && s.src === 'aprox' ? ' · <em>camino aproximado</em>' : s.kind === 'enlace' && !s.c ? ' · <em>sin camino, por odómetro</em>' : '', f = s.gap && !s.start && s.dia !== 'SH' ? ' · <em>falta la hora de salida</em>' : !tr && !s.allowed && s.dia !== 'SH' ? ' · <em>falta el tiempo otorgado</em>' : '';
    return `<div class="sec ${s === L[race.act] ? 'act' : ''}"><button class="cabz" data-s="${s.id}"><span class="bd ${tr ? 't' : ''}">${tr ? 'T' : 'E'}</span><span class="nm"><b>${esc(s.name)}</b><span>${esc(s.sub || '')}${s.sub ? ' · ' : ''}${(D(s) / 1000).toFixed(2)} km${s.allowed ? ' · ' + durMin(s.allowed) : ''}${q}${f}</span></span><span class="hr num">${tr ? (e.start != null ? hmF(e.start) : '') : e.due != null ? hmF(e.due) : ''}</span></button>${abierto === s.id ? editor(s, i) : ''}</div>`; }).join('') + (otros.length ? `<p class="ay" style="margin-top:14px">Otros trazados del KMZ, fuera del itinerario:</p>` + otros.map(s => `<div class="sec"><button class="cabz" data-s="${s.id}"><span class="bd o">–</span><span class="nm"><b>${esc(s.name)}</b><span>${(D(s) / 1000).toFixed(2)} km</span></span></button>${abierto === s.id ? editor(s, -1) : ''}</div>`).join('') : '');
}
const editor = (s, i) => `<div class="ed" data-id="${s.id}"><label>Nombre<input data-f="name" value="${esc(s.name)}"></label><label>Tipo<select data-f="kind">${[['enlace', 'Enlace'], ['tramo', 'Tramo'], ['otro', 'No usar']].map(o => `<option value="${o[0]}" ${s.kind === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label><label>Km oficiales<input data-f="km" inputmode="decimal" value="${s.km || ''}" placeholder="${s.c ? (pathOf(s).len / 1000).toFixed(2) : ''}"></label>${s.kind === 'enlace' ? `<label>Tiempo otorgado (min o h:mm)<input data-f="allowed" value="${s.allowed ? durMin(s.allowed).replace(' min', '') : ''}" placeholder="35 o 1:10"></label><label class="ch"><input type="checkbox" data-f="libre" ${s.libre ? 'checked' : ''}>Se puede presentar antes sin penalizar</label>` : ''}<label>${s.kind === 'tramo' ? 'Largada' : 'Salida'} del 1er auto<input data-f="start" type="time" value="${esc(s.start)}"></label><label>Página del libro<input data-f="page" inputmode="numeric" value="${s.page || ''}"></label><div class="fila"><button class="btn pri" data-a="ir">Ir a este sector</button>${i >= 0 ? '<button class="btn" data-a="sub">Subir</button><button class="btn" data-a="baj">Bajar</button>' : ''}${s.c ? '<button class="btn" data-a="inv">Invertir sentido</button>' : ''}<button class="btn" data-a="dup">Duplicar</button><button class="btn mal" data-a="lim">Borrar sus tiempos</button></div></div>`;
$('lista').addEventListener('click', e => {
  const c = e.target.closest('.cabz'), a = e.target.closest('[data-a]'); if (c) { abierto = abierto === c.dataset.s ? null : c.dataset.s; return lista(); } if (!a) return;
  const s = race.sectors.find(q => q.id === a.closest('.ed').dataset.id), X = race.sectors, i = X.indexOf(s), keep = itin()[race.act], k = a.dataset.a;
  if (k === 'ir') { ir(itin().indexOf(s)); return menu(false); } if (k === 'sub' && i > 0) { X.splice(i, 1); X.splice(i - 1, 0, s); } if (k === 'baj' && i < X.length - 1) { X.splice(i, 1); X.splice(i + 1, 0, s); } if (k === 'inv') { s.c = s.c.slice().reverse(); P = null; } if (k === 'dup') X.splice(i + 1, 0, Object.assign({}, s, { id: N.id(), rec: {}, rr: null, start: '' })); if (k === 'lim') { s.rec = {}; if (s === act()) setPos(s, 0); }
  race.act = Math.max(0, itin().indexOf(keep)); save(); lista(); cambio();
});
$('lista').addEventListener('change', e => {
  const f = e.target.dataset.f; if (!f) return; const s = race.sectors.find(q => q.id === e.target.closest('.ed').dataset.id), v = e.target.value.trim(), keep = itin()[race.act];
  if (f === 'allowed') { const d = N.parseDur(v); if (d !== d) return aviso('Escribí minutos (35) u horas (1:10)'); s.allowed = d; delete s.rec.due; } else if (f === 'km') s.km = parseFloat(v.replace(',', '.')) || null; else if (f === 'page') s.page = parseInt(v) || null; else if (f === 'start') { s.start = v; delete s.rec.start; delete s.rec.due; } else if (f === 'libre') s.libre = e.target.checked; else s[f] = v;
  race.act = Math.max(0, itin().indexOf(keep)); save(); lista(); cambio();
});
function menu(v) { $('menu').hidden = !v; if (v) { archivos(); estadoR(); lista(); ajustes(); } else setTimeout(() => { map && map.resize(); }, 50); }
function ajustes() { $('jP').value = cfg.step; $('jE').value = cfg.maxE; $('jR').value = cfg.maxR; $('jS').checked = cfg.son; $('jA').checked = cfg.auto; $('jD').value = cfg.delay; V('cOff', cfg.off ? 'Corrección: ' + (cfg.off > 0 ? '+' : '−') + (Math.abs(cfg.off) / 1000).toFixed(1) + ' s' : 'Sin corrección'); $('jG').value = cfg.gap; $('vR').value = vistaDe('recce'); $('vE').value = vistaDe('enlace'); $('vS').value = vistaDe('stage'); $('vT').value = cfg.alt; $('jL').value = window.NAV_LANG || 'es'; $('jRef').value = cfg.sRef; $('jC').value = cfg.cal.toFixed(4); V('ver', 'Navegante ' + VER); }
for (const [i, m] of [['vR', 'recce'], ['vE', 'enlace'], ['vS', 'stage']]) $(i).onchange = e => { cfg.vis = Object.assign({}, cfg.vis, { [m]: e.target.value }); saveCfg(); grilla(); vista(); };
$('vT').onchange = e => { cfg.alt = +e.target.value; saveCfg(); };
$('jL').onchange = e => { cfg.lang = e.target.value; saveCfg(); location.reload(); };
$('jRef').onchange = e => { cfg.sRef = e.target.value; saveCfg(); ST = null; pinta(); };
for (const [i, k, mn] of [['jP', 'step', .5], ['jE', 'maxE', 20], ['jR', 'maxR', 20], ['jD', 'delay', -600], ['jG', 'gap', 1], ['jC', 'cal', .8]]) $(i).onchange = e => { const v = parseFloat(e.target.value); if (v >= mn) { cfg[k] = v; saveCfg(); pKey = ''; lista(); } else e.target.value = cfg[k]; };
$('jS').onchange = e => { cfg.son = e.target.checked; saveCfg(); bip(900, .1); }; $('jA').onchange = e => { cfg.auto = e.target.checked; saveCfg(); };
const corr = v => { cfg.off = v; saveCfg(); ajustes(); }; $('cMen').onclick = () => corr(cfg.off - 1000); $('cMas').onclick = () => corr(cfg.off + 1000); $('cCero').onclick = () => corr(0); $('cSync').onclick = () => { const t = Date.now() + cfg.off; corr(cfg.off + Math.round(t / 6e4) * 6e4 - t); };

/* ---------- Simulación ---------- */
function simIni() {
  const L = itin(); if (!L.length) return; if (sim) simFin(); if (recce()) setModo('enlace'); const i = race.act, S = L[i], bk = JSON.stringify({ r: L.map(s => s.rec), a: race.act, rs: race.rsec, rm: race.rm, o: race.odo, p: race.par });
  const sc = N.schedule(L, i, now(), cfg.delay, cfg.gap)[i]; save(true); let st = sc.dep; S.rec = {}; if (st == null) { st = N.floorMin(now()) + 6e4; S.rec.start = st; } if (sc.after && L[i - 1].rec.start == null) { L[i - 1].rec.start = sc.start != null ? sc.start : st; st = N.schedule(L, i, now(), cfg.delay, cfg.gap)[i].dep; L[i - 1].rec.fin = st; }
  sim = { bk, t0: st - 1e4, p0: performance.now(), k: 10, m: 0, sid: S.id, tl: null }; last = null; setPos(S, 0); setFollow(true); zSet = false; $('simbar').hidden = false; simK(10); menu(false); cambio();
}
function simK(k) { const t = now(); sim.t0 = t; sim.p0 = performance.now(); sim.k = k; document.querySelectorAll('#simbar [data-x]').forEach(b => b.classList.toggle('on', +b.dataset.x === k)); }
function simStep(t) { if (sim.stage) return simStageStep(t);
  const S = act(), p = S && pathOf(S), d = D(S); if (sim.sid !== S.id) { sim.sid = S.id; sim.m = 0; } const dt = sim.tl ? Math.min(20, (t - sim.tl) / 1000) : 0; sim.tl = t; const sc = sched()[race.act]; let v = 0; if (recce()) v = 60 / 3.6; else if (sc.dep != null && t >= sc.dep && S.rec.arr == null) v = S.kind === 'tramo' ? 95 / 3.6 : (sc.due ? d / ((sc.due - sc.dep) / 1000) : 16) * (1.06 + .2 * Math.sin(sim.m / Math.max(900, d / 14)));
  const dm = Math.min(v * dt, d + 1 - sim.m); sim.m = Math.min(d, sim.m + Math.max(0, dm)); if (recce() && sim.m >= d) { ir(race.rsec + 1); return; }
  const q = p ? N.at(p, sim.m / d * p.len) : { pt: S.a || (last ? last.p : [-64.5, -31.5]), brg: 0 }; onFix({ p: q.pt, t, v, acc: 5, h: q.brg, dm: v * dt });
}
function simFin() { if (!sim) return; if (sim.stage) { Object.values(race.st || {}).forEach(X => { X.pas = X.pas.filter(q => !q.sim); }); race.stRun = null; ST = null; sim = null; last = null; gpsT = 0; vel = 0; $('simbar').hidden = true; cambio(); gps(); return; } const b = JSON.parse(sim.bk), L = itin(); L.forEach((s, i) => s.rec = b.r[i] || {}); race.act = b.a; race.rsec = b.rs; race.rm = b.rm; race.odo = b.o; race.par = b.p; sim = null; last = null; gpsT = 0; vel = 0; $('simbar').hidden = true; setPos(act(), recce() ? race.rm : act().rec.m); cambio(); gps(); }
document.querySelectorAll('#simbar [data-x]').forEach(b => b.onclick = () => simK(+b.dataset.x)); $('simFin').onclick = simFin; $('bSim').onclick = () => stg() ? simStage() : simIni();

/* ---------- Calculadora de tiempos y alarmas ---------- */
const K = { en: '', ac: null, op: null, cinta: [], res: false }, DIA = 864e5;
const enS = () => { const e = K.en.padStart(6, '0'), n = e.length; return +e.slice(0, n - 4) * 3600 + +e.slice(n - 4, n - 2) * 60 + +e.slice(n - 2); };
const fS = s => (s < 0 ? '−' : '') + Math.floor(Math.abs(s) / 3600) + ':' + p2(Math.floor(Math.abs(s) % 3600 / 60)) + ':' + p2(Math.abs(s) % 60);
const valor = () => K.en ? enS() : K.ac || 0;
function kPinta() { const e = K.en ? K.en.padStart(6, '0') : null, s = Math.abs(K.ac || 0), n = e && e.length, a = e ? [e.slice(0, n - 4), e.slice(n - 4, n - 2), e.slice(n - 2)] : [(K.ac < 0 ? '−' : '') + p2(Math.floor(s / 3600)), p2(Math.floor(s % 3600 / 60)), p2(s % 60)]; ['kH', 'kM', 'kS'].forEach((i, j) => V(i, a[j])); $('kDis').classList.toggle('res', K.res); $('kCinta').innerHTML = '<bdi>' + esc(K.cinta.join(' ')) + '</bdi>'; document.querySelectorAll('#kTec .op').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === K.op)); }
function kOper() { if (!K.en) return; const v = enS(); K.ac = K.op === '+' ? K.ac + v : K.op === '-' ? K.ac - v : v; K.cinta.push(fS(v)); K.en = ''; }
function tecla(k) {
  if (/^\d+$/.test(k)) { if (K.res) { K.ac = null; K.cinta = []; K.res = false; K.op = null; } if ((K.en + k).length <= 6) K.en = (K.en + k).replace(/^0+(?=\d)/, ''); if (/^0+$/.test(K.en)) K.en = '0'; }
  else if (k === 'b') K.en = K.en.slice(0, -1); else if (k === 'c') { K.en = ''; K.ac = null; K.op = null; K.cinta = []; K.res = false; }
  else if (k === '=') { if (K.op && K.en) { kOper(); K.cinta.push('='); K.op = null; K.res = true; } }
  else { if (K.res) { K.cinta = [fS(K.ac)]; K.res = false; } else if (K.en) kOper(); else if (K.ac == null) return; else K.cinta.pop(); K.op = k; K.cinta.push(k === '-' ? '−' : '+'); }
  kPinta();
}
$('kTec').onclick = e => { const b = e.target.closest('[data-k]'); if (b) tecla(b.dataset.k); };
document.addEventListener('keydown', e => { if ($('calc').hidden || /INPUT|SELECT/.test(e.target.tagName)) return; const k = e.key === 'Enter' ? '=' : e.key === 'Backspace' ? 'b' : e.key; if (/^(\d|[+\-=b])$/.test(k)) { e.preventDefault(); tecla(k); } });
$('kAhora').onclick = () => { if (K.res) tecla('c'); const d = new Date(Date.now() + cfg.off); K.en = p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()); kPinta(); };
let AL = []; try { AL = JSON.parse(localStorage.getItem('nav-alarmas') || '[]'); } catch (e) {}
const ahoraR = () => Date.now() + cfg.off, saveAL = () => { localStorage.setItem('nav-alarmas', JSON.stringify(AL)); alLista(); };
function alLista() { AL.sort((a, b) => a.t - b.t); const on = AL.filter(a => !a.ok).length; $('alN').hidden = !on; V('alN', String(on)); $('aLis').innerHTML = AL.map(a => `<div class="al ${a.ok ? 'no' : ''}"><b class="num">${hms(a.t)}</b><span>${esc(a.n)}<small>${a.ok ? '' : new Date(a.t).getDate() !== new Date(ahoraR()).getDate() ? 'Mañana · ' : ''}${a.ok ? 'Ya sonó' : a.pre ? 'Avisa ' + a.pre + ' min antes' : 'Sin aviso previo'}</small></span><button data-x="${a.id}">Quitar</button></div>`).join('') || '<p class="ay" style="margin-top:12px">No hay alarmas.</p>'; }
function nueva(t, n, pre) { const r = ahoraR(); AL.push({ id: N.id(), t, n: n || 'Alarma', pre: pre || 0, av: !pre || t - pre * 6e4 <= r, ok: false }); saveAL(); bip(1000, .08); aviso('Alarma a las ' + hms(t)); }
const alDia = s => { const d = new Date(ahoraR()); d.setHours(0, 0, 0, 0); let t = d.getTime() + (((s % 86400) + 86400) % 86400) * 1000; return t <= ahoraR() ? t + DIA : t; };
const conOp = () => { if (K.op && K.en) tecla('='); return valor(); }, datosA = () => [$('aN').value.trim(), +$('aV').value];
$('kA1').onclick = () => { const v = conOp(); if (K.en || K.ac != null) nueva(alDia(v), ...datosA()); else aviso('Primero escribí un tiempo'); };
$('kA2').onclick = () => { const v = conOp(); if (v > 0) nueva(ahoraR() + v * 1000, ...datosA()); else aviso('Primero escribí un tiempo'); };
$('aMas').onclick = () => { const m = $('aT').value.split(':').map(Number); if (m.length < 2) return aviso('Falta la hora de la alarma'); nueva(alDia(m[0] * 3600 + m[1] * 60 + (m[2] || 0)), ...datosA()); $('aN').value = ''; };
$('aLis').onclick = e => { const b = e.target.closest('[data-x]'); if (b) { AL = AL.filter(a => a.id !== b.dataset.x); saveAL(); } };
$('jV').onchange = e => { const l = e.target.value.split(/[,;\s]+/).map(x => parseFloat(x)).filter(x => x > 0 && x < 600); cfg.avisos = [...new Set(l)].sort((a, b) => b - a); saveCfg(); e.target.value = cfg.avisos.join(', '); };
$('bCalc').onclick = () => { $('calc').hidden = false; $('jV').value = cfg.avisos.join(', '); kPinta(); alLista(); }; $('kCerrar').onclick = () => { $('calc').hidden = true; };
let son = null, tSon = 0;
function alarmas() { const t = ahoraR(); for (const a of AL) { if (a.ok) continue; if (t >= a.t) { a.ok = true; a.av = true; saveAL(); if (t - a.t < 6e5) suena(a, false); else aviso('Pasó la alarma de las ' + hms(a.t) + ': ' + a.n, 8000); } else if (!a.av && t >= a.t - a.pre * 6e4) { a.av = true; saveAL(); suena(a, true); } }
  if (son) { V('sH', son.pre && t < son.a.t ? dur(son.a.t - t + 999) : hms(son.a.t).replace(/:00$/, '')); if (performance.now() - tSon > 1100) { tSon = performance.now(); bip(son.pre ? 900 : 1300, .13, son.pre ? 2 : 4); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } if (son.pre && performance.now() - son.p > 15000) { son = null; $('suena').hidden = true; } } }
function suena(a, pre) { son = { a, pre, p: performance.now() }; tSon = 0; $('sH').classList.toggle('lar', !pre && !/:00$/.test(hms(a.t))); V('sT', a.n); V('sP', pre ? 'Faltan' : 'Es la hora'); $('sMas').hidden = pre; $('suena').hidden = false; $('sOk').focus(); }
$('sOk').onclick = () => { son = null; $('suena').hidden = true; }; $('sMas').onclick = () => { const a = son.a; son = null; $('suena').hidden = true; nueva(ahoraR() + 6e4, a.n, 0); };
alLista();

/* ---------- GPS y pantalla encendida ---------- */
let wId = null; function gps() { if (!navigator.geolocation || wId != null || !itin().length) return; wId = navigator.geolocation.watchPosition(g => { if (sim) return; const c = g.coords, t = Math.abs(g.timestamp - Date.now()) < 5000 ? g.timestamp : Date.now(); onFix({ p: [c.longitude, c.latitude], t: t + cfg.off, v: c.speed, acc: c.accuracy, h: c.heading }); }, e => { if (e.code === 1) { navigator.geolocation.clearWatch(wId); wId = null; aviso('Falta permiso de ubicación: tocá "Sin GPS" arriba para pedirlo otra vez', 6000); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }); }
$('gps').onclick = gps; let wl = null; const despierta = async () => { try { if (document.visibilityState === 'visible' && navigator.wakeLock && (!wl || wl.released)) wl = await navigator.wakeLock.request('screen'); } catch (e) {} }; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') despierta(); else save(true); }); document.addEventListener('pointerdown', despierta); addEventListener('pagehide', () => save(true));

/* ---------- Botones ---------- */
function cambio() { $('vEnl').scrollTop = 0; pKey = gKey = figKey = ''; dibuja(); sigue = true; pinta(); }
function setModo(m) { pAct = 0; if (rec) return aviso('Primero terminá la grabación del camino'); if (editando) editar(false); cfg.modo = m; saveCfg(); document.body.dataset.modo = m; setFollow(true); zSet = false; P = null; if (m === 'stage') elegirTramo(); grilla(); vista(); cambio(); }
const kCorte = po => (po ? 'c' : 'l') + (recce() ? 'R' : 'E');
function vista() { const po = innerHeight > innerWidth; $('cuerpo').style.setProperty('--a', cfg[kCorte(po)] + '%'); if (map) map.resize(); gKey = ''; if (recce() && pdf) verPag(race.pag, sigue ? curRow : null); }
function tema() { document.documentElement.dataset.tema = cfg.tema; document.querySelector('meta[name=theme-color]').content = cfg.tema === 'sol' ? '#ffffff' : '#000000'; gKey = ''; dibuja(); }
/* Carnet: lo otorgado contra lo empleado, con penalizaciones */
function carnetDatos() { const L = itin(), sc = sched(); let ac = 0, tot = 0; const o = L.map((s, i) => { const r = s.rec, e = sc[i]; if (s.gap) ac = 0; const x = { s, i, e, r }; if (s.kind === 'enlace') { x.ch = r.ch; if (r.ch != null && e.due != null) { x.q = N.penal(r.ch, e.due, s.libre); tot += x.q.seg; if (x.q.min > 0) ac += x.q.min; x.ac = ac; } const a = e.after ? L[i - 1].rec.fin : r.dep != null ? r.dep : e.start; if (r.arr != null && a != null) { x.emp = r.arr - a; x.v = D(s) / (x.emp / 1000); } } else if (r.fin != null && e.start != null) { x.emp = r.fin - e.start; x.v = D(s) / (x.emp / 1000); } return x; }); return { o, tot }; }
function carnet() { const { o, tot } = carnetDatos(); $('nTot').innerHTML = `<div class="nt ${tot ? 'm' : ''}"><span>Penalización en controles</span><b class="num">${tot ? dur(tot * 1000) : 'Sin penalización'}</b></div>`;
  $('nLis').innerHTML = o.map(x => { const s = x.s, t = s.kind === 'tramo', c = (a, b, k) => `<div${k ? ' class="' + k + '"' : ''}><span>${a}</span><b class="num">${b}</b></div>`, h = v => v != null ? hmF(v) : '–';
    return `<div class="nc ${t ? 't' : ''} ${x.i === race.act ? 'ac' : ''}"><div class="nh"><b>${esc(s.name)}</b><span>${(D(s) / 1000).toFixed(2)} km</span>${t ? '' : `<button data-ch="${x.i}">${x.ch != null ? 'Corregir' : 'Anotar hora'}</button>`}</div><div class="ng">` + (t ? c('Largada', h(x.e.start)) + c('Tiempo', x.emp ? durT(x.emp) : '–') + c('Prom.', x.v ? kmh(x.v) : '–') : c('Ideal', h(x.e.due)) + c('Real', h(x.ch)) + c('Penaliza', x.q ? x.q.seg ? dur(x.q.seg * 1000) : '0' : '–', x.q && x.q.seg ? 'm' : '') + c('Otorgado', s.allowed ? durMin(s.allowed) : '–') + c('Empleado', x.emp ? dur(x.emp) : '–') + c('Prom.', x.v ? kmh(x.v) : '–')) + `</div>${x.ac ? `<p class="${x.ac > 30 ? 'm' : ''}">Atraso acumulado en la sección: ${x.ac} de 30 min</p>` : ''}</div>`; }).join(''); }
$('nLis').onclick = e => { const b = e.target.closest('[data-ch]'); if (!b) return; const i = +b.dataset.ch, s = itin()[i], du = sched()[i].due, v = prompt('Hora que escribió el oficial en ' + s.name + ' (hh:mm). Vacío para borrar', s.rec.ch != null ? hmF(s.rec.ch) : du ? hmF(du) : ''); if (v == null) return; if (!v.trim()) delete s.rec.ch; else { const m = /^(\d{1,2})[:.](\d\d)$/.exec(v.trim()); if (!m || m[1] > 23 || m[2] > 59) return aviso('Escribí la hora así: 09:53'); const ref = du || now(), d = new Date(ref); d.setHours(m[1], m[2], 0, 0); let t = d.getTime(); if (t < ref - 432e5) t += 864e5; if (t > ref + 432e5) t -= 864e5; s.rec.ch = t; if (du != null) s.rec.due = du; } save(); carnet(); cambio(); };
$('mCarnet').onclick = () => { menu(false); carnet(); $('carnet').hidden = false; const a = document.querySelector('.nc.ac'); if (a) a.scrollIntoView({ block: 'center' }); }; $('nCerrar').onclick = () => { $('carnet').hidden = true; };
$('nComp').onclick = () => { const { o, tot } = carnetDatos(), T = ['Sector\tKm\tIdeal\tReal\tOtorgado\tEmpleado\tPromedio\tPenaliza (s)'].concat(o.map(x => [x.s.name, (D(x.s) / 1000).toFixed(2), x.e.due ? hmF(x.e.due) : x.e.start ? hmF(x.e.start) : '', x.ch ? hmF(x.ch) : '', x.s.allowed ? durMin(x.s.allowed) : '', x.emp ? (x.s.kind === 'tramo' ? durT(x.emp) : dur(x.emp)) : '', x.v ? kmh(x.v) : '', x.q ? x.q.seg : ''].join('\t')), ['Total penalización\t\t\t\t\t\t\t' + tot]).join('\n'); navigator.clipboard.writeText(T).then(() => aviso('Copiado: pegalo en WhatsApp o en una planilla'), () => aviso('No se pudo copiar')); };
/* Km, tiempo y promedio: con dos sale el tercero */
{ const I = ['tK', 'tT', 'tV'], uso = ['tT', 'tK'], nu = i => parseFloat($(i).value.replace(',', '.')), tS = () => { const a = $('tT').value.trim().split(':').map(Number); return a.some(isNaN) || !$('tT').value.trim() ? NaN : a.length === 1 ? a[0] * 60 : a.length === 2 ? a[0] * 3600 + a[1] * 60 : a[0] * 3600 + a[1] * 60 + a[2]; };
  const calc = () => { const f = I.find(i => !uso.slice(0, 2).includes(i)), k = nu('tK'), s = tS(), v = nu('tV'); I.forEach(i => $(i).classList.toggle('sale', false)); const r = f === 'tV' ? k / (s / 3600) : f === 'tT' ? k / v * 3600 : v * s / 3600; if (isFinite(r) && r > 0) { $(f).value = f === 'tT' ? Math.floor(r / 3600) + ':' + p2(Math.floor(r % 3600 / 60)) + ':' + p2(Math.floor(r % 60)) : r.toFixed(2).replace('.', ','); $(f).classList.add('sale'); } };
  I.forEach(i => $(i).oninput = () => { const j = uso.indexOf(i); if (j >= 0) uso.splice(j, 1); uso.unshift(i); calc(); }); $('tBor').onclick = () => I.forEach(i => { $(i).value = ''; $(i).classList.remove('sale'); });
  $('tSec').onclick = () => { const S = act(); if (!S) return; $('tK').value = ((S.kind === 'enlace' ? S.base || 0 : 0) + D(S) / 1000).toFixed(2).replace('.', ','); if (S.allowed) { const m = S.allowed / 6e4; $('tT').value = Math.floor(m / 60) + ':' + p2(m % 60); uso.splice(0, 3, 'tT', 'tK'); calc(); } }; }
$('mRecce').onclick = () => setModo('recce'); $('mEnlace').onclick = () => setModo('enlace'); $('mStage').onclick = () => setModo('stage'); $('bTema').onclick = () => { cfg.tema = cfg.tema === 'sol' ? 'noche' : 'sol'; saveCfg(); tema(); }; $('bMenu').onclick = () => menu(true); $('bCerrar').onclick = () => menu(false);
$('sAnt').onclick = () => stg() ? irS(-1) : cfg.modo === 'enlace' ? irH(-1) : ir(race.act - 1); $('sSig').onclick = () => stg() ? irS(1) : cfg.modo === 'enlace' ? irH(1) : ir(race.act + 1); $('sNom').onclick = () => { if (cfg.modo === 'enlace') return hojaH(); abierto = act().id; menu(true); const e = document.querySelector('.ed'); e && e.scrollIntoView({ block: 'center' }); }; 
/* Enlace al estilo tripmeter: Trip 1 (tocar = 0), Trip 2 (mantener = 0), − / + 10 m (mantener = 100 m), pausa */
const ajusta = m => { race.par = Math.max(0, race.par + m); race.t2 = Math.max(0, (race.t2 || 0) + m); const S = act(); if (S && P && !P.trk) { P.m = Math.max(0, P.m + m); guardaM(S); } bip(m > 0 ? 1100 : 700, .04); save(); pinta(); };
tocar($('bMen'), () => ajusta(-10), () => ajusta(-100)); tocar($('bMas'), () => ajusta(10), () => ajusta(100));
$('bPau').onclick = () => { race.parOff = !race.parOff; bip(race.parOff ? 800 : 1200, .07); aviso(race.parOff ? 'Trips en pausa' : 'Trips andando'); save(); pinta(); };
const pideHora = (txt, def, ok) => { const v = prompt(txt, def != null ? hmF(def) : ''); if (v == null) return; const m = /^(\d{1,2})[:.](\d\d)$/.exec(v.trim()); if (!m || m[1] > 23 || m[2] > 59) return aviso('Escribí la hora así: 09:53'); const d = new Date(now()); d.setHours(m[1], m[2], 0, 0); let t = d.getTime(); if (t < now() - 432e5) t += 864e5; if (t > now() + 432e5) t -= 864e5; ok(t); save(); cambio(); };
$('dM1').onclick = () => sumarMin(1); $('dM5').onclick = () => sumarMin(5); $('dMm').onclick = () => sumarMin(-1);
const ponerKm = () => { const S = act(), v = prompt('Km del libro de ruta en el lugar donde estás ahora', ((S.base || 0) + P.m / 1000).toFixed(2)); if (v == null) return; const k = parseFloat(v.replace(',', '.')); if (!(k >= 0)) return; corrige(k); }; const corrige = k => { const S = act(), nm = (k - (S.base || 0)) * 1000, q = nm / P.m; P.m = Math.max(0, nm); if (P.trk) P.trk.s = P.m / D(S) * P.trk.p.len; P.seen = true; figKey = ''; guardaM(S); pinta(); }; 
/* Tocar o mantener apretado */
function tocar(el, tap, hold) {
  let h = 0, done = false, ok = false; el.classList.add('man'); el.oncontextmenu = e => e.preventDefault();
  const fin = () => { clearTimeout(h); el.classList.remove('apr'); };
  el.onpointerdown = e => { if (e.button) return; done = false; ok = true; el.setPointerCapture(e.pointerId); el.classList.add('apr'); h = setTimeout(() => { done = true; ok = false; fin(); if (navigator.vibrate) navigator.vibrate(60); hold(); }, 900); };
  el.onpointerup = () => { fin(); if (ok && !done && tap) tap(); ok = false; }; el.onpointercancel = () => { fin(); ok = false; };
  el.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); tap && tap(); } else if (e.key === 'Delete') hold(); };
}
const enFigura = () => { const S = act(), km = (S.base || 0) + P.m / 1000, r = (S.rows || []).slice().sort((a, b) => Math.abs(a.km - km) - Math.abs(b.km - km))[0]; if (!r || Math.abs(r.km - km) > .4) return aviso('No hay una figura cerca. Mantené apretado para escribir el km'); const q = r.km - km; corrige(r.km); bip(1200, .07); aviso('Figura ' + r.fig + ' · km ' + r.km.toFixed(2) + ' (' + (q >= 0 ? '+' : '−') + Math.round(Math.abs(q) * 1000) + ' m)'); };
tocar($('bTotal'), enFigura, ponerKm);
tocar($('bLap'), () => { const S = act(), R = recce() ? (S.rr = S.rr || {}) : S.rec, t = now(); R.lap = R.lap || []; const a = R.lap[R.lap.length - 1]; R.lap.push({ t, m: P.m }); bip(1200, .07); if (a) { const s = (t - a.t) / 1000, m = P.m - a.m; aviso('P' + R.lap.length + '  ' + dur(s * 1000) + ' · ' + (m / 1000).toFixed(2) + ' km · ' + (s > 3 ? kmh(m / s) : '–') + ' km/h', 4500); } else aviso('Parcial 1 marcado'); save(); pinta(); }, () => { const S = act(), R = recce() ? (S.rr = S.rr || {}) : S.rec; R.lap = []; bip(400, .2); aviso('Parciales en cero'); save(); pinta(); }); 
tocar($('bMarca'), marcar, () => { const S = act(), L = itin(), p = L[race.act - 1]; S.rec = {}; setPos(S, P.trk ? P.m : 0); save(); cambio(); bip(400, .2); aviso('Borrados los tiempos de ' + S.name); });
tocar($('bCrono'), () => { const c = race.cr, t = Date.now(); if (c.on) { c.ac += t - c.t0; c.on = false; } else { c.t0 = t; c.on = true; } bip(c.on ? 1200 : 800, .07); save(true); crono(); }, () => { race.cr = { on: false, t0: 0, ac: 0 }; bip(400, .2); save(true); crono(); });
tocar($('bParcial'), () => { race.parOff = !race.parOff; bip(race.parOff ? 800 : 1200, .07); save(); pinta(); }, () => { race.par = 0; race.parOff = false; bip(400, .2); save(); pinta(); });
$('pAnt').onclick = () => mano(race.pag - 1); $('pSig').onclick = () => mano(race.pag + 1); $('pNum').onclick = () => { if (!pdf) return; const v = parseInt(prompt('Ir a la página del PDF', race.pag)); if (v) mano(v); }; $('pMas').onclick = () => { zoom = Math.min(3, zoom + .25); verPag(race.pag, sigue ? curRow : null); }; $('pMenos').onclick = () => { zoom = Math.max(1, zoom - .25); verPag(race.pag, sigue ? curRow : null); }; $('pInv').onclick = () => { $('pdfCaja').classList.toggle('inv'); verPag(race.pag, sigue ? curRow : null); }; $('pSigue').onclick = () => { sigue = true; figKey = ''; pinta(); };
$('rAnt').onclick = () => ir(race.rsec - 1); $('rSig').onclick = () => ir(race.rsec + 1);
$('bGrab').onclick = () => { const S = act(); if (!S) return; if (!rec) { if (S.kind !== 'enlace') return aviso('Elegí un enlace: el tramo ya viene en el KMZ'); rec = { id: S.id, c: last ? [last.p] : [] }; $('bGrab').classList.add('grab'); V('bGrab', 'Terminar'); return aviso('Grabando el camino de ' + S.name); }
  const R = rec, q = race.sectors.find(s => s.id === R.id); rec = null; $('bGrab').classList.remove('grab'); V('bGrab', 'Grabar camino'); if (R.c.length < 10) return aviso('Grabación muy corta, no se guardó'); const L = N.mkPath(R.c).len / 1000; if (q.km && Math.abs(L - q.km) / q.km > .05 && !confirm(`Grabaste ${L.toFixed(2)} km y el oficial es ${q.km.toFixed(2)} km. ¿Guardarlo igual?`)) return; race.sectors.forEach(s => { if (s === q || (s.kind === 'enlace' && q.rows && s.rows && s.rows.length && s.km === q.km && s.page === q.page)) { s.c = R.c; s.src = 'grabado'; } }); save(true); P = null; cambio(); aviso('Camino guardado para la carrera'); };
$('bCentro').onclick = () => { setFollow(true); zSet = false; if (last) mapFix(last); else { aviso('Esperando el GPS'); gps(); } }; $('bNorte').onclick = () => { cfg.norte = !cfg.norte; saveCfg(); $('bNorte').classList.toggle('on', cfg.norte); if (map) map.easeTo({ bearing: cfg.norte ? 0 : brg, duration: 200 }); }; $('bCapa').onclick = () => { cfg.sat = !cfg.sat; saveCfg(); V('bCapa', cfg.sat ? 'Caminos' : 'Satélite'); dibuja(); }; $('bTodo').onclick = () => verTodo();
$('bEj').onclick = $('bEj2').onclick = ejemplo; $('bOff').onclick = bajarMapa; $('bRut').onclick = () => rutear(true);
$('bBT').onclick = () => { if (confirm('¿Borrar todos los tiempos tomados? No se puede deshacer.')) { if (sim) simFin(); race.sectors.forEach(s => { s.rec = {}; delete s.rr; }); P = null; save(true); cambio(); lista(); } };
$('bBC').onclick = async () => { if (confirm('¿Borrar la carrera, el libro de ruta y los tiempos? No se puede deshacer.')) { clearTimeout(tSave); await kv.del('race'); await kv.del('pdf'); race = {}; save = () => {}; location.reload(); } };
document.querySelectorAll('[data-carga]').forEach(i => i.onchange = () => { const f = i.files[0]; if (f) cargar(i.dataset.carga, f, f.name).then(() => i.value = ''); });
{ const c = $('corte'); c.onpointerdown = e => c.setPointerCapture(e.pointerId); c.onpointermove = e => { if (!c.hasPointerCapture(e.pointerId)) return; const r = $('cuerpo').getBoundingClientRect(), po = innerHeight > innerWidth, v = Math.max(14, Math.min(78, po ? (e.clientY - r.top) / r.height * 100 : (e.clientX - r.left) / r.width * 100)); cfg[kCorte(po)] = v; $('cuerpo').style.setProperty('--a', v + '%'); map && map.resize(); }; c.onpointerup = () => { saveCfg(); vista(); }; }
let tR = 0; addEventListener('resize', () => { clearTimeout(tR); tR = setTimeout(vista, 150); });

/* ---------- Widgets: cada pantalla es una grilla que se arma a gusto ---------- */
const X_ = '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
const WD = {
  mapa: { n: 'Mapa', d: 'Con tu posición', m: 'es', ancho: 1, h: () => '<div class="wmap" data-el="mapa"></div>' },
  ultCH: { n: 'Último CH', d: 'Hora del último control', m: '', h: () => '<button class="wt" id="tLast"><span id="tLl">Último CH</span><b id="tL" class="num">--:--</b></button>' },
  otorgado: { n: 'Otorgado', d: 'Tiempo para el sector', m: '', h: () => '<button class="wt" id="tAll"><span id="tAl">Otorgado</span><b id="tA" class="num">--</b></button>' },
  proxCH: { n: 'Próximo CH', d: 'Hora de presentación', m: '', h: () => '<button class="wt" id="tNext"><span id="tNl">Próximo CH</span><b id="tN" class="num">--:--</b></button>' },
  hora: { n: 'Hora de carrera', d: 'Hora con segundos, grande', m: 'e', ancho: 1, h: () => '<div class="wt hora"><span>Hora de carrera</span><b id="wHora" class="num">--:--:--</b></div>' },
  meta: { n: 'Entrar a las', d: 'El horario que cargaste', m: 'e', ancho: 1, h: () => '<button class="wt meta" id="wMeta"><span id="mtN">Entrar a las</span><b id="mtT" class="num">--:--</b></button>' },
  ritmo: { n: 'Promedio', d: 'Adelantado o atrasado contra el promedio', m: 'e', ancho: 1, h: () => '<div id="rit" class="big" data-e="gris"><div class="dc"><b id="rTit">Promedio</b><b id="rRef">--</b></div><div id="rMid"><div id="rNum" class="num">--</div></div><div id="rEst"></div><div class="d2"><div><span>Recorrido</span><b id="rKm" class="num">--</b></div><div><span>Necesario</span><b id="rNec" class="num">--</b></div></div></div>' },
  pie: { n: 'Pie del mapa', d: 'Hora, llegada estimada y promedio', m: 'e', ancho: 1, fijo: 1, h: () => '<div class="pie" id="pie"><div><span>Hora</span><b id="pH" class="num">--</b></div><div><span>Llegás</span><b id="pE" class="num">--</b></div><div id="pDc" data-e="gris"><span id="pDl">Promedio</span><b id="pD" class="num">--</b></div></div>' },
  libro: { n: 'Libro de ruta', d: 'El PDF de la organización', m: 'e', ancho: 1, fijo: 1, h: () => '<div class="wlib" data-el="libro"></div>' },
  cuenta: { n: 'Cuenta regresiva', d: 'Hasta el horario cargado', m: 'e', ancho: 1, h: () => '<div id="hero" class="big" data-e="gris"><div id="hTit">Sin datos</div><div id="hMid"><div id="hNum" class="num">–</div><div id="hUni"></div></div><div id="hEta" class="num"></div></div>' },
  promedio: { n: 'Promedio', d: 'Adelanto, atraso y promedios', m: '', ancho: 1, h: () => '<div id="prom" class="big" data-e="gris"><div class="pc"><b id="pTit">Promedio</b><b id="pDt" class="num"></b></div><div id="hBar"><i id="hFill"></i><u></u><span id="hM" class="num"></span></div><div class="p3"><div><span>Ideal</span><b id="gOfi" class="num">–</b></div><div><span>Real</span><b id="gAvg" class="num">–</b></div><div id="dNec"><span>Necesario</span><b id="gNec" class="num">–</b></div></div></div>' },
  trip1: { n: 'Trip 1', d: 'Tocá = 0', m: 'e', h: () => '<button class="wt" id="bT1"><span>Trip 1 · tocá = 0</span><b id="t1" class="num">0.00</b></button>' },
  trip2: { n: 'Trip 2', d: 'Mantené = 0', m: 'e', h: () => '<button class="wt" id="bT2"><span>Trip 2 · mantené</span><b id="t2" class="num">0.00</b></button>' },
  vel: { n: 'Velocidad', d: 'km/h del GPS', m: 'es', h: () => '<div class="wt"><span>km/h</span><b id="gVel" class="num">0</b></div>' },
  faltan: { n: 'Faltan km', d: 'Hasta el próximo CH', m: '', h: () => '<div class="wt"><span>Faltan km</span><b id="gRem" class="num">–</b></div>' },
  recorr: { n: 'Recorridos', d: 'Km del sector', m: '', h: () => '<div class="wt"><span>Recorridos</span><b id="gRec" class="num">–</b></div>' },
  reloj: { n: 'Reloj', d: 'Hora oficial grande', m: 'es', h: () => '<div class="wt"><span>Hora</span><b id="wRel" class="num">--:--:--</b></div>' },
  parciales: { n: 'Parciales', d: 'Por km, figura o a mano', m: '', ancho: 1, fijo: 1, h: () => '<div id="parc"><div id="pModo"><button data-p="km">Por km</button><button data-p="fig">Por figura</button><button data-p="man">A mano</button></div><table><thead id="pH"></thead><tbody id="pT"></tbody></table></div>' },
  delta: { n: 'Delta', d: 'Verde o rojo contra la referencia', m: 's', ancho: 1, h: () => '<div id="dlt" class="big" data-e="gris"><div class="dc"><b id="dTit">Stage</b><b id="dRef">vs mejor</b></div><div id="dMid"><div id="dNum" class="num">--</div></div><div id="dEst"></div><div class="d2"><div><span id="dTl">Tiempo</span><b id="dT" class="num">--</b></div><div><span id="dKl">Km</span><b id="dK" class="num">--</b></div></div></div>' },
  tabla: { n: 'Parciales del tramo', d: 'Diferencia en cada punto', m: 's', ancho: 1, fijo: 1, h: () => '<div id="sTab"></div><div id="sPas"></div>' }
};
/* Cada modo tiene varias pantallas; cada pantalla es una grilla de widgets que se arma a gusto */
const DEFP = {
  enlace: [{ w: [['hora', 'L'], ['meta', 'L'], ['cuenta', 'L']] }, { w: [['mapa', 'L'], ['pie', 'L']] }, { w: [['libro', 'L']] }],
  stage: [{ w: [['delta', 'L']] }, { w: [['tabla', 'L'], ['mapa', 'L'], ['vel', 'M'], ['reloj', 'M']] }]
};
const vibra = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };
let editando = false, pAct = 0, toqueT = 0, altT = 0;
const pags = () => { let L = cfg.lay && cfg.lay[cfg.modo]; if (L && L.length && Array.isArray(L[0])) L = [{ w: L }]; return (L && L.length ? L : DEFP[cfg.modo] || []).map(p => ({ w: (p.w || []).filter(w => WD[w[0]]), sp: p.sp && WD[p.sp] ? p.sp : null })); };
const setPags = P => { cfg.lay = cfg.lay || {}; cfg.lay[cfg.modo] = P; saveCfg(); };
const vistaDe = m => (cfg.vis || {})[m || cfg.modo] || 'des';
const CORTO = { pie: 'Mapa', ritmo: 'Promedio', libro: 'Libro', hora: 'Horario', meta: 'Horario', cuenta: 'Cuenta', ultCH: 'Horarios', otorgado: 'Horarios', proxCH: 'Horarios', promedio: 'Promedio', trip1: 'Trip', trip2: 'Trip', mapa: 'Mapa', delta: 'Delta', tabla: 'Parciales', parciales: 'Parciales', vel: 'Velocidad', faltan: 'Faltan', recorr: 'Km', reloj: 'Reloj' };
const nomPag = p => p.w.length ? CORTO[p.w[0][0]] || WD[p.w[0][0]].n : 'Vacía';
function grilla() {
  const g = $('grid'), pm = document.getElementById('pMapa'); if (pm) $('cuerpo').insertBefore(pm, $('corte')); $('pDer').insertBefore($('vPdf'), $('vEnl'));
  const P = recce() ? [] : pags();
  g.innerHTML = P.map((p, pi) => `<div class="pag ${p.sp ? 'split' : ''}" data-p="${pi}"><div class="pgi">${p.w.map(([t, k], i) => { const w = WD[t]; return `<div class="w" data-p="${pi}" data-i="${i}" data-t="${t}" data-k="${w.ancho ? 'L' : k}" data-s="${k}">${w.h()}<button class="wx wq" data-x="q" aria-label="Sacar ${w.n}">${X_}</button>${w.fijo ? '' : `<button class="wx wz" data-x="z" aria-label="Cambiar el tamaño de ${w.n}">${k}</button>`}<button class="wx wd" data-x="d" aria-label="Mover ${w.n}"><svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg></button></div>`; }).join('')}${editando ? `<button class="wMas" data-p="${pi}"><svg viewBox="0 0 20 20"><path d="M10 3v14M3 10h14"/></svg>Agregar dato</button>` : p.w.length ? '' : '<p class="pv">Pantalla vacía. Tocá el lápiz para armarla.</p>'}</div>${p.sp ? `<div class="spl" data-t="${p.sp}">${WD[p.sp].h()}</div>` : ''}</div>`).join('');
  g.classList.toggle('edit', editando); $('eBar').hidden = !editando; $('secNav').hidden = editando;
  document.body.dataset.v = recce() ? (vistaDe() === 'div' ? 'div' : 'pag') : editando ? 'pag' : vistaDe() === 'div' ? 'div' : 'pag';
  
  pAct = Math.min(pAct, Math.max(0, P.length - 1)); requestAnimationFrame(() => { g.scrollLeft = pAct * g.clientWidth; });
  tabs(); setTimeout(() => { if (map) map.resize(); }, 80); bindW(); pKey = ''; gKey = '';
  if (race.sectors) pinta();
}
// Pestañas de abajo: en Recce eligen Libro o Mapa; en Enlace y Stage, la pantalla
function tabs() {
  const T = $('pTabs'), R = recce(), P = R ? ['Libro', 'Mapa', 'Parciales'] : pags().map(nomPag), sel = R ? (cfg.rPag === 'marcas' ? 2 : cfg.rPag === 'mapa' ? 1 : 0) : pAct;
  T.hidden = editando || (!R && document.body.dataset.v === 'div');
  T.innerHTML = (P.length > 1 ? P.map((n, i) => `<button data-g="${i}" class="${i === sel ? 'on' : ''}"><i></i>${esc(n)}</button>`).join('') : '<span class="tsp"></span>') + `<button id="bDiv" class="dv ${dividida() ? 'on' : ''}" aria-label="Dividir esta pantalla"><svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 12h16"/></svg></button>` + (!R && vistaDe() === 'alt' ? '<span id="altI" aria-hidden="true"></span>' : '');
  if (R) { const vis = { libro: 0, mapa: 0, marcas: 0 }; vis[cfg.rPag || 'libro'] = 1; const sp = cfg.rSp[cfg.rPag || 'libro']; if (sp) vis[sp] = 1; const two = (vis.libro + vis.mapa + vis.marcas) > 1;
    document.body.dataset.rv = 'custom'; $('pMapa').style.display = vis.mapa ? '' : 'none'; $('pMapa').style.flex = vis.mapa && !two ? '1 1 auto' : ''; $('pDer').style.display = vis.libro ? '' : 'none'; $('pMar').style.display = vis.marcas ? 'flex' : 'none'; $('corte').style.display = vis.mapa && two ? '' : 'none';
    pintaMarcas(); setTimeout(() => { if (map) map.resize(); if (pdf && vis.libro) verPag(race.pag, sigue ? curRow : null); }, 60); }
  else { document.body.dataset.rv = ''; $('pMapa').style.display = ''; $('pMapa').style.flex = ''; $('pDer').style.display = ''; $('pMar').style.display = 'none'; $('corte').style.display = ''; colocar(); }
  if (editando) V('eTit', 'Pantalla ' + (pAct + 1) + ' de ' + P.length);
}
// El mapa y el libro son uno solo: se mudan a la pantalla que estás mirando
function colocar() { const vis = document.querySelector(`#grid .pag[data-p="${pAct}"]`); let lib = false;
  for (const [el, id] of [['mapa', 'pMapa'], ['libro', 'vPdf']]) { const sl = [...document.querySelectorAll(`#grid [data-el="${el}"]`)]; if (!sl.length) continue; const d = sl.find(x => vis && vis.contains(x)) || sl[0], n = $(id); if (n.parentNode !== d) { d.appendChild(n); if (el === 'libro') lib = true; } }
  setTimeout(() => { if (map) map.resize(); if (lib || (vis && vis.querySelector('[data-el=libro] #vPdf'))) verPag(race.pag); }, 120); }
const dividida = () => recce() ? !!cfg.rSp[cfg.rPag || 'libro'] : !!(pags()[pAct] || {}).sp;
function hojaD() { let op;
  if (recce()) { const cur = cfg.rPag || 'libro', nom = { libro: 'Libro de ruta', mapa: 'Mapa', marcas: 'Marcar largada, llegada y parciales' }; op = Object.keys(nom).filter(k => k !== cur).map(k => [k, nom[k]]); }
  else { const P = pags(), ya = new Set(P.flatMap((p, i) => p.w.map(w => w[0]).concat(i !== pAct && p.sp ? [p.sp] : []))); op = Object.entries(WD).filter(([t, w]) => w.m.includes(stg() ? 's' : 'e') && (t === 'mapa' || t === 'libro' || !ya.has(t))).map(([t, w]) => [t, w.n]); }
  $('dLis').innerHTML = op.map(([t, n]) => `<button data-d="${t}"><b>${esc(n)}</b><span>${recce() ? "Comparte la pantalla" : "Abajo, en la mitad de la pantalla"}</span></button>`).join('') + (dividida() ? '<button data-d=""><b>Sin dividir</b><span>Vuelve a ocupar toda la pantalla</span></button>' : ''); $('dHoja').hidden = false; }
$('dLis').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; const v = b.dataset.d || null; $('dHoja').hidden = true;
  if (recce()) { cfg.rSp[cfg.rPag || 'libro'] = v; saveCfg(); tabs(); return; }
  const P = pags(); P[pAct].sp = v; setPags(P); grilla(); };
$('dCer').onclick = () => { $('dHoja').hidden = true; };
$('pTabs').addEventListener('click', e => { if (e.target.closest('#bDiv')) hojaD(); });
function irPag(i, suave) {
  toqueT = performance.now();
  if (recce()) { const L = ['libro', 'mapa', 'marcas']; cfg.rPag = L[(i + L.length) % L.length]; saveCfg(); tabs(); return; }
  const P = pags(); if (!P.length) return; pAct = (i + P.length) % P.length; if (P[pAct].w.some(w => w[0] === 'libro')) setTimeout(() => verPag(race.pag), 350); const g = $('grid'); g.scrollTo({ left: pAct * g.clientWidth, behavior: suave === false ? 'auto' : 'smooth' }); tabs();
}
$('pTabs').onclick = e => { const b = e.target.closest('[data-g]'); if (b) irPag(+b.dataset.g); };
{ let tS = 0; $('grid').addEventListener('scroll', () => { clearTimeout(tS); tS = setTimeout(() => { const g = $('grid'), i = Math.round(g.scrollLeft / (g.clientWidth || 1)); if (document.body.dataset.v !== 'div' && i !== pAct) { pAct = i; tabs(); } }, 90); }, { passive: true }); }
['pointerdown', 'wheel'].forEach(ev => $('cuerpo').addEventListener(ev, () => { toqueT = performance.now(); }, { passive: true }));
// En Recce: deslizar sobre la franja de km cambia entre libro y mapa
{ let x0 = null; const b = $('recBand'); b.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true }); b.addEventListener('touchend', e => { if (x0 == null) return; const d = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 60) irPag(cfg.rPag === 'mapa' ? 0 : 1); }, { passive: true }); }
// Alternar solo: lo urgente queda fijo y si tocaste la pantalla espera
function pagCon(t) { return pags().findIndex(p => p.w.some(w => w[0] === t)); }
function urgente() {
  if (recce()) { const S = act(); if (!S || !P) return -1; const km = (S.base || 0) + P.m / 1000, r = (S.rows || []).find(q => q.km > km + .004); return r && (r.km - km) * 1000 < 150 ? 0 : -1; }
  if (stg()) { if (ST && (ST.est === 'listo' || (ST.pin && performance.now() < ST.pin))) return pagCon('delta'); return -1; }
  const h = horA(); if (!h) return -1; const r = h.t - now(); return r < 6e4 && r > -6e4 ? pagCon('cuenta') : -1;
}
function alternar() {
  if (editando || vistaDe() !== 'alt' || document.querySelector('.hoja:not([hidden]),#menu:not([hidden]),#calc:not([hidden]),#carnet:not([hidden])')) return;
  if (recce() && cfg.rPag === 'marcas') return; const n = recce() ? 2 : pags().length; if (n < 2) return; const u = urgente(), t = performance.now(), cur = recce() ? (cfg.rPag === 'mapa' ? 1 : 0) : pAct;
  if (u >= 0) { if (cur !== u) irPag(u); altT = t; return; }
  if (t - toqueT < 8000) { altT = t; return; }
  const e = document.getElementById('altI'); if (e) e.style.width = Math.min(100, (t - altT) / (cfg.alt * 10)) + '%';
  if (t - altT >= cfg.alt * 1000) { altT = t; irPag(recce() ? 1 - cur : cur + 1); toqueT = 0; }
}
$('grid').addEventListener('click', e => {
  if (!editando) { const m = e.target.closest('.wMas'); return; } const m = e.target.closest('.wMas'); if (m) return hojaW(+m.dataset.p);
  const x = e.target.closest('[data-x]'); if (!x || x.dataset.x === 'd') return; const w = x.closest('.w'), pi = +w.dataset.p, i = +w.dataset.i, P = pags();
  if (x.dataset.x === 'q') P[pi].w.splice(i, 1); else { const o = ['S', 'M', 'L'], it = P[pi].w[i]; P[pi].w[i] = [it[0], o[(o.indexOf(it[1]) + 1) % 3]]; }
  setPags(P); grilla();
});
$('grid').addEventListener('pointerdown', e => {
  const h = e.target.closest('.wd'); if (!editando || !h) return; e.preventDefault(); const el = h.closest('.w'), pg = el.parentNode; h.setPointerCapture(e.pointerId); el.classList.add('arr'); vibra();
  const mv = ev => { const o = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.classList && n.classList.contains('w') && n !== el && n.parentNode === pg); if (!o) return; const r = o.getBoundingClientRect(), antes = ev.clientY < r.top + r.height / 2 || (ev.clientY < r.bottom && ev.clientX < r.left + r.width / 2); if (antes ? o.previousElementSibling !== el : o.nextElementSibling !== el) { pg.insertBefore(el, antes ? o : o.nextSibling); vibra(); } };
  const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); const P = pags(), pi = +el.dataset.p, L = P[pi].w; P[pi].w = [...pg.querySelectorAll('.w')].map(n => L[+n.dataset.i]); setPags(P); grilla(); };
  h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
});
let hojaP_ = 0;
function hojaW(pi) { hojaP_ = pi; const ya = new Set(pags().flatMap(p => p.w.map(w => w[0]))), op = Object.entries(WD).filter(([t, w]) => w.m.includes(stg() ? 's' : 'e') && (t === 'mapa' || t === 'libro' || !ya.has(t))); $('wLis').innerHTML = op.map(([t, w]) => `<button data-w="${t}"><b>${w.n}</b><span>${w.d}</span></button>`).join('') || '<p>Todos los datos ya están en alguna pantalla. Sacá uno de otra pantalla para traerlo acá.</p>'; $('wHoja').hidden = false; }
$('wLis').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const t = b.dataset.w, P = pags(); P[hojaP_].w.push([t, WD[t].ancho ? 'L' : 'S']); setPags(P); $('wHoja').hidden = true; grilla(); };
$('wCer').onclick = () => { $('wHoja').hidden = true; };
function editar(v) { editando = v; $('wHoja').hidden = true; grilla(); if (v) aviso('X saca · la letra cambia el tamaño · ≡ arrastra · deslizá para ver las otras pantallas', 5000); }
$('bEdit').onclick = () => editar(true); $('eListo').onclick = () => editar(false);
$('eRes').onclick = () => { if (confirm('¿Volver las pantallas de este modo al diseño original?')) { setPags(null); pAct = 0; grilla(); } };
$('ePMas').onclick = () => { const P = pags(); if (P.length >= 5) return aviso('Hasta 5 pantallas por modo'); P.splice(pAct + 1, 0, { w: [] }); setPags(P); pAct++; grilla(); };
$('ePMen').onclick = () => { const P = pags(); if (P.length < 2) return aviso('Tiene que quedar al menos una pantalla'); if (P[pAct].w.length && !confirm('¿Quitar esta pantalla y sus datos?')) return; P.splice(pAct, 1); setPags(P); pAct = Math.max(0, pAct - 1); grilla(); };
$('mPers').onclick = () => { menu(false); if (recce()) setModo('enlace'); editar(true); };
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('button')) vibra(); }, true);

/* ---------- Modo Enlace: horarios que carga el navegante ---------- */
const hor = () => (race.hor = race.hor || []), horA = () => hor().find(h => h.id === race.hAct) || null;
function irH(d) { const L = hor(); if (!L.length) return hojaH(); const i = Math.max(0, Math.min(L.length - 1, L.indexOf(horA()) + d)); race.hAct = L[i].id; bip(1000, .05); save(); pinta(); }
function pintaEnlace(t, v) {
  const L = hor(), h = horA(), i = L.indexOf(h), nom = $('sNom');
  if (nom.children[0]) { V2(nom.children[0], h ? h.n : 'Sin horarios'); V2(nom.children[1], h ? (i + 1) + '/' + L.length : 'tocá'); }
  V('wHora', hms(t)); V('pH', hms(t)); V('t1', (race.par / 1000).toFixed(2)); V('t2', ((race.t2 || 0) / 1000).toFixed(2)); V('gVel', kmh(v)); $('trips').classList.toggle('det', !!race.parOff);
  V('mtN', h ? 'Entrar a ' + h.n + ' a las' : 'Tocá para cargar un horario'); V('mtT', h ? hmF(h.t) : '--:--');
  ritmo(h, t);
  if (!h) return hero('gris', 'Cargá un horario', '--:--', '', 'Tocá Horarios abajo');
  const r = h.t - t;
  if (r > 6e4) hero('gris', 'Faltan', dur(r + 999));
  else if (r > 0) hero('av', 'Último minuto', String(Math.ceil(r / 1000)), 's');
  else if (r > -6e4) hero('ok', '¡Tu minuto!', String(Math.ceil((6e4 + r) / 1000)), 's');
  else hero('mal', 'Pasó tu minuto', '+' + dur(-r));
}
function rit(e, tit, num, est, km, nec, ref, eta) { const pc = $('pDc'); if (pc.dataset.e !== e) pc.dataset.e = e; V('pD', num); V('pDl', e === 'ok' ? 'En promedio' : e === 'av' ? 'Adelantado' : e === 'mal' ? 'Atrasado' : 'Promedio'); V('pE', eta != null ? hmF(eta) : '--:--'); const h = $('rit'); if (h.dataset.e !== e) h.dataset.e = e; V('rTit', tit); V('rNum', num); $('rNum').dataset.n = Math.min(7, Math.max(4, num.length)); V('rEst', est || ''); V('rKm', km || '--'); V('rNec', nec || '--'); V('rRef', ref || '--'); }
function ritmo(h, t) { // dónde deberías estar si fueras justo al promedio de la organización
  if (!h || !h.p || h.s == null) return rit('gris', 'Promedio', '--', h ? 'Cargá la salida y el promedio en este horario (Horarios → Editar)' : 'Cargá un horario con salida y promedio');
  const v = h.p / 3.6, D = h.o ? v * h.o / 1000 : null, e = t - h.s, ref = h.p.toFixed(2).replace(/\.?0+$/, '') + ' km/h';
  if (e < 0) { rit('gris', h.n + ' · salís en', dur(-e + 999), 'El promedio arranca a la hora de salida', '0.00', D ? (D / 1000).toFixed(2) + ' km' : '--', ref); return V('pDl', 'Salís en'); }
  if (h.o0 == null) { h.o0 = race.odo; save(); }
  const d = Math.max(0, (race.odo - h.o0) * cfg.cal), ds = (d - v * e / 1000) / v, a = Math.abs(ds), n = (ds < 0 ? '−' : '+') + (a < 59.5 ? Math.round(a) + ' s' : dur(Math.round(a) * 1000)), km = (d / 1000).toFixed(2) + (D ? ' / ' + (D / 1000).toFixed(1) : ''), tl = h.t - t, rem = D ? D - d : null, nec = rem != null && tl > 0 ? (rem <= 0 ? 'llegaste' : kmh(rem / (tl / 1000))) : '--';
  const quieto = t - movT > 60000, cerca = D && (d >= D * .95 || (d >= D * .85 && quieto));
  if (cerca) return rit('gris', h.n, 'En el CH', 'Esperá tu minuto en el horario', km, '--', ref, h.t);
  const eta = Math.round((h.t - ds * 1000) / 1000) * 1000; // llegada si seguís al promedio desde acá
  if (a <= 15) rit('ok', h.n, n, 'En promedio', km, nec, ref, eta); else if (ds > 0) rit('av', h.n, n, 'Adelantado · aflojá', km, nec, ref, eta); else rit('mal', h.n, n, 'Atrasado · apurá', km, nec, ref, eta);
}
const enHora = v => { const m = /^(\d{1,2})[:.](\d\d)$/.exec((v || '').trim()); if (!m || m[1] > 23 || m[2] > 59) return null; const d = new Date(now()); d.setHours(+m[1], +m[2], 0, 0); let x = d.getTime(); if (x < now() - 432e5) x += 864e5; if (x > now() + 432e5) x -= 864e5; return x; };
let hEd = null;
function hojaH() { const L = hor(), a = horA(); $('hLis').innerHTML = L.map(h => `<div class="hi ${h === a ? 'on' : ''}" data-h="${h.id}"><b class="num">${hmF(h.t)}</b><span>${esc(h.n)}<small>${h.s != null ? 'Sale ' + hmF(h.s) : ''}${h.p ? ' · ' + h.p + ' km/h' : ''}</small>${h === a ? '<em>en pantalla</em>' : ''}</span><button data-ed="${h.id}">Editar</button><button data-q="${h.id}" aria-label="Quitar ${esc(h.n)}">Quitar</button></div>`).join('') || '<p>Todavía no cargaste horarios.</p>'; if (!hEd) { $('hN').value = 'CH ' + (L.length + 1); } V('hAdd', hEd ? 'Guardar cambios' : 'Cargar horario'); calcH(); $('hHoja').hidden = false; }
function calcH() { const s = enHora($('hS').value), o = N.parseDur($('hO').value); if (s != null && o > 0) { const x = s + o; $('hT').value = hmF(x); V('hR', hmF(s) + ' + ' + durMin(o) + ' = ' + hmF(x)); } else V('hR', 'Con salida y otorgado, la hora de entrada se calcula sola'); }
$('hS').oninput = $('hO').oninput = calcH;
const limpiaH = () => { ['hT', 'hS', 'hO', 'hP'].forEach(i => $(i).value = ''); hEd = null; };
$('hAdd').onclick = () => { const x = enHora($('hT').value); if (x == null) return aviso('Poné la hora de entrada, por ejemplo 11:27'); const L = hor(), sa = enHora($('hS').value), o = N.parseDur($('hO').value), p = parseFloat(($('hP').value || '').replace(',', '.'));
  let h = hEd && L.find(q => q.id === hEd); if (!h) { h = { id: N.id() }; L.push(h); } const sv = h.s;
  Object.assign(h, { n: $('hN').value.trim() || 'CH ' + L.length, t: x, s: sa != null ? sa : null, o: o > 0 ? o : null, p: p > 0 ? p : null }); if (h.s !== sv) delete h.o0;
  L.sort((a, b) => a.t - b.t); if (!horA() || $('hYa').checked) race.hAct = h.id; const ed = !!hEd; limpiaH(); bip(1100, .07); save(true); hojaH(); pinta(); aviso((ed ? 'Guardado ' : '') + h.n + ' · ' + hmF(h.t)); };
$('hLis').onclick = e => { const q = e.target.closest('[data-q]'); if (q) { if (!confirm('¿Quitar este horario?')) return; race.hor = hor().filter(h => h.id !== q.dataset.q); if (race.hAct === q.dataset.q) race.hAct = (race.hor[0] || {}).id; save(true); hojaH(); return pinta(); }
  const ed = e.target.closest('[data-ed]'); if (ed) { const h = hor().find(x => x.id === ed.dataset.ed); hEd = h.id; $('hN').value = h.n; $('hS').value = h.s != null ? hmF(h.s) : ''; $('hO').value = h.o ? durMin(h.o).replace(' min', '') : ''; $('hP').value = h.p || ''; $('hT').value = hmF(h.t); hojaH(); $('hN').scrollIntoView({ block: 'center' }); return; }
  const it = e.target.closest('[data-h]'); if (it) { race.hAct = it.dataset.h; save(); hojaH(); pinta(); } };
$('hCer').onclick = () => { $('hHoja').hidden = true; limpiaH(); }; $('bHor').onclick = hojaH;

/* ---------- Recce: marcar largada, llegada y parciales de cada tramo ---------- */
function enTramoR() { const S = act(); if (!S || S.kind !== 'tramo' || !S.c) return null; if (!last) return null; const p = pathOf(S), q = N.projectRange(p, last.p, 0, p.len); return q && q.off < 60 ? q.s : null; }
function pintaMarcas() { const S = act(); if (!S) return; const ok = S.kind === 'tramo' && S.c; V('qNom', S.name); ['qL', 'qP', 'qF'].forEach(i => $(i).disabled = !ok);
  if (!ok) { V('qEst', S.kind === 'tramo' ? 'Este tramo no tiene trazado en el KMZ' : 'Elegí un tramo (PE) con las flechas de arriba'); V('qLs', ''); V('qPs', ''); V('qFs', ''); return; }
  const X = stD(S), [sI, sF] = lims(S, X), s = enTramoR(), np = X.pts.filter(p => p > sI && p < sF).length;
  V('qEst', s == null ? 'Esperando estar sobre el tramo (GPS)' : 'km ' + ((s - sI) / 1000).toFixed(2) + ' desde la largada' + (X.ini == null ? ' del KMZ' : ''));
  V('qLs', X.ini != null ? 'Marcada · mantené para borrar' : 'Sin marcar · se usa la del KMZ'); V('qFs', X.fin != null ? 'Marcada · mantené para borrar' : 'Sin marcar · se usa la del KMZ'); V('qPs', np ? np + (np === 1 ? ' parcial' : ' parciales') + ' · mantené para borrar el más cercano' : 'Ninguno todavía');
  $('qL').classList.toggle('hecho', X.ini != null); $('qF').classList.toggle('hecho', X.fin != null); }
const marcaR = k => { const s = enTramoR(); if (s == null) return aviso('Tenés que estar sobre el trazado del tramo, con GPS'); ponerMarca(k, s); vibra(); pintaMarcas(); };
tocar($('qL'), () => marcaR('ini'), () => { const S = act(); if (!S || S.kind !== 'tramo') return; stD(S).ini = null; save(); dibuja(); pintaMarcas(); aviso('Largada borrada: vuelve a la del KMZ'); });
tocar($('qF'), () => marcaR('fin'), () => { const S = act(); if (!S || S.kind !== 'tramo') return; stD(S).fin = null; save(); dibuja(); pintaMarcas(); aviso('Llegada borrada: vuelve a la del KMZ'); });
tocar($('qP'), () => marcaR('pt'), () => { const S = act(); if (!S || S.kind !== 'tramo') return; const X = stD(S); if (!X.pts.length) return; const s = enTramoR(), i = s == null ? X.pts.length - 1 : X.pts.reduce((b, p, j) => Math.abs(p - s) < Math.abs(X.pts[b] - s) ? j : b, 0); X.pts.splice(i, 1); save(); dibuja(); pintaMarcas(); aviso('Parcial borrado'); });

/* ---------- Modo Stage: tiempos del tramo contra la mejor pasada ---------- */
let ST = null;
const stKey = S => S.c ? [S.c[0], S.c[S.c.length - 1]].map(p => p.map(x => x.toFixed(4)).join(',')).join('|') : S.name;
const stD = S => { race.st = race.st || {}; const k = stKey(S); return race.st[k] || (race.st[k] = { ini: null, fin: null, pts: [], pas: [] }); };
const lims = (S, X) => [X.ini != null ? X.ini : 0, X.fin != null ? X.fin : pathOf(S).len];
const mejor = X => X.pas.reduce((a, q) => !a || q.tot < a.tot ? q : a, null);
const refP = X => cfg.sRef === 'primera' ? X.pas[0] || null : mejor(X), refN = () => cfg.sRef === 'primera' ? '1ª pasada' : 'mejor';
const refAt = (q, ds) => { const T = q.tr; if (!T.length || ds <= 0) return 0; if (ds >= T[T.length - 1][0]) return q.tot != null ? q.tot : T[T.length - 1][1]; let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m][0] <= ds) a = m; else b = m; } return T[a][1] + (ds - T[a][0]) / ((T[b][0] - T[a][0]) || 1) * (T[b][1] - T[a][1]); };
const sg = d => (d < 0 ? '−' : d > 0 ? '+' : '±') + Math.abs(d).toFixed(1);
function elegirTramo() { const L = itin(); let i = race.stg; if (!(L[i] && L[i].kind === 'tramo')) { i = L.findIndex((s, j) => j >= race.act && s.kind === 'tramo'); if (i < 0) i = L.findIndex(s => s.kind === 'tramo'); } race.stg = Math.max(0, i); ST = null; }
function irS(dir) { const L = itin(); let i = race.stg || 0; do { i += dir; } while (L[i] && L[i].kind !== 'tramo'); if (!L[i]) return; race.stg = i; ST = null; save(); cambio(); }
function nuevoST(S) { const X = stD(S), r = race.stRun; ST = { sid: S.id, X, trk: S.c ? new N.Tracker(pathOf(S)) : null, s: null, t: null, est: 'espera', t0: null, tr: [], ref: refP(X), q0: 0 }; if (r && r.k === stKey(S) && r.t0 && now() - r.t0 < 36e5) Object.assign(ST, { est: 'corre', t0: r.t0, tr: r.tr || [] }); return ST; }
function stageFix(f, dt, v) {
  const S = act(); if (!S || S.kind !== 'tramo') return; if (!ST || ST.sid !== S.id) nuevoST(S); if (!ST.trk) return;
  const r = ST.trk.fix(f.p, dt, v), [sI, sF] = lims(S, ST.X), ps = ST.s, pt = ST.t, s = r.s != null && r.off < 120 ? r.s : null, t = f.t; ST.off = r.off; ST.s = s; ST.t = t;
  const cruza = x => ps != null && s != null && ps < x && s >= x ? pt + (t - pt) * (x - ps) / (s - ps) : null;
  if (cfg.sRec) return; // en el reconocimiento solo se ubica el auto para marcar puntos
  if (ST.est === 'espera' || ST.est === 'fin') { const x = cruza(sI); if (x != null && v > 3) largar(S, x); // la largada es una línea: corre al cruzarla
  } else if (ST.est === 'corre' && s != null) {
    const ds = s - sI, l = ST.tr[ST.tr.length - 1]; if (ds > (l ? l[0] : -1) + 3 && ds < sF - sI) ST.tr.push([Math.round(ds), Math.round(t - ST.t0)]);
    ST.X.pts.filter(p => p > sI && p < sF).forEach((p, i) => { const x = cruza(p); if (x != null) { ST.pin = performance.now() + 10000; const d = ST.ref ? (x - ST.t0 - refAt(ST.ref, p - sI)) / 1000 : null; ST.al = { n: i + 1, d, el: x - ST.t0, km: (p - sI) / 1000, hasta: performance.now() + 10000 }; bip(1200, .1, 2); vibra(); } });
    const xf = cruza(sF); if (xf != null) llegar(S, xf); else if (now() - ((race.stRun && race.stRun.sv) || 0) > 4000) { race.stRun = { k: stKey(S), t0: ST.t0, tr: ST.tr, sv: now() }; save(); }
  }
}
function largar(S, t0) { ST.est = 'corre'; ST.t0 = t0; ST.tr = [[0, 0]]; ST.res = null; ST.al = null; ST.ref = refP(ST.X); race.stRun = { k: stKey(S), t0, tr: ST.tr, sv: now() }; bip(880, .25); aviso('Largó ' + S.name + ' · ' + hms(t0)); save(); }
function llegar(S, tf) { const [sI, sF] = lims(S, ST.X), tot = Math.round(tf - ST.t0), ref = ST.ref; ST.tr.push([Math.round(sF - sI), tot]); const q = { t0: ST.t0, tot, tr: ST.tr, f: Date.now() }; if (sim) q.sim = 1; ST.X.pas.push(q); ST.est = 'fin'; ST.res = { tot, d: ref ? (tot - ref.tot) / 1000 : null }; race.stRun = null; bip(1500, .15, 3); aviso(S.name + '  ' + durT(tot) + (ref ? '  ' + sg(ST.res.d) : ' · primera pasada'), 8000); save(true); }
function dl(e, tit, num, est, tt, kk, rf, lb) { const h = $('dlt'); if (h.dataset.e !== e) h.dataset.e = e; h.classList.toggle('al', !!(lb && lb.al)); V('dTl', lb && lb.t || 'Tiempo'); V('dKl', lb && lb.k || 'Km'); V('dTit', tit); V('dNum', num); $('dNum').dataset.n = Math.min(7, Math.max(4, num.length)); V('dEst', est || ''); V('dT', tt || '--'); V('dK', kk || '--'); V('dRef', rf || 'vs mejor'); }
function pintaStage(S, v) {
  const tr = itin().filter(s => s.kind === 'tramo'), nom = $('sNom'); if (nom.children[0]) { V2(nom.children[0], S.name); V2(nom.children[1], (tr.indexOf(S) + 1) + '/' + tr.length); } V('gVel', kmh(v));
  document.body.dataset.sr = cfg.sRec ? 'rec' : 'car'; V('bSR', cfg.sRec ? 'Listo' : 'Reconocimiento');
  if (S.kind !== 'tramo') return dl('gris', S.name, '--', 'Elegí un tramo con las flechas');
  if (!S.c) return dl('gris', S.name, '--', 'Este tramo no tiene trazado en el KMZ');
  if (!ST || ST.sid !== S.id) nuevoST(S);
  const X = ST.X, [sI, sF] = lims(S, X), len = (sF - sI) / 1000, ref = ST.est === 'corre' ? ST.ref : (ST.est === 'fin' ? ST.ref : refP(X)), n = X.pas.length + (ST.est === 'fin' ? 0 : 1), tit = S.name + ' · Pasada ' + n, rf = ref ? 'vs ' + refN() + ' ' + durT(ref.tot) : 'Primera pasada';
  if (cfg.sRec) { const np = X.pts.filter(p => p > sI && p < sF).length, k = ST.s != null ? ((ST.s - (X.ini != null ? X.ini : 0)) / 1000).toFixed(2) : '--'; dl('gris', 'Reconocimiento · ' + S.name, k, ST.s == null ? 'Andá al tramo: con GPS sobre el trazado se habilitan los botones' : X.ini == null ? 'Marcá la largada unos metros después del cartel' : X.fin == null ? 'Marcá los parciales y la llegada unos metros antes del cartel' : 'Listo. Podés corregir cualquier punto', X.ini != null ? 'Marcada' : 'Falta', X.fin != null ? 'Marcada' : 'Falta', np + (np === 1 ? ' parcial' : ' parciales'), { t: 'Largada', k: 'Llegada' }); return tablaS(S, X, sI, sF, null, ref, null, n); }
  const ds = ST.est === 'corre' ? (ST.s != null ? ST.s - sI : (ST.tr[ST.tr.length - 1] || [0])[0]) : null;
  if (ST.est === 'espera') dl('gris', tit, '--', ST.s == null ? 'Esperando estar sobre el tramo' : ST.s < sI ? 'El reloj arranca al cruzar la largada · a ' + mk(sI - ST.s) : 'Pasaste la largada marcada', '--', len.toFixed(2) + ' km', rf);
  else if (ST.est === 'corre' && ST.al && performance.now() < ST.al.hasta) { const A = ST.al; dl(A.d == null ? 'av' : A.d < 0.05 ? 'ok' : 'mal', tit, A.d != null ? sg(A.d) : durT(A.el), 'PARCIAL ' + A.n, durT(A.el), A.km.toFixed(2), rf, { al: 1 }); }
  else if (ST.est === 'corre') { const el = now() - ST.t0, e0 = (ST.t || now()) - ST.t0, km = (Math.max(0, ds) / 1000).toFixed(2) + ' / ' + len.toFixed(1);
    if (ref) { const d = (e0 - refAt(ref, ds)) / 1000; dl(d < 0.05 ? 'ok' : 'mal', tit, sg(d), d < 0.05 ? 'Más rápido' : 'Más lento', durT(el), km, rf); }
    else dl('gris', tit, durT(el), 'Se guarda como referencia', durT(el), km, rf); }
  else { const R = ST.res || { tot: (X.pas[X.pas.length - 1] || {}).tot || 0, d: null }; dl(R.d == null ? 'gris' : R.d < 0 ? 'ok' : 'mal', S.name + ' · Llegada', R.d != null ? sg(R.d) : durT(R.tot), R.d == null ? 'Primera pasada guardada' : R.d < 0 ? 'Más rápido' : 'Más lento', durT(R.tot), len.toFixed(2) + ' km', rf); }
  tablaS(S, X, sI, sF, ds, ref, null, n);
}
function tablaS(S, X, sI, sF, ds, ref, _, n) {
  const tb = document.getElementById('sTab'); if (!tb) return;
  const pts = X.pts.filter(p => p > sI + 50 && p < sF - 50).map((p, i) => ({ n: 'P' + (i + 1), s: p })).concat([{ n: 'Lleg.', s: sF }]);
  const run = ST.est === 'corre' ? { tr: ST.tr, tot: null } : ST.est === 'fin' ? X.pas[X.pas.length - 1] : null, nx = ds != null ? pts.find(p => p.s - sI > ds) : null;
  tb.style.setProperty('--n', pts.length);
  tb.innerHTML = pts.map(p => { const q = p.s - sI, rT = ref ? refAt(ref, q) : null, lt = run && run.tr[run.tr.length - 1]; let cur = null; if (run && lt && (run.tot != null || lt[0] >= q)) cur = run.tot != null && p.s === sF ? run.tot : refAt(run, q);
    const d = cur != null && rT != null ? (cur - rT) / 1000 : null, pr = p === nx, c = pr ? 'pr' : cur == null ? (p.s === sF ? 'fu' : '') : d == null ? '' : d < 0.05 ? 'ok' : 'mal';
    return `<div class="sp ${c}"><i>${p.n}</i><b class="num">${d != null ? sg(d) : cur != null ? durT(cur) : pr ? '…' : '—'}</b><small>${pr ? 'en ' + mk(q - ds) : rT != null ? durT(rT) : 'km ' + (q / 1000).toFixed(1)}</small></div>`; }).join('');
  const sp = document.getElementById('sPas'), m = ref || mejor(X), cu = ST.est === 'corre' ? now() - ST.t0 : ST.est === 'fin' && ST.res ? ST.res.tot : null, dd = cu != null && m && ST.est === 'fin' && ST.res.d != null ? ST.res.d : null;
  sp.innerHTML = !X.pas.length && cu == null ? '<span style="grid-column:1/-1">Todavía no hay pasadas: la primera queda como referencia. ' + (X.pts.length ? '' : 'Los parciales se marcan en el reconocimiento.') + '</span>'
    : '<span>Pasada</span><span style="text-align:right">Tiempo</span><span style="text-align:right">Dif.</span>' + (m ? `<em>P${X.pas.indexOf(m) + 1} · ${cfg.sRef === 'primera' ? 'referencia' : 'la mejor'}</em><b class="num">${durT(m.tot)}</b><b class="num">—</b>` : '') + (cu != null && !(ST.est === 'fin' && ST.res && ST.res.d == null) ? `<em>P${n} · ${ST.est === 'corre' ? 'ahora' : 'recién'}</em><b class="num">${durT(cu)}</b><b class="num ${dd == null ? '' : dd < 0 ? 'g' : 'r'}">${dd == null ? '…' : sg(dd)}</b>` : '');
}
function marcasStage(S, put) { if (!S.c || S.kind !== 'tramo') return; const X = stD(S), p = pathOf(S), [sI, sF] = lims(S, X); put(N.at(p, sI).pt, 'Largada', 'lg'); put(N.at(p, sF).pt, 'Llegada', 'lg'); X.pts.filter(q => q > sI && q < sF).forEach((q, i) => put(N.at(p, q).pt, 'P' + (i + 1), 't')); }
function ponerMarca(k, s) {
  const S = act(); if (!S || S.kind !== 'tramo') return aviso('Elegí un tramo'); const X = stD(S), [sI, sF] = lims(S, X);
  if (k === 'ini') { if (s >= sF - 300) return aviso('La largada tiene que estar antes de la llegada'); X.ini = s; }
  else if (k === 'fin') { if (s <= sI + 300) return aviso('La llegada tiene que estar después de la largada'); X.fin = s; }
  else { if (s < sI + 50 || s > sF - 50) return aviso('El parcial tiene que estar entre la largada y la llegada'); if (X.pts.length >= 8) return aviso('Hasta 8 parciales por tramo'); X.pts.push(s); X.pts.sort((a, b) => a - b); }
  aviso(X.pas.length && k !== 'pt' ? 'Ojo: las pasadas guardadas se midieron con la largada y llegada anteriores' : k === 'ini' ? 'Largada marcada' : k === 'fin' ? 'Llegada marcada' : 'Parcial ' + (X.pts.filter(q => q > sI).indexOf(s) + 1) + ' en km ' + ((s - sI) / 1000).toFixed(2), 5000);
  bip(1100, .08); save(); dibuja(); pinta();
}
const sobreTramo = () => { const S = act(); if (!S || S.kind !== 'tramo') return null; if (!ST || ST.sid !== S.id) nuevoST(S); return ST.s; };
const enT = k => { const s = sobreTramo(); if (s == null) return aviso('Tenés que estar sobre el tramo, con GPS'); ponerMarca(k, s); };
$('bSL').onclick = () => enT('ini'); $('bSF').onclick = () => enT('fin');
$('bSR').onclick = () => { cfg.sRec = !cfg.sRec; saveCfg(); if (ST && ST.est === 'corre' && cfg.sRec) { ST.est = 'espera'; race.stRun = null; save(); } bip(1000, .06); aviso(cfg.sRec ? 'Reconocimiento: marcá largada, parciales y llegada' : 'Modo carrera: el reloj corre al cruzar la largada', 4500); pinta(); };
tocar($('bParc2'), () => enT('pt'), () => { const s = sobreTramo(), X = ST && ST.X; if (!X || !X.pts.length) return; const i = s == null ? X.pts.length - 1 : X.pts.reduce((b, p, j) => Math.abs(p - s) < Math.abs(X.pts[b] - s) ? j : b, 0); X.pts.splice(i, 1); save(); dibuja(); aviso('Parcial borrado'); });
function hojaP() { const S = act(); if (!S || S.kind !== 'tramo') return aviso('Elegí un tramo'); if (!ST || ST.sid !== S.id) nuevoST(S); const X = ST.X, m = mejor(X); V('pTit2', 'Pasadas · ' + S.name); $('pLis').innerHTML = X.pas.map((q, i) => `<div class="pa"><b class="num">${durT(q.tot)}</b><span>Pasada ${i + 1}${q === m ? '<em class="mej">la mejor</em>' : ''}<br>${esc(new Date(q.f).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</span><button data-bp="${i}">Borrar</button></div>`).join('') || '<p>Todavía no hay pasadas en este tramo.</p>'; $('pHoja').hidden = false; }
$('bPas').onclick = hojaP; $('pCer').onclick = () => { $('pHoja').hidden = true; };
$('pLis').onclick = e => { const b = e.target.closest('[data-bp]'); if (!b || !confirm('¿Borrar esta pasada? No se puede deshacer.')) return; ST.X.pas.splice(+b.dataset.bp, 1); ST.ref = refP(ST.X); save(); hojaP(); pinta(); };
$('pIni').onclick = () => { const s = sobreTramo(); if (s == null) return aviso('Tenés que estar sobre el tramo, con GPS'); $('pHoja').hidden = true; ponerMarca('ini', s); };
$('pFin').onclick = () => { const s = sobreTramo(); if (s == null) return aviso('Tenés que estar sobre el tramo, con GPS'); $('pHoja').hidden = true; ponerMarca('fin', s); };
$('pBP').onclick = () => { if (ST && confirm('¿Borrar los parciales de este tramo?')) { ST.X.pts = []; save(); dibuja(); pinta(); aviso('Parciales borrados'); } };
$('pCan').onclick = () => { if (ST && ST.est === 'corre') { ST.est = 'espera'; race.stRun = null; save(); aviso('Pasada cancelada'); } $('pHoja').hidden = true; pinta(); };
$('pBL').onclick = () => { if (!ST) return; ST.X.ini = ST.X.fin = null; save(); dibuja(); pinta(); aviso('Largada y llegada vuelven a las del KMZ'); };
let lpT = 0, lpS = null, lpP = null, lpM = null, lpSec = null;
function menuMapa(ll) { if (!(stg() || recce())) return; let S = act(), p, r;
  if (recce()) { // en Recce: el tramo más cercano a donde tocaste, aunque arriba esté elegido un enlace
    let b = null; itin().forEach(q => { if (q.kind !== 'tramo' || !q.c) return; const pp = pathOf(q), rr = N.projectRange(pp, [ll.lng, ll.lat], 0, pp.len); if (rr && (!b || rr.off < b.r.off - (q === S ? -30 : 0))) b = { q, pp, r: rr }; });
    if (!b) return aviso('El KMZ no trae tramos con trazado'); if (b.r.off > 2000) return aviso('Mantené apretado más cerca de un tramo'); S = b.q; p = b.pp; r = b.r;
  } else { if (!S || S.kind !== 'tramo' || !S.c) return aviso('Elegí un tramo con las flechas'); p = pathOf(S); r = N.projectRange(p, [ll.lng, ll.lat], 0, p.len); }
  lpSec = S; lpS = r.s; const [sI] = lims(S, stD(S)), pt = N.at(p, r.s).pt; V('mTit', S.name + ' · en este punto'); V('mKm', 'km ' + ((r.s - sI) / 1000).toFixed(2) + ' desde la largada' + (r.off > 15 ? ' · queda sobre el camino, a ' + mk(r.off) + ' de donde tocaste' : '')); if (lpM) lpM.remove(); const d = document.createElement('div'); d.className = 'tag pre'; d.textContent = 'Acá'; lpM = new maplibregl.Marker({ element: d, anchor: 'bottom' }).setLngLat(pt).addTo(map); vibra(); $('mHoja').hidden = false; }
$('mHoja').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; $('mHoja').hidden = true; if (lpM) { lpM.remove(); lpM = null; } if (b.dataset.m === 'no') return; if (recce() && lpSec && lpSec !== act()) { race.rsec = itin().indexOf(lpSec); setPos(lpSec, 0); cambio(); } ponerMarca(b.dataset.m, lpS); };
if (map) { map.on('touchstart', e => { clearTimeout(lpT); if (!(stg() || recce()) || e.originalEvent.touches.length !== 1) return; lpP = e.point; const ll = e.lngLat; lpT = setTimeout(() => menuMapa(ll), 650); }); map.on('touchmove', e => { if (lpP && Math.hypot(e.point.x - lpP.x, e.point.y - lpP.y) > 10) clearTimeout(lpT); }); ['touchend', 'touchcancel'].forEach(ev => map.on(ev, () => clearTimeout(lpT))); map.on('zoomstart', e => { if (e.originalEvent) clearTimeout(lpT); }); map.on('contextmenu', e => menuMapa(e.lngLat)); }
function simStage() { const S = act(); if (!S || S.kind !== 'tramo' || !S.c) return aviso('Elegí un tramo con trazado'); if (sim) simFin(); nuevoST(S); const [sI, sF] = lims(S, ST.X); sim = { stage: 1, t0: now(), p0: performance.now(), k: 1, m: Math.max(0, sI - 40), sI, sF, f: .93 + Math.random() * .14, tl: null, qt: 0 }; last = null; setFollow(true); zSet = false; $('simbar').hidden = false; simK(1); menu(false); cambio(); }
function simStageStep(t) { const S = act(), p = pathOf(S); if (!p) return; const dt = sim.tl ? Math.min(5, (t - sim.tl) / 1000) : 0; sim.tl = t; let v = 0; if (sim.m < sim.sI - 3 && !sim.qt) v = 8; else if (!sim.qt) sim.qt = t; else if (t - sim.qt > 4000 && sim.m < sim.sF + 40) v = Math.min(8 + (t - sim.qt - 4000) / 300, (24 + 7 * Math.sin(sim.m / 260)) * sim.f); sim.m = Math.min(p.len, sim.m + v * dt); const q = N.at(p, sim.m); onFix({ p: q.pt, t, v, acc: 5, h: q.brg, dm: v * dt }); }

function bindW() {
document.querySelectorAll('#pModo button').forEach(b => b.onclick = () => { cfg.pm = b.dataset.p; saveCfg(); pKey = ''; pinta(); });
tocar($('bT1'), () => { race.par = 0; bip(1000, .05); save(); pinta(); }, () => ponerKm());
tocar($('bT2'), () => aviso('Mantené apretado para poner Trip 2 en cero'), () => { race.t2 = 0; bip(400, .2); save(); pinta(); });
$('wMeta').onclick = hojaH;
['rit', 'pie'].forEach(i => document.getElementById(i) && tocar($(i), () => aviso('Mantené apretado para corregir los km recorridos'), () => { const h = horA(); if (!h || h.o0 == null) return aviso('Todavía no saliste'); const v = prompt('Km recorridos desde la salida', ((race.odo - h.o0) * cfg.cal / 1000).toFixed(2)); if (v == null) return; const k = parseFloat(v.replace(',', '.')); if (!(k >= 0)) return; h.o0 = race.odo - k * 1000 / cfg.cal; save(); pinta(); }));
$('tLast').onclick = () => { const S = act(), sc = sched()[race.act]; pideHora(S.kind === 'tramo' ? 'Hora de largada (hh:mm)' : 'Hora del último control (hh:mm)', sc.start, t => { if (S.kind === 'tramo' && t <= now() && S.rec.dep == null) S.rec.dep = t; delete S.rec.due; nuevaHora(S, t); }); };
$('tAll').onclick = () => { const S = act(); if (S.kind === 'tramo') return; const v = prompt('Tiempo otorgado (35 = minutos, 1:10 = horas)', S.allowed ? durMin(S.allowed).replace(' min', '') : ''); if (v == null) return; const d = N.parseDur(v); if (!(d > 0)) return aviso('Escribí 35 o 1:10'); S.allowed = d; delete S.rec.due; save(); cambio(); };
$('tNext').onclick = () => { const S = act(), sc = sched()[race.act]; if (S.kind === 'tramo') return; pideHora('Hora del próximo control (hh:mm)', sc.due, t => { S.rec.due = t; }); };
}

/* ---------- Arranque ---------- */
(async () => {
  tema(); if (!['recce', 'enlace', 'stage'].includes(cfg.modo)) cfg.modo = 'enlace'; document.body.dataset.modo = cfg.modo; grilla(); V('bCapa', cfg.sat ? 'Caminos' : 'Satélite'); $('bNorte').classList.toggle('on', cfg.norte); setFollow(true);
  try { const r = await kv.get('race'); if (r) race = Object.assign(race, r); const b = await kv.get('pdf'); if (b) await abrirPdf(b); } catch (e) { aviso('No pude leer lo guardado: ' + e.message, 6000); }
  $('inicio').hidden = !!itin().length; vista(); if (itin().length) { if (stg()) elegirTramo(); cambio(); verTodo(act()); setFollow(true); gps(); if (race.book) rutear(); }
  if (document.fonts) document.fonts.ready.then(() => { gKey = ''; }); setInterval(tick, 250); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
window.NAV = { get race() { return race; }, get P() { return P; }, cfg, cargar, onFix, simStage, get ST() { return ST; }, grilla, simIni, simFin, simK, ir, now, get sim() { return sim; }, estilo, get map() { return map; } };
})();
