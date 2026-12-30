// Çizim harita: rota animasyonla çizilir; sürüklenir, iki parmakla yakınlaşır.
const NODES = [[-10, 276], [121, 254], [235, 234], [274, 230], [140, 415], [301, 388], [412, 368], [-10, 440], [147, 470], [313, 470]];
const EDGES = [[0, 1], [1, 2], [2, 3], [1, 4], [3, 5], [4, 5], [5, 6], [7, 4], [4, 8], [5, 9]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function snap(o) {
  let best, d = Infinity;
  for (const e of EDGES) {
    const [a, b] = e.map((n) => NODES[n]), dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((o[0] - a[0]) * dx + (o[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    const p = [a[0] + dx * t, a[1] + dy * t];
    if (dist(p, o) < d) { d = dist(p, o); best = { p, e }; }
  }
  return best;
}

/** İki durağı sokakları izleyerek bağlar. */
function walk(from, to) {
  const s = snap(from), t = snap(to);
  if (s.e === t.e) return [from, s.p, t.p, to];
  let len = Infinity, best = [];
  const go = (node, path, l) => {
    if (l >= len) return;
    if (t.e.includes(node) && l + dist(NODES[node], t.p) < len) { len = l + dist(NODES[node], t.p); best = path.map((n) => NODES[n]); }
    for (const [a, b] of EDGES) {
      const next = a === node ? b : b === node ? a : -1;
      if (next >= 0 && !path.includes(next)) go(next, [...path, next], l + dist(NODES[node], NODES[next]));
    }
  };
  for (const n of s.e) go(n, [n], dist(NODES[n], s.p));
  return [from, s.p, ...best, t.p, to];
}

function sceneFor(stops) {
  const path = stops.length === 1 ? [stops[0].pos] : [];
  for (let i = 1; i < stops.length; i++) path.push(...walk(stops[i - 1].pos, stops[i].pos));
  return { img: 'map_create', x: 0, y: 234, w: 402, h: 231, path, pins: stops.map((s) => s.pos) };
}

// Harita sekmesi: açılışta tasarımdaki yakınlık görünür, uzaklaşınca çevredeki sokaklar da gelir.
const WORLD = { x: -300, y: -190, w: 1002, h: 1200 };
function worldScene(s) {
  // Oluşturma ekranındaki harita, büyük haritanın 183.4 birim yukarı kaydırılmış parçasıdır.
  const down = (p) => [p[0], p[1] + 183.4], own = s.img === 'map_create';
  const pins = own ? s.pins.map(down) : s.pins;
  // Duraklar yoldaki noktayla aynı nesne olsun ki çizgi onlara varınca belirsinler.
  const path = (own ? s.path.map(down) : s.path).map((p) => pins.find((q) => q[0] === p[0] && q[1] === p[1]) || p);
  return { img: 'map_world', x: 0, y: 170, w: 402, h: 478, world: WORLD, path, pins };
}

class RouteMap {
  constructor(host, { still = false, onPin } = {}) {
    Object.assign(this, { host, still, onPin, z: 1, tx: 0, ty: 0, sel: 0 });
    host.classList.add('rmap');
    if (still) host.classList.add('still');
    this.box = host.appendChild(document.createElement('div'));
    new ResizeObserver(() => this.fit()).observe(host);
    if (!still) this.gestures();
    host.addEventListener('click', (e) => {
      const pin = e.target.closest('.pin');
      if (pin && !this.moved) this.onPin?.(+pin.dataset.i);
    });
  }

  show(scene, sel = 0) {
    this.scene = scene;
    this.sel = sel;
    const { path, pins, x, y, w, h } = scene, a = scene.world || scene;
    this.fitted = false;
    const at = [0];
    path.forEach((p, i) => i && at.push(at[i - 1] + dist(p, path[i - 1])));
    const total = at.at(-1) || 1;
    let from = 0;
    this.box.innerHTML = `<img src="${mapImg(scene.img)}" data-map="${scene.img}" alt="" style="left:${(a.x - x) / w * 100}%;top:${(a.y - y) / h * 100}%;width:${a.w / w * 100}%;height:${a.h / h * 100}%">
      ${path.length > 1 ? `<svg viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none"><path pathLength="1" d="M${path.map((p) => p.join(' ')).join('L')}"/></svg>` : ''}
      ${pins.map((p, i) => {
        const k = Math.max(0, path.indexOf(p, from));
        from = k;
        return `<button class="pin${i === sel ? ' on' : ''}" data-i="${i}" aria-label="${L('Durak no')} ${i + 1}" style="left:${(p[0] - x) / w * 100}%;top:${(p[1] - y) / h * 100}%;animation-delay:${Math.round(at[k] / total * 1350)}ms"><span>${i + 1}</span></button>`;
      }).join('')}`;
    this.fit();
  }

  select(i) {
    this.sel = i;
    this.box.querySelectorAll('.pin').forEach((p, n) => p.classList.toggle('on', n === i));
    if (!this.still && this.scene.pins[i]) this.reveal(i);
  }

  fit() {
    const W = this.host.clientWidth, H = this.host.clientHeight;
    if (!W || !H || !this.scene) return;
    const f = Math.max(W / this.scene.w, H / this.scene.h);
    const a = this.scene.world || this.scene, dx = (W - this.W) / 2, dy = (H - this.H) / 2;
    Object.assign(this, { W, H, w: this.scene.w * f, h: this.scene.h * f });
    this.area = { x: (a.x - this.scene.x) * f, y: (a.y - this.scene.y) * f, w: a.w * f, h: a.h * f };
    this.min = Math.min(1, Math.max(W / this.area.w, H / this.area.h));
    this.box.style.width = `${this.w}px`;
    this.box.style.height = `${this.h}px`;
    // Safari'nin çubukları açılıp kapanınca kullanıcının yakınlığı bozulmasın.
    if (this.fitted) this.move(this.tx + dx, this.ty + dy, this.z);
    else { this.fitted = true; this.center(false); if (!this.still) this.reveal(this.sel); }
  }

  center(glide = true) {
    if (!this.fitted) return;
    const { x, y, w, h, pins, world } = this.scene;
    let c = [this.w / 2, this.h / 2];
    // Kenarda kalan durak varsa aynı yakınlıkta rotanın ortasına kay.
    const p = pins.map((q) => [(q[0] - x) / w * this.w, (q[1] - y) / h * this.h]);
    [this.W, this.H].forEach((size, i) => {
      const v = p.map((q) => q[i]), lo = Math.min(...v), hi = Math.max(...v);
      if (world && (lo - c[i] < 32 - size / 2 || hi - c[i] > size / 2 - 32)) c[i] = (lo + hi) / 2;
    });
    this.move(this.W / 2 - c[0], this.H / 2 - c[1], 1, glide);
  }

  move(tx, ty, z, glide = false) {
    const a = this.area;
    this.z = clamp(z, this.min, 4);
    this.tx = clamp(tx, this.W - (a.x + a.w) * this.z, -a.x * this.z);
    this.ty = clamp(ty, this.H - (a.y + a.h) * this.z, -a.y * this.z);
    this.box.style.setProperty('--k', Math.max(1, .8 / this.z).toFixed(3)); // uzaklaşınca duraklar okunur kalsın
    this.box.classList.toggle('glide', glide);
    this.box.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.z})`;
  }

  reveal(i) {
    const { x, y, w, h, pins } = this.scene;
    const px = (pins[i][0] - x) / w * this.w * this.z, py = (pins[i][1] - y) / h * this.h * this.z;
    const sx = px + this.tx, sy = py + this.ty;
    if (sx < 30 || sy < 30 || sx > this.W - 30 || sy > this.H - 30) this.move(this.W / 2 - px, this.H / 2 - py, this.z, true);
  }

  gestures() {
    const pts = new Map();
    let last;
    const read = () => {
      const p = [...pts.values()], r = this.host.getBoundingClientRect();
      const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
      return { x: c[0] - r.left, y: c[1] - r.top, d: p.length > 1 ? dist(p[0], p[1]) : 0 };
    };
    this.host.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.locate, .results')) return;
      if (!pts.size) this.moved = false;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      last = read();
      this.start = [e.clientX, e.clientY];
    });
    addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (!this.moved && pts.size < 2 && dist(this.start, [e.clientX, e.clientY]) < 6) return;
      this.moved = true;
      const now = read(), z = last.d && now.d ? clamp(this.z * now.d / last.d, this.min, 4) : this.z, k = z / this.z;
      this.move(now.x - (last.x - this.tx) * k, now.y - (last.y - this.ty) * k, z);
      last = now;
    });
    const end = (e) => { if (pts.delete(e.pointerId) && pts.size) last = read(); };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    this.host.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = this.host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const z = clamp(this.z * Math.exp(-e.deltaY / 400), this.min, 4), k = z / this.z;
      this.move(x - (x - this.tx) * k, y - (y - this.ty) * k, z);
    }, { passive: false });
  }
}
