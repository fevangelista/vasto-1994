// The map: the 1994 aerial photo the ground is made from, with street names, landmarks and where you are.
// A small one sits in the corner. In map mode it takes over the whole view while the world goes on underneath:
// it follows you as you walk, can be dragged and zoomed, and a click offers to take you to a spot.
const $ = (s) => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = '"Avenir Next",Avenir,"Segoe UI",sans-serif', DOT = { dog: '#ffffff', grigio: '#b9c3cc', rosso: '#f08a3c', vespa: '#d8352a' };
// name, x, z, how close you must be before it shows (metres a pixel), where to stand if not right there
export const SPOTS = [
  ['Via San Sisto 2', 0, 3, 9], ['Casa abbandonata', 126.5, -981, 6], ['Punta Aderci', -1205, -5590, 20], ['Trabocco', -1297, -5691, 4], ['Porto di Vasto', 790, -4900, 20, [762, -4781]], ['Lido Fernando', 2085, 3780, 6, [2045, 3812]], ['Faro di Punta Penna', 1073, -4644, 9],
  ['Piazza Rossetti', 527, 2005, 6], ['Torre di Bassano', 551, 2044, 1.6], ['Cattedrale di San Giuseppe', 683, 1938, 2.4], ["Palazzo d'Avalos", 733, 1977, 2.4, [688, 1957]], ['Palazzo Meninni', 636, 1905, 1.2], ['Castello Caldoresco', 530, 1941, 1.6], ['Santa Maria Maggiore', 628, 2066, 2], ['Loggia Amblingh', 690, 2112, 1.8], ['Torre Diomede', 576, 1717, 1.6], ["Sant'Antonio da Padova", 869, 1706, 1.8], ['Porta Nuova', 743, 1642, 1.4], ['San Michele', 409, 2644, 2.6], ['Pontile', 1779, 3091, 3, [1772, 3095.2]], ['Vasto Marina', 1560, 3330, 20], ['Vasto', 560, 1860, 60],
  ['Punta Vignola', 1543, -2777, 12], ["Santa Maria Incoronata", -295, -1429, 6], ['San Lorenzo', -2219, 508, 12], ['Monteodorisio', -4150, 4900, 20],
];

