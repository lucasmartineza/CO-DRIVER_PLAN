/* NÚCLEO: geometría, lectura del KML y cálculo de horarios. Sin pantalla, para poder probarlo aparte. */
(function (root) {
  const R = 6371008.8, rad = Math.PI / 180;
  const hav = (a, b) => {
    const dl = (b[1] - a[1]) * rad, dn = (b[0] - a[0]) * rad;
    const h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dn / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  };
  const bearing = (a, b) => {
    const y = Math.sin((b[0] - a[0]) * rad) * Math.cos(b[1] * rad);
    const x = Math.cos(a[1] * rad) * Math.sin(b[1] * rad) - Math.sin(a[1] * rad) * Math.cos(b[1] * rad) * Math.cos((b[0] - a[0]) * rad);
    return (Math.atan2(y, x) / rad + 360) % 360;
  };
  const mkPath = (c) => { const d = [0]; for (let i = 1; i < c.length; i++) d.push(d[i - 1] + hav(c[i - 1], c[i])); return { c, d, len: d[d.length - 1] }; };

  // Proyecta un punto sobre el trazado, entre las distancias lo y hi
  function projectRange(p, q, lo, hi, first) {
    const kx = Math.cos(q[1] * rad) * R * rad, ky = R * rad;
    let best = null, run = null; const mins = [];
    for (let i = 1; i < p.c.length; i++) {
      if (p.d[i] < lo || p.d[i - 1] > hi) continue;
      const ax = (p.c[i - 1][0] - q[0]) * kx, ay = (p.c[i - 1][1] - q[1]) * ky;
      const bx = (p.c[i][0] - q[0]) * kx, by = (p.c[i][1] - q[1]) * ky;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
      const off = Math.hypot(ax + t * dx, ay + t * dy);
      const r = { s: p.d[i - 1] + t * (p.d[i] - p.d[i - 1]), off, i };
      if (!best || off < best.off) best = r;
      if (first) { if (off < 80) { if (!run || off < run.off) run = r; } else if (run) { mins.push(run); run = null; } }
    }
    if (run) mins.push(run);
    // Si el camino pasa dos veces por el mismo lugar, se toma la primera pasada
    return first && mins.length ? mins[0] : best;
  }
  const at = (p, s) => {
    s = Math.max(0, Math.min(p.len, s));
    let a = 0, b = p.d.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (p.d[m] <= s) a = m; else b = m; }
    const t = p.d[b] > p.d[a] ? (s - p.d[a]) / (p.d[b] - p.d[a]) : 0;
    return { pt: [p.c[a][0] + t * (p.c[b][0] - p.c[a][0]), p.c[a][1] + t * (p.c[b][1] - p.c[a][1])], brg: bearing(p.c[a], p.c[b]) };
  };
  const cut = (p, s0, s1) => {
    const o = [at(p, s0).pt];
    for (let i = 0; i < p.c.length; i++) if (p.d[i] > s0 + 1 && p.d[i] < s1 - 1) o.push(p.c[i]);
    o.push(at(p, s1).pt); return o;
  };

  // Seguimiento continuo: evita saltar a otra pasada del mismo camino
  class Tracker {
    constructor(path, hint) { this.p = path; this.s = hint == null ? null : hint; this.lost = 0; this.off = 0; }
    fix(q, dt, v) {
      let r = null;
      if (this.s != null) r = projectRange(this.p, q, this.s - 150, this.s + Math.max(400, (v || 0) * dt * 3));
      if (!r || r.off > 120) {
        this.lost++;
        if (this.s == null || this.lost >= 5) { const g = projectRange(this.p, q, 0, this.p.len, true); if (g && (this.s == null || g.off < 80)) { r = g; } }
      }
      if (r && r.off <= 120) { this.lost = 0; this.s = r.s; }
      else if (this.s == null && r) { return { s: null, off: r.off }; }
      this.off = r ? r.off : 1e9;
      return { s: this.s, off: this.off };
    }
  }

  /* ---------- KML ---------- */
  const RX = {
    otro: /rescate|ambul|radio|refuel|combust|\bHQ\b|\bRZ\b|remote|acceso|p[uú]blico|helic|evac|alternativ|prensa|bomber|parque/i,
    enlace: /enlace|liaison|road\s*section|\bstop\s*(pe|ss)|medici[oó]n|\b(ch|tc)\s*\d+\w?\s*(-|–|—|a|to|>|→)+\s*/i,
    tramo: /\b(pe|ss|sss|pse|pc|sh|sd)\s*[-_.]?\s*\d|shake|^\s*(sh|ss|pe)\b|tramo|especial/i
  };
  const kindOf = (name, folder) => {
    for (const t of [name, folder]) { if (!t) continue; if (RX.enlace.test(t)) return 'enlace'; if (RX.otro.test(t)) return 'otro'; if (RX.tramo.test(t)) return 'tramo'; }
    return 'otro';
  };
  const num = (n) => { const m = /\b(?:l?f?pe|sss?|pse|pc|s[hd])\s*[-_.]?\s*([\d]+(?:\s*\/\s*\d+)*)/i.exec(n); return m ? m[1].replace(/\s/g, '') : null; };
  const chn = (n) => { const m = /\b(?:ch|tc)\s*(\d+\w?)/i.exec(n); return m ? m[1].toUpperCase() : null; };

  function parseKml(text, DP) {
    // Muchos KML usan prefijos sin declararlos (xsi:, gx:...) y el lector estricto los rechaza: se declaran acá
    text = text.replace(/^\uFEFF/, '');
    const pre = new Set(); text.replace(/<\/?([A-Za-z_][\w.-]*):[A-Za-z_]/g, (m, a) => pre.add(a)); text.replace(/<[^!?\/][^>]*>/g, t => { t.replace(/\s([A-Za-z_][\w.-]*):[\w.-]+\s*=/g, (m, a) => pre.add(a)); return t; });
    text = text.replace(/<kml\b[^>]*>/, (t) => { let x = ''; for (const a of pre) if (a !== 'xml' && a !== 'xmlns' && !t.includes('xmlns:' + a)) x += ' xmlns:' + a + '="urn:' + a + '"'; return t.replace(/>$/, x + '>'); });
    const doc = new DP().parseFromString(text, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('El archivo KML está dañado');
    const els = (n, t) => Array.from(n.getElementsByTagName('*')).filter(e => (e.localName || e.nodeName.split(':').pop()) === t);
    const kid = (n, t) => { for (const c of Array.from(n.childNodes)) if ((c.localName || '') === t) return (c.textContent || '').trim(); return ''; };
    const lines = [], points = [];
    const coords = (s) => s.trim().split(/\s+/).map(x => x.split(',').map(Number)).filter(x => x.length >= 2 && isFinite(x[0]) && isFinite(x[1])).map(x => [x[0], x[1]]);
    for (const pm of els(doc, 'Placemark')) {
      const name = kid(pm, 'name').replace(/\s+/g, ' ');
      let folder = '', n = pm.parentNode;
      while (n && n.localName) { if (n.localName === 'Folder') { folder = kid(n, 'name'); break; } n = n.parentNode; }
      let segs = els(pm, 'LineString').map(l => coords((els(l, 'coordinates')[0] || { textContent: '' }).textContent));
      for (const tr of els(pm, 'Track')) segs.push(els(tr, 'coord').map(c => c.textContent.trim().split(/\s+/).map(Number).slice(0, 2)));
      segs = segs.filter(s => s.length > 1);
      const out = [];
      for (const s of segs) { const l = out[out.length - 1]; if (l && hav(l[l.length - 1], s[0]) < 200) l.push(...s); else out.push(s.slice()); }
      out.forEach((c, i) => {
        c = c.filter((q, j) => !j || hav(c[j - 1], q) > 0.3); if (c.length < 2) return;
        lines.push({ name: (name || folder || 'Sin nombre') + (out.length > 1 ? ' (' + (i + 1) + ')' : ''), folder, c });
      });
      for (const p of els(pm, 'Point')) { const c = coords((els(p, 'coordinates')[0] || { textContent: '' }).textContent)[0]; if (c) points.push({ name: name || folder, p: c }); }
    }
    return { lines, points };
  }

  let uid = 0; const id = () => 's' + Date.now().toString(36) + (uid++).toString(36);
  function buildSectors(k) {
    const isStart = n => /^\s*(lpe|largada|inicio|start)\b/i.test(n) || /^\s*(lpe|l\.?\s*sh)/i.test(n);
    const isEnd = n => /^\s*(fpe|llegada|final|fin|finish)\b/i.test(n) || /^\s*(fpe|f\.?\s*sh)/i.test(n);
    const pts = k.points, all = [];
    const plain = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(ss|pe|lpe|fpe|inicio|fin|final|largada|llegada)\b/, '').replace(/[^a-z]/g, '');
    for (const l of k.lines) {
      const kind = kindOf(l.name, l.folder); let c = l.c, oriented = false;
      if (kind === 'tramo') {
        const n = num(l.name), w = plain(l.name);
        const near = (f) => { let b = null; const P = mkPath(c); for (const q of pts) if (f(q.name)) { const same = (/shake|^sh\b/i.test(l.name) && /^\s*[lf]\.?\s*sh/i.test(q.name)) || (n && num(q.name) === n) || (w.length > 3 && plain(q.name) === w); if (!same) continue; const r = projectRange(P, q.p, 0, P.len); if (r.off < 150 && (!b || r.off < b.off)) b = r; } return b; };
        const a = near(isStart), b = near(isEnd);
        if (a && b && Math.abs(a.s - b.s) > 300) { const P = mkPath(c); c = a.s < b.s ? cut(P, a.s, b.s) : cut(P, b.s, a.s).reverse(); oriented = true; }
      } else if (kind === 'enlace') {
        const m = l.name.match(/\b(?:ch|tc)\s*\d+\w?/ig) || [];
        const P = mkPath(c), f = t => pts.find(q => chn(q.name) === chn(t));
        const z = m.length && f(m[m.length - 1]);
        if (z) { const d0 = hav(z.p, c[0]), d1 = hav(z.p, c[c.length - 1]); if (Math.min(d0, d1) < 500 && Math.abs(d0 - d1) > 300) { if (d0 < d1) c = c.slice().reverse(); oriented = true; } }
      }
      all.push({ id: id(), name: l.name, kind, c, oriented, allowed: null, start: '', km: null, page: null, rec: {} });
    }
    const use = all.filter(s => s.kind !== 'otro' && mkPath(s.c).len > 150), rest = all.filter(s => !use.includes(s));
    rest.forEach(s => s.kind = 'otro');
    return order(use).concat(rest);
  }
  // Encadena los sectores por cercanía: el final de uno con el comienzo del siguiente
  function order(a) {
    if (a.length < 2) return a;
    const n1 = s => { const n = num(s.name); return n ? parseInt(n) : /shake|^sh\b/i.test(s.name) ? 0 : 50; };
    if (a.every(s => s.kind === 'tramo')) return a.slice().sort((x, y) => n1(x) - n1(y));
    const left = a.slice(), out = [];
    const t1 = a.filter(s => s.kind === 'tramo').sort((x, y) => n1(x) - n1(y))[0];
    let cur = left.find(s => s.kind === 'enlace' && /\b(ch|tc)\s*0\b/i.test(s.name));
    if (!cur && t1) cur = left.filter(s => s.kind === 'enlace' && !/stop/i.test(s.name)).sort((x, y) => hav(x.c[x.c.length - 1], t1.c[0]) - hav(y.c[y.c.length - 1], t1.c[0]))[0];
    if (!cur || (t1 && !/\b(ch|tc)\s*0\b/i.test(cur.name) && hav(cur.c[cur.c.length - 1], t1.c[0]) > 2000)) cur = t1 || left[0];
    let lastN = 0;
    for (;;) {
      out.push(cur); left.splice(left.indexOf(cur), 1); if (cur.kind === 'tramo') lastN = n1(cur); if (!left.length) break;
      const e = cur.c[cur.c.length - 1]; let b = null;
      for (const s of left) {
        const d0 = hav(e, s.c[0]), d1 = s.oriented ? 1e12 : hav(e, s.c[s.c.length - 1]);
        let sc = Math.min(d0, d1) + (s.kind === 'tramo' ? Math.abs(n1(s) - lastN - 1) * 3000 : 0) + (s.kind === cur.kind ? 800 : 0);
        if (!b || sc < b.sc) b = { sc, s, rev: d1 < d0 };
      }
      if (b.rev) { b.s.c = b.s.c.slice().reverse(); } b.s.oriented = true; cur = b.s;
    }
    return out;
  }
  const chInside = (s, pts) => { const P = mkPath(s.c), o = []; for (const q of pts) { if (!/^\s*(ch|tc)\s*\d/i.test(q.name)) continue; const r = projectRange(P, q.p, 0, P.len, true); if (r && r.off < 60 && r.s > 300 && r.s < P.len - 300) o.push({ s: r.s, name: q.name }); } return o.sort((a, b) => a.s - b.s); };

  /* ---------- Libro de ruta (PDF) ----------
     Cada hoja trae un encabezado (CH/LPE de salida y llegada, distancia, tiempo otorgado, PE) y las figuras con su km.
     pages = [{n, items:[{t,x,y,z}]}]  (y crece hacia arriba, z = tamaño de letra) */
  const gpsNum = t => { const m = /^([SNWO])\s*0?(\d{2,3})[.°\s]+(\d{1,2})[.,'\s]+(\d{2,4})/i.exec(t.trim()); if (!m) return null; const v = +m[2] + (+m[3] + +('0.' + m[4])) / 60; return { ax: /[SN]/i.test(m[1]) ? 'lat' : 'lng', v: /N/i.test(m[1]) ? v : -v }; };
  function parseBook(pages) {
    const secs = [], byNum = {}; let cur = null;
    for (const pg of pages) {
      const it = pg.items, anchors = it.filter(i => /^Pag\.?$/i.test(i.t.trim())).sort((a, b) => b.y - a.y);
      for (const a of anchors) {
        const X = a.x - 452, B = it.filter(i => i.y <= a.y + 4 && i.y > a.y - 66);
        const lab = B.filter(i => /^(CH|LPE)$/i.test(i.t.trim()) && i.x - X < 132).sort((p, q) => q.y - p.y);
        const pn = B.find(i => /^\d{1,3}$/.test(i.t.trim()) && i.x - X > 440 && i.z > 12);
        if (pn) byNum[+pn.t] = pg.n;
        if (lab.length < 2) continue;
        const inRow = (l, x0, x1) => B.filter(i => Math.abs(i.y - l.y) < 6 && i.x - X >= x0 && i.x - X < x1 && !lab.includes(i)).sort((p, q) => p.x - q.x).map(i => i.t.trim()).join(' ');
        const big = (x0, x1, d0, d1) => { const r = B.find(i => i.z > 12.8 && i.x - X >= x0 && i.x - X < x1 && a.y - i.y >= d0 && a.y - i.y < d1); return r ? r.t.trim() : ''; };
        const n = { kind: lab[0].t.trim().toUpperCase(), from: inRow(lab[0], 132, 159).toUpperCase(), to: inRow(lab[1], 132, 159).toUpperCase(), fromName: inRow(lab[0], 159, 352), toName: inRow(lab[1], 159, 352) };
        n.km = parseFloat(big(350, 400, 8, 28).replace(',', '.'));
        const tt = big(418, 475, 46, 66).replace(/[´'’`]/g, ''); n.allowed = tt ? parseDur(tt) : null; if (n.allowed !== n.allowed) n.allowed = null;
        n.peKm = parseFloat(big(296, 340, 46, 66).replace(',', '.')) || 0;
        n.pe = big(114, 140, 46, 66); n.prom = parseFloat(big(350, 400, 46, 66).replace(',', '.')) || null;
        n.peName = B.filter(i => i.x - X >= 150 && i.x - X < 296 && a.y - i.y > 40 && a.y - i.y < 66 && i.z > 8).sort((p, q) => q.y - p.y).map(i => i.t.trim()).join(' – ');
        n.sector = (B.map(i => /^Sector\s*(\d+)/i.exec(i.t)).find(Boolean) || [])[1] || ''; n.etapa = (B.map(i => /^Etapa\s*(\d+)/i.exec(i.t)).find(Boolean) || [])[1] || '';
        if (!isFinite(n.km)) continue;
        const key = [n.kind, n.from, n.to, n.fromName, n.toName, n.km].join('|');
        if (!cur || cur.key !== key) { cur = Object.assign(n, { key, rows: [], gps: [], page: pg.n, repeat: null }); secs.push(cur); }
        const rep = it.filter(i => i.y < a.y - 66 && i.y > a.y - 100 && /repite/i.test(i.t))[0];
        if (rep) { cur.repeat = (rep.t.split(/N[°ºo]/i)[1] || rep.t).match(/\d+/g).map(Number); continue; }
        // Figuras: columna "Total"
        const hT = it.find(i => /^Total$/i.test(i.t.trim()) && i.y < a.y - 60), cx = hT ? hT.x - 2 : X + 127, top = hT ? hT.y : a.y - 85;
        const nums = it.filter(i => /^\d{1,3}[.,]\d\d$/.test(i.t.trim()) && i.z > 10 && i.y < top && Math.abs(i.x - cx) < 14).sort((p, q) => q.y - p.y);
        const rr = nums.map(i => ({ km: parseFloat(i.t.replace(',', '.')), y: i.y + 4, page: pg.n }));
        rr.forEach((r, j) => { const u = j ? (rr[j - 1].y + r.y) / 2 : Math.min(top - 4, r.y + 37), d = j < rr.length - 1 ? (r.y + rr[j + 1].y) / 2 : r.y - 36; r.y0 = d; r.y1 = u; });
        for (const r of rr) {
          const I = it.filter(i => i.y >= r.y0 && i.y < r.y1);
          r.info = I.filter(i => i.x - X > 312 && i.x - X < 436 && i.z > 6 && !/^(GPS|Alt|[SWNO]\s*\d|CALLING|\d{6,}|[X.]$)/i.test(i.t.trim())).sort((p, q) => Math.abs(q.y - p.y) > 3 ? q.y - p.y : p.x - q.x).map(i => i.t.trim()).join(' ');
          const f = I.find(i => i.x - X > 200 && i.x - X < 212 && /^\d{1,3}$/.test(i.t.trim())); r.fig = f ? f.t.trim() : '';
          const h = /1er\.?\s*Auto/i.test(r.info) && /(\d{1,2}):(\d\d)\s*hs/i.exec(r.info); if (h) cur.first = h[1].padStart(2, '0') + ':' + h[2];
          const g = I.map(i => Object.assign({ i }, gpsNum(i.t))).filter(g => g.ax), la = g.find(x => x.ax === 'lat'), ln = g.find(x => x.ax === 'lng');
          if (la && ln) cur.gps.push({ km: r.km, p: [ln.v, la.v], name: (r.info.match(/\b(CH|LPE|FPE|LSH|FSH|RZ)\b\s*[\dA-Z/]*/) || [''])[0].trim() });
          cur.rows.push(r);
        }
      }
    }
    // Controles donde el reglamento particular permite presentarse antes sin penalizar
    const libres = new Set(); for (const pg of pages) { const t = pg.items.map((i, j) => { const n = pg.items[j + 1]; return i.t + (n && i.w != null && Math.abs(n.y - i.y) < 1 && Math.abs(n.x - i.x - i.w) < 1.2 ? '' : ' '); }).join(''), m = /adelantado\s+sin\s+incurrir[^.]{0,60}?((?:CH\s*\d+\s*[A-Z]?[\s,y]*)+)/i.exec(t); if (m) (m[1].match(/\d+\s*[A-Z]?(?![a-z])/g) || []).forEach(x => libres.add(x.replace(/\s/g, '').toUpperCase())); }
    secs.forEach(s => { s.libre = libres.has(s.to); });
    for (const s of secs) if (s.repeat) { const t = s.repeat.map(x => byNum[x]).filter(Boolean); const src = secs.find(o => !o.repeat && o.rows.length && Math.abs(o.km - s.km) < .02 && t.includes(o.page)) || secs.find(o => !o.repeat && Math.abs(o.km - s.km) < .02 && o.fromName === s.fromName); if (src) { s.rows = src.rows; s.gps = src.gps; s.page = src.page; } }
    return secs.filter(s => s.rows.length || s.allowed);
  }
  // Une el libro de ruta con los trazados del KMZ
  function fromBook(book, kml) {
    const K = kml ? buildSectors(kml).filter(s => s.kind !== 'otro') : [], out = [];
    const tr = n => { const a = num(n); return a ? a.split('/') : []; };
    book.forEach((b, bi) => {
      const p = book[bi - 1], same = p && (b.from && p.to ? b.from === p.to : b.fromName.slice(0, 6) === p.toName.slice(0, 6) && b.kind === 'LPE');
      const pre = b.etapa ? '' : 'SH';
      let base = 0;
      if (b.kind === 'LPE' && b.peKm) {
        const sh = /shake/i.test(b.peName + b.fromName), k = K.find(s => s.kind === 'tramo' && (sh ? /shake|^sh\b/i.test(s.name) : tr(s.name).includes(b.pe)));
        out.push({ id: id(), name: sh ? 'Shakedown' : 'PE ' + b.pe, sub: sh ? '' : b.peName, kind: 'tramo', c: k ? k.c : null, oriented: true, allowed: null, start: b.first || '', km: b.peKm, base: 0, rows: b.rows.filter(r => r.km <= b.peKm + .005), gps: b.gps.filter(g => g.km <= b.peKm + .005), page: b.page, gap: !same, dia: pre, rec: {} });
        base = b.peKm;
      }
      const lab = (k, n, nm) => n ? (k === 'LPE' ? 'PE ' : 'CH ') + n : nm;
      const k = K.find(s => s.kind === 'enlace' && b.to && new RegExp('\\b(ch|tc)\\s*' + b.to + '\\s*$', 'i').test(s.name) && (base ? tr(s.name).includes(b.from) : new RegExp('\\b(ch|tc)\\s*' + b.from + '\\b', 'i').test(s.name)));
      const next = book[bi + 1];
      out.push({ id: id(), name: (base && !b.from ? 'Shakedown' : lab(b.kind, b.from, b.fromName)) + ' → ' + lab('CH', b.to, b.toName), sub: b.to ? b.toName : '', kind: 'enlace', c: k ? k.c : null, oriented: true, prom: b.prom, libre: !!b.libre, allowed: b.allowed, start: '', km: Math.round((b.km - base) * 100) / 100, base, rows: b.rows.filter(r => r.km >= base - .005), gps: b.gps.filter(g => g.km >= base - .005), page: (b.rows.find(r => r.km >= base - .005) || b).page, gap: !base && !same, dia: pre, rec: {} });
    });
    // Hora de salida del primer sector de cada sección, deducida de "1er. Auto" en la largada del tramo
    const toH = m => String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0') + ':' + String(((m % 1440) + 1440) % 1440 % 60).padStart(2, '0');
    out.forEach((s, i) => { const n = out[i + 1]; if (s.kind === 'enlace' && s.gap && n && n.kind === 'tramo' && n.start && s.allowed) { const [h, m] = n.start.split(':').map(Number); s.start = toH(h * 60 + m - 3 - s.allowed / 6e4); } });
    out.forEach((s, i) => { if (s.kind === 'tramo' && i && s.start && !s.gap) { s.planBook = s.start; s.start = ''; } });
    // Puntas de cada enlace, para poder buscar el camino
    out.forEach((s, i) => { ends(s, out[i - 1], out[i + 1]); });
    return out;
  }
  function ends(s, p, n) { // manda el KMZ; el GPS impreso en el libro se usa solo si es creíble
    if (s.kind !== 'enlace') return;
    const b = s.base || 0, ok = (q, r, km) => !q || hav(q, r) <= Math.abs(km) * 1020 + 300;
    const g = s.gps || [], g0 = g.find(x => x.km - b < .01), g1 = g.slice().reverse().find(x => Math.abs(x.km - b - s.km) < .02);
    s.a = p && p.kind === 'tramo' && p.c && s.base ? p.c[p.c.length - 1] : g0 ? g0.p : p && !s.gap && p.z ? p.z : null;
    s.z = n && n.kind === 'tramo' && !n.gap && n.c ? n.c[0] : g1 ? g1.p : null;
    if (s.a && s.z && !ok(s.a, s.z, s.km)) s.z = null;
    s.gps = g.filter(x => x.km - b > .01 && x.km - b < s.km - .02 && ok(s.a, x.p, x.km - b) && ok(s.z, x.p, s.km - x.km + b));
  }

  /* ---------- Horarios ---------- */
  const MIN = 6e4, floorMin = t => Math.floor(t / MIN) * MIN;
  const parseDur = (t) => { t = String(t == null ? '' : t).trim(); if (!t) return null; let m = /^(\d+)\s*[:h.]\s*(\d{1,2})$/i.exec(t); if (m) return (+m[1] * 60 + +m[2]) * MIN; m = /^\d+$/.exec(t); return m ? +t * MIN : NaN; };
  const hm = (str, ref) => { const [h, m, s] = str.split(':').map(Number); const d = new Date(ref); d.setHours(h, m, s || 0, 0); return d.getTime(); };
  const hmWindow = (str, now) => { let t = hm(str, now); const D = 864e5; while (t > now + 14 * 36e5) t -= D; while (t <= now - 10 * 36e5) t += D; return t; };
  const hmAfter = (str, ref) => { let t = hm(str, ref); while (t < ref) t += 864e5; return t; };
  const GAP = 3 * MIN;

  // Calcula hora de salida y hora de llegada de cada sector del itinerario
  function schedule(list, active, now, delay, gap) { // delay: minutos detrás del primer auto
    const out = [];
    list.forEach((s, i) => {
      const prev = list[i - 1], P = out[i - 1], r = s.rec || {}, al = s.allowed, e = { start: null, due: null, dep: null, after: false };
      const ov = s.start ? (i <= active || !P || P.start == null ? hmWindow(s.start, now) : hmAfter(s.start, P.start - (delay || 0) * MIN)) + (delay || 0) * MIN : null;
      if (s.kind === 'tramo') {
        e.start = r.start != null ? r.start : ov != null ? ov : P && P.next != null && !s.gap ? P.next + (gap || 3) * MIN : null;
        e.dep = e.start; e.next = null;
      } else {
        e.after = !!(prev && prev.kind === 'tramo');
        e.start = r.start != null ? r.start : ov != null ? ov : e.after ? P.start : P && P.next != null && !s.gap ? P.next : null;
        e.due = r.due != null ? r.due : e.start != null && al ? e.start + al : null;
        e.dep = e.start;
        // Después de un tramo, el enlace arranca recién en la llegada del tramo
        if (e.after && !s.start && e.start != null) { const L = prev.km ? prev.km * 1000 : mkPath(prev.c).len; e.dep = prev.rec && prev.rec.fin != null ? prev.rec.fin : e.start + L / (80 / 3.6) * 1000; if (e.due != null && e.dep >= e.due) e.dep = e.start; }
        e.next = e.due; if (r.arr != null && e.due != null && r.arr > e.due + 59999) e.next = floorMin(r.arr);
        if (r.ch != null) e.next = r.ch;
        if (r.ch == null && e.due == null && r.arr != null) e.next = floorMin(r.arr) + MIN;
      }
      out.push(e);
    });
    return out;
  }

  // Estado del enlace en este instante
  function linkState(o) { // {now, s, len, D, dep, due, realDep}
    const r = { dist: o.s == null ? 0 : o.s / o.len * o.D }; r.rem = Math.max(0, o.D - r.dist);
    r.toGo = o.due != null ? o.due - o.now : null;
    const from = o.dep != null ? o.dep : o.realDep;
    r.started = from != null && o.now >= from; r.toStart = from != null ? from - o.now : null;
    if (o.due != null && o.dep != null && o.due > o.dep) {
      r.vIdeal = o.D / ((o.due - o.dep) / 1000);
      const ideal = r.vIdeal * (o.now - o.dep) / 1000;
      r.dm = r.dist - Math.max(0, ideal); r.dt = r.dm / r.vIdeal;
      r.vNeed = r.toGo > 0 ? r.rem / (r.toGo / 1000) : Infinity;
    }
    const av = o.realDep != null ? o.realDep : from;
    if (av != null && o.now - av > 5000 && r.dist > 20) { r.vAvg = r.dist / ((o.now - av) / 1000); if (r.vAvg > 1) r.eta = o.now + r.rem / r.vAvg * 1000; }
    return r;
  }
  const snapStart = (det, plan) => { if (plan != null && Math.abs(det - plan) < 15000) return plan; const f = floorMin(det); return det - f < 20000 ? f : det; };

  // Reglamento Deportivo RA 2026, art. 44.2.10: tarde 10 s por minuto, antes 1 min por minuto. Las horas se toman al minuto.
  const penal = (ch, due, libre) => { const m = Math.floor(ch / MIN) - Math.floor(due / MIN); return { min: m, seg: m > 0 ? m * 10 : m < 0 && !libre ? -m * 60 : 0 }; };
  root.N = { penal, hav, bearing, mkPath, projectRange, at, cut, Tracker, kindOf, num, chn, parseKml, parseBook, fromBook, ends, buildSectors, order, chInside, schedule, linkState, parseDur, snapStart, floorMin, MIN, GAP, id };
})(typeof window !== 'undefined' ? window : globalThis);