export class CityMap {
  constructor({ where, animals, go, paths }) {
    Object.assign(this, { where, animals, go, paths, open: false, names: true, follow: true, drawn: 0, tiles: new Map(), x: 0, z: 0, mpp: 1.2, pin: null, data: null, key: '' });
    this.mini = $('#mini canvas'); this.big = $('#map canvas'); this.card = $('#pin'); this.fine = new Set(); this.tile('0');
    fetch('data/map/map.json').then((r) => r.json()).then((d) => { this.data = d; this.fine = new Set(d.fine.map((q) => q.join('_'))); d.streets.forEach((s) => { s.len = s[2].slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - s[2][i][0], p[1] - s[2][i][1]), 0); }); this.key = ''; if (this.open) this.draw(); });
    $('#mini').onclick = () => this.toggle(true); $('#mode').onclick = (e) => e.target.dataset.k && this.toggle(e.target.dataset.k === 'map'); $('#mapme').onclick = () => { this.mpp = Math.min(this.mpp, 1.2); this.track(true); this.draw(); };
    $('#mapall').onclick = () => { this.track(false); this.x = this.z = 0; this.mpp = 1e9; this.draw(); }; $('#mapin').onclick = () => this.zoom(0.6); $('#mapout').onclick = () => this.zoom(1 / 0.6);
    $('#mapnames').onclick = (e) => { this.names = !this.names; e.currentTarget.setAttribute('aria-pressed', this.names); this.draw(); }; $('#pingo').onclick = () => { const p = this.pin; const s = SPOTS.find((q) => q[0] === p.name && q[1] === p.x); this.toggle(false); go(p.x, p.z, p.name, s?.[4], !!s); };
    this.hands(); addEventListener('resize', () => this.open && this.draw());
  }
  tile(k) { let t = this.tiles.get(k); if (!t) { t = new Image(); t.onload = () => { t.ok = true; this.key = ''; if (this.open) this.soon(); }; t.src = `data/map/${k}.jpg`; this.tiles.set(k, t); } return t; }
  soon() { if (!this.due) this.due = requestAnimationFrame(() => { this.due = 0; if (this.open) this.draw(); }); }
  toggle(on = !this.open) {
    if (on === this.open) return; this.open = on; $('#map').hidden = !on; $('#bar').inert = on; $('#mini').inert = on; document.body.classList.toggle('mapping', on); document.querySelectorAll('#mode button').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.k === 'map') === on)); this.drop(null);
    if (on) { this.rise = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : performance.now(); this.want = this.mpp > 6 ? 1.2 : this.mpp; if (!this.rise) this.mpp = this.want; this.track(true); this.draw(); this.big.focus({ preventScroll: true }); } else { this.mpp = this.rise ? this.want : this.mpp; this.rise = 0; document.activeElement?.blur(); }
  }
  track(on) { this.follow = on; $('#mapme').setAttribute('aria-pressed', on); if (on) { const w = this.where(); this.x = w.x; this.z = w.z; } }
  tick(now) { // map mode, every frame: keep up with whoever is moving
    if (this.rise) { const t = clamp((now - this.rise) / 550, 0, 1), e = 1 - (1 - t) ** 3; this.mpp = Math.max(0.25, this.want * (0.25 + 0.75 * e)); if (t === 1) this.rise = 0; }
    const o = this.where(), m = this.mpp, k = [o.x / m, o.z / m, o.yaw * 40, m * 500, ...(m < 2.5 ? this.animals().flatMap((a) => [a.x / m, a.z / m]) : [])].map((v) => Math.round(v * 2)).join(); if (k === this.seen || now - this.drawn < 30) return; this.seen = k; this.drawn = now; if (this.follow) { this.x = o.x; this.z = o.z; } if (this.pin) this.far(); this.draw();
  }
  // ---- drag, wheel, pinch, keys
  hands() {
    const c = this.big, P = new Map(); let moved = 0, gap = 0; const world = (e) => { const r = c.getBoundingClientRect(); return [this.x + (e.clientX - r.left - r.width / 2) * this.mpp, this.z + (e.clientY - r.top - r.height / 2) * this.mpp]; };
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); this.hx = this.x; this.hz = this.z; if (P.size === 1) moved = 0; else moved = 99; gap = 0; };
    c.onpointermove = (e) => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (moved < 5) return; this.rise = 0; if (this.follow) this.track(false), (this.x = this.hx ?? this.x), (this.z = this.hz ?? this.z); this.x -= (dx * this.mpp) / P.size; this.z -= (dy * this.mpp) / P.size; if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]), r = c.getBoundingClientRect(); if (gap) this.zoom(gap / g, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); gap = g; } this.soon(); };
    c.onpointerup = (e) => { P.delete(e.pointerId); gap = 0; if (moved < 5) this.drop(...world(e)); }; c.onpointercancel = (e) => { P.delete(e.pointerId); };
    c.onwheel = (e) => { e.preventDefault(); const r = c.getBoundingClientRect(); this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0035), e.clientX - r.left, e.clientY - r.top); };
    c.ondblclick = (e) => { const r = c.getBoundingClientRect(); this.zoom(0.5, e.clientX - r.left, e.clientY - r.top); };
    addEventListener('keydown', (e) => {
      if (!this.open || e.metaKey || e.ctrlKey) return; const s = 90 * this.mpp, k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (k) { this.track(false); this.x += k[0]; this.z += k[1]; this.draw(); e.preventDefault(); } else if (e.key === '+' || e.key === '=') this.zoom(0.6); else if (e.key === '-') this.zoom(1 / 0.6); else if (e.key === 'Escape') { if (this.pin) { this.drop(null); this.big.focus(); } else this.toggle(false); } else if (e.key === 'Enter' && document.activeElement === c) { this.drop(this.x, this.z); $('#pingo').focus(); e.preventDefault(); }
    });
  }
  zoom(f, px, py) { this.rise = 0; if (this.follow) px = py = undefined; const w = this.big.clientWidth, h = this.big.clientHeight, dx = (px ?? w / 2) - w / 2, dy = (py ?? h / 2) - h / 2, m = this.fit(this.mpp * f); this.x += dx * (this.mpp - m); this.z += dy * (this.mpp - m); this.mpp = m; this.soon(); }
  fit(m) { return clamp(m, 0.25, Math.max(12288 / Math.max(1, Math.min(this.big.clientWidth, this.big.clientHeight)), 2)); }
  // ---- the pin and what it stands on
  drop(x, z) {
    if (x === null || Math.abs(x) > 5900 || Math.abs(z) > 5900) { this.pin = null; this.card.hidden = true; if (this.open) this.draw(); return; }
    let name = null, best = 16 * this.mpp; for (const [n, a, b, m] of SPOTS) { const d = Math.hypot(a - x, b - z); if (this.mpp < m && m < 50 && d < best) { best = d; name = n; } } if (name) { const s = SPOTS.find((q) => q[0] === name); x = s[1]; z = s[2]; }
    else { best = Math.max(14, 9 * this.mpp); for (const s of this.data?.streets || []) for (let i = 0; i < s[2].length - 1; i++) { const [a, b] = s[2][i], [c, d] = s[2][i + 1], t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), 0, 1), D = Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t); if (D < best) { best = D; name = s[0]; } } }
    this.pin = { x, z, name }; $('#pinname').textContent = name || 'No name here'; this.far(); this.card.hidden = false; this.draw();
  }
  far() { const w = this.where(), f = Math.hypot(w.x - this.pin.x, w.z - this.pin.z); $('#pinfar').textContent = f < 20 ? 'You are here' : (f < 950 ? Math.round(f / 10) * 10 + ' m' : (f / 1000).toFixed(1) + ' km') + ' from you'; }
  // ---- drawing
  photo(g, w, h, x, z, m) {
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; const put = (k, x0, z0, s) => { const t = this.tile(k); if (!t.ok) return; const a = Math.floor((x0 - x) / m + w / 2), b = Math.floor((z0 - z) / m + h / 2); g.drawImage(t, a, b, Math.ceil((x0 + s - x) / m + w / 2) - a, Math.ceil((z0 + s - z) / m + h / 2) - b); };
    const each = (s, f) => { const n = 12288 / s, i0 = Math.max(0, Math.floor((x - (w / 2) * m + 6144) / s)), i1 = Math.min(n - 1, Math.floor((x + (w / 2) * m + 6144) / s)), j0 = Math.max(0, Math.floor((z - (h / 2) * m + 6144) / s)), j1 = Math.min(n - 1, Math.floor((z + (h / 2) * m + 6144) / s)); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(i, j); };
    put('0', -6144, -6144, 12288); const d = this.dpr; if (m / d < 6) each(2048, (i, j) => put(`1_${i}_${j}`, i * 2048 - 6144, j * 2048 - 6144, 2048)); if (m / d < 1.7) each(768, (i, j) => this.fine.has(i + '_' + j) && put(`2_${i}_${j}`, i * 768 - 6144, j * 768 - 6144, 768));
  }
  you(g, X, Y, yaw, s = 1) { g.save(); g.translate(X, Y); g.rotate(-yaw); g.scale(s, s); const f = g.createLinearGradient(0, 0, 0, -46); f.addColorStop(0, '#f0b94ecc'); f.addColorStop(1, '#f0b94e00'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 46, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.fill(); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 5); g.lineTo(-8, 9); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#33290f'; g.stroke(); g.fillStyle = '#ffcf6b'; g.fill(); g.restore(); }
  setup(c) { this.dpr = Math.min(devicePixelRatio || 1, 2); const w = c.clientWidth, h = c.clientHeight, W = Math.round(w * this.dpr), H = Math.round(h * this.dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = '#25231f'; g.fillRect(0, 0, w, h); return [g, w, h]; }
  corner() { // the small map, redrawn only when something moved
    if (this.open || !this.mini.clientWidth) return; const o = this.where(), m = clamp(1.1 + Math.max(0, o.up - 4) * 0.035, 1.1, 9), k = [o.x / m, o.z / m, o.yaw * 40, m * 20, devicePixelRatio].map(Math.round).join(); if (k === this.key) return; this.key = k;
    const [g, w, h] = this.setup(this.mini); this.photo(g, w, h, o.x, o.z, m); for (const a of this.animals()) { g.beginPath(); g.arc((a.x - o.x) / m + w / 2, (a.z - o.z) / m + h / 2, 3.2, 0, 7); g.fillStyle = DOT[a.id]; g.strokeStyle = '#33290f'; g.lineWidth = 1.5; g.fill(); g.stroke(); } this.you(g, w / 2, h / 2, o.yaw, 0.85);
    g.font = `700 12px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 3.5; g.strokeStyle = '#221f1acc'; g.fillStyle = '#fbf3df'; g.strokeText('N', w / 2, 15); g.fillText('N', w / 2, 15);
  }
  draw() {
    const [g, w, h] = this.setup(this.big), m = (this.mpp = this.fit(this.mpp)); this.x = clamp(this.x, -6000, 6000); this.z = clamp(this.z, -6000, 6000); const S = (x, z) => [(x - this.x) / m + w / 2, (z - this.z) / m + h / 2]; this.photo(g, w, h, this.x, this.z, m);
    if (m < 5) { g.save(); g.setLineDash([1, 7]); g.lineCap = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#ffcf6b'; g.beginPath(); this.paths.forEach((P) => P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...S(...p)))); g.stroke(); g.restore(); } // the walk down to the casa
    const taken = [], free = (x, y, a, b) => { const r = [x - a / 2 - 4, y - b / 2 - 3, x + a / 2 + 4, y + b / 2 + 3]; if (taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) return false; taken.push(r); return true; };
    const text = (t, x, y, col) => { g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#1b1916d9'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }; g.textAlign = 'center'; g.textBaseline = 'middle'; const o = this.where(), me = S(o.x, o.z); taken.push([me[0] - 14, me[1] - 14, me[0] + 14, me[1] + 14]);
    if (this.names) {
      for (const [n, x, z, lim] of SPOTS) { if (m >= lim || (lim >= 50 && m < 4)) continue; const [X, Y] = S(x, z); if (X < -80 || Y < -20 || X > w + 80 || Y > h + 20) continue; const town = lim >= 50; g.font = `600 ${town ? 20 : 14}px ${FONT}`; const W = g.measureText(n).width, at = (town ? [[0, 0]] : [[0, -15], [0, 17], [W / 2 + 12, 0], [-W / 2 - 12, 0], [0, -27], [0, 30]]).find(([a, b]) => free(X + a, Y + b, W, 17)); if (!at) continue; if (!town) { taken.push([X - 6, Y - 6, X + 6, Y + 6]); g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fillStyle = '#f0b94e'; g.strokeStyle = '#1b1916'; g.lineWidth = 2; g.stroke(); g.fill(); } text(n, X + at[0], Y + at[1], '#ffe9b8'); }
      const show = [6, 3.2, 2, 1.3], last = new Map(); // streets, along their own line, where there is room for the name
      for (const s of this.data?.streets || []) { if (m > show[s[1]]) continue; g.font = `500 ${s[1] < 2 ? 13 : 12}px ${FONT}`; const W = g.measureText(s[0]).width, need = W * m; if (s.len * 1.05 < need) continue;
        const gap = 420 * m, n = Math.max(1, Math.floor(s.len / Math.max(gap, need))); for (let i = 0; i < n; i++) { const u = (s.len * (i + 0.5)) / n, A = point(s[2], Math.max(0, u - need / 2)), B = point(s[2], Math.min(s.len, u + need / 2)), C = point(s[2], u), [X, Y] = S(...C); if (X < 0 || Y < 0 || X > w || Y > h) continue; if (Math.hypot(B[0] - A[0], B[1] - A[1]) < need * 0.86 && s.len > need * 1.2) continue; if (Math.hypot((A[0] + B[0]) / 2 - C[0], (A[1] + B[1]) / 2 - C[1]) > 9 * m) continue; const L = last.get(s[0]); if (L && L.some((q) => Math.hypot(q[0] - X, q[1] - Y) < 260)) continue;
          let a = Math.atan2(B[1] - A[1], B[0] - A[0]); if (a > Math.PI / 2 || a <= -Math.PI / 2) a += Math.PI; const c = Math.cos(a), q = Math.sin(a), k = Math.max(1, Math.round(W / 16)), R = []; let ok = true; for (let j = 0; j <= k; j++) { const t = (j / k - 0.5) * W, r = [X + c * t - 8, Y + q * t - 8, X + c * t + 8, Y + q * t + 8]; if (taken.some((e) => r[0] < e[2] && r[2] > e[0] && r[1] < e[3] && r[3] > e[1])) { ok = false; break; } R.push(r); } if (!ok) continue; taken.push(...R); last.set(s[0], [...(L || []), [X, Y]]); g.save(); g.translate(X, Y); g.rotate(a); text(s[0], 0, 0, '#ffffff'); g.restore(); } }
    }
    if (m < 2.5) for (const a of this.animals()) { const [X, Y] = S(a.x, a.z); g.beginPath(); g.arc(X, Y, 5, 0, 7); g.fillStyle = DOT[a.id]; g.strokeStyle = '#1b1916'; g.lineWidth = 2; g.stroke(); g.fill(); if (m < 0.6) { g.font = `500 12px ${FONT}`; text(a.name, X, Y + 14, '#fff'); } }
    this.you(g, ...me, o.yaw);
    if (this.pin) { const [X, Y] = S(this.pin.x, this.pin.z); g.beginPath(); g.moveTo(X, Y); g.bezierCurveTo(X - 4, Y - 12, X - 12, Y - 16, X - 12, Y - 25); g.arc(X, Y - 25, 12, Math.PI, 0); g.bezierCurveTo(X + 12, Y - 16, X + 4, Y - 12, X, Y); g.fillStyle = '#d8432e'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.fill(); g.stroke(); g.beginPath(); g.arc(X, Y - 25, 4, 0, 7); g.fillStyle = '#fff'; g.fill(); }
    let L = 5000; for (const v of [10, 20, 50, 100, 200, 500, 1000, 2000]) if (v / m > 70) { L = v; break; } $('#mapscale i').style.width = L / m + 'px'; $('#mapscale span').textContent = L < 1000 ? L + ' m' : L / 1000 + ' km';
  }
}
function point(P, u) { for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], q = Math.hypot(c - a, d - b); if (u <= q) return [a + ((c - a) * u) / (q || 1), b + ((d - b) * u) / (q || 1)]; u -= q; } return P[P.length - 1]; }
