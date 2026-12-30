'use strict';
const app = document.getElementById('app');
const $ = (s, r = app) => r.querySelector(s), $$ = (s, r = app) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const two = (n) => String(n).padStart(2, '0');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const icon = (n, w = '', h = '') => `<span class="i" style="${w && `width:${w}px;`}${h && `height:${h}px`}">${ICONS[n]}</span>`;
const src = (p, small) => (p.startsWith('data:') ? p : `img/${p}${small ? '-s' : ''}.jpg`);
const img = (p, small, attr = '') => `<img src="${src(p, small)}" alt="" decoding="async" ${attr}>`;
const L = (s) => (S.lang === 'en' ? EN[s] ?? s : s);
const cnt = (n, unit) => `${n} ${L(S.lang === 'en' && n === 1 && EN[`${unit}1`] ? `${unit}1` : unit)}`;
const loc = (x) => (S.lang === 'en' ? { ...x, ...EN_DATA[x.id], price: L(x.price) } : x);
const place = (id) => loc(PLACES.find((p) => p.id === id));
const label = (p) => p.label || p.name;

/* ---------- Durum: seçimler telefonda saklanır ---------- */
const KEY = 'rota_html_v1';
const S = {
  onboarded: false, lang: 'tr', look: 'light', notifications: true, name: 'Efe', interests: ['Sanat', 'Kültür&Tarih'], budget: 2, duration: 1,
  routes: ['sanat', 'yavasla'], places: ['omm', 'eldem', 'porsuk', 'sazova', 'kentpark', 'evler'],
  history: ['sanat', 'yavasla', 'pazar'], liked: [], comments: {}, mine: [],
};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* bozuk kayıt: varsayılanlarla devam */ }

function save() {
  dirty = new Set(['explore', 'community', 'profile']);
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; }
}
const toggle = (list, x) => { const i = list.indexOf(x); i < 0 ? list.push(x) : list.splice(i, 1); return i < 0; };

function mineToRoute(m, i) {
  const stops = m.stops.map(place);
  return { ...m, no: ROUTES.length + i + 1, theme: m.themes.map(L).join('&'), filter: '', interests: m.themes, summary: m.story, cover: m.photo,
    hours: Math.ceil(stops.reduce((a, s) => a + s.minutes, 0) / 60), price: L('Sana bağlı'), budget: 1, scene: sceneFor(stops) };
}
const allRoutes = () => [...ROUTES.map(loc), ...S.mine.map(mineToRoute)];
const route = (id) => allRoutes().find((r) => r.id === id) || loc(ROUTES[0]);
const shared = (r) => r.interests.filter((x) => S.interests.includes(x)).length;

function recommended() {
  const score = (r) => shared(r) * 4 + 2 - Math.abs(r.budget - S.budget) + ((S.duration === 0 ? r.hours <= 3 : r.hours >= 4) ? 2 : 0);
  return ROUTES.map(loc).sort((a, b) => score(b) - score(a) || a.no - b.no);
}
function feed(mode) {
  const list = [...POSTS.map(loc), ...S.mine.filter((m) => m.public).map((m) => ({ id: m.id, author: S.name, route: m.id, text: m.story, likes: 0, comments: 0, date: m.date }))];
  const newest = (a, b) => b.date.localeCompare(a.date);
  return list.sort([(a, b) => shared(route(b.route)) - shared(route(a.route)) || newest(a, b), (a, b) => b.likes - a.likes, newest][mode]);
}

/* ---------- Açık / koyu görünüm ---------- */
const LOOKS = [['light', 'Açık'], ['dark', 'Koyu'], ['auto', 'Telefona göre']];
const phoneDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => S.look === 'dark' || (S.look === 'auto' && phoneDark.matches);
const mapImg = (name) => `img/${name}${isDark() ? '-dark' : ''}.svg`;
function applyLook() {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = isDark() ? '#11131F' : '#FFFFFF';
  $$('.rmap > div > img').forEach((m) => { m.src = mapImg(m.dataset.map); });
}
phoneDark.addEventListener('change', applyLook);

/* ---------- Gezinme: her sayfa ve panel tarayıcı geçmişinde bir adımdır ---------- */
const layers = [];
let waiting = null;
history.replaceState({ d: 0 }, '');

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

function push(node, { enter = 'a-in', leave = 'a-out', refresh, sheet = false, hero } = {}) {
  document.activeElement?.blur();
  const under = layers.filter((l) => !l.sheet).at(-1)?.node || $('.shell');
  app.append(node);
  layers.push({ node, leave, refresh, sheet });
  history.pushState({ d: layers.length }, '');
  if (sheet) return node;
  const target = hero && $('.hero', node);
  node.classList.add(target ? 'a-fade' : enter);
  if (target) {
    // Karttaki fotoğraf, detay ekranındaki yerine büyüyerek gider.
    const a = hero.getBoundingClientRect(), b = target.getBoundingClientRect();
    target.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: 'none' }],
      { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
  // Altta kalan sayfa çizilmesin.
  setTimeout(() => { node.classList.remove('a-in', 'a-up', 'a-fade'); if (node.isConnected && layers.some((l) => l.node === node)) under?.classList.add('off'); }, 520);
  return node;
}

function drop(count, quick) {
  const gone = layers.splice(layers.length - count, count);
  const top = layers.filter((l) => !l.sheet).at(-1);
  (top?.node || $('.shell'))?.classList.remove('off');
  gone.forEach((l, i) => {
    if (i < gone.length - 1 || quick) return l.node.remove();
    l.node.classList.add(l.sheet ? 'bye' : l.leave);
    l.node.inert = true;
    setTimeout(() => l.node.remove(), 300);
  });
  layers.at(-1)?.refresh?.();
  if (!layers.length && $('.shell')) showTab(tab);
}
addEventListener('popstate', (e) => {
  const d = e.state?.d ?? 0;
  if (d < layers.length) drop(layers.length - d);
  else if (d > layers.length) history.go(layers.length - d);
  waiting?.(); waiting = null;
});
const back = (n = 1) => (n < 1 ? Promise.resolve() : new Promise((r) => { waiting = r; history.go(-n); }));
const home = () => back(layers.length);

function sheet(title, body, refresh) {
  title = L(title);
  const node = el(`<section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><i data-a="back"></i><div><h2>${esc(title)}</h2><div class="scroll"></div></div></section>`);
  const box = $('.scroll', node), draw = () => { box.innerHTML = body(); refresh?.(box); };
  draw();
  push(node, { sheet: true });
  node.redraw = draw;
  // Aşağı çekince kapanır.
  const card = node.lastElementChild;
  let y0 = null, dy = 0;
  card.addEventListener('touchstart', (e) => { y0 = box.scrollTop > 0 && box.contains(e.target) ? null : e.touches[0].clientY; dy = 0; }, { passive: true });
  card.addEventListener('touchmove', (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); card.style.translate = `0 ${dy}px`; }, { passive: true });
  card.addEventListener('touchend', () => { if (y0 === null) return; if (dy > 90) back(); else { card.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' }); card.style.translate = ''; } y0 = null; });
  return node;
}
const redraw = () => layers.at(-1)?.node.redraw?.();

function toast(text) {
  $('.toast')?.remove();
  const t = el(`<div class="toast" role="status">${esc(L(text))}</div>`);
  app.append(t);
  setTimeout(() => t.remove(), 2200);
}

/* ---------- Ortak parçalar ---------- */
const big = (text, act, arrow = true, off = false) => `<button class="big${arrow ? '' : ' mid'}" data-a="${act}" ${off ? 'disabled' : ''}><span>${text}</span>${arrow ? icon('arrow_big', 41, 29) : ''}</button>`;
const pill = (text, act, off) => `<button class="pillb" data-a="${act}" ${off ? 'disabled' : ''}>${icon('send', 13, 15)}${text}</button>`;
const backArrow = () => `<button class="ib" data-a="back" aria-label="${L('Geri')}" style="margin-left:12px">${icon('back', 20, 18)}</button>`;
const steps = (n, on) => `<div class="steps" role="img" aria-label="${L('Adım')} ${on + 1} / ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i === on ? 'on' : ''}"></i>`).join('')}</div>`;
const mark = (kind, id, cls = 'ib') => { const on = S[kind].includes(id); return `<button class="${cls} mark${on ? ' on' : ''}" data-a="mark" data-kind="${kind}" data-id="${id}" aria-label="${L('Kaydet')}" aria-pressed="${on}"><span>${icon('save')}</span></button>`; };
const meta = (r) => `<div class="row"><span class="meta">${icon('clock', 20)}${cnt(r.hours, 'Saat')}</span><span class="meta">${icon('pin', 17)}${cnt(r.stops.length, 'Durak')}</span></div>`;
const facts = (list, size, cls) => `<div class="facts">${list.map(([i, t]) => `<div class="${cls}">${icon(i, '', size)}${esc(t)}</div>`).join('')}</div>`;
const card = (r, n) => `<article class="card e" style="--n:${n};margin-bottom:28px">
  <button data-a="route" data-id="${r.id}" aria-label="${esc(r.title)}: ${L('Rotayı aç')}" style="display:block;width:100%">${img(r.photo, 0, 'data-hero style="width:100%;height:200px"')}</button>
  <div class="row" style="align-items:flex-end;padding:6px 14px 10px 15px">
    <button class="grow" data-a="route" data-id="${r.id}"><span class="f14 or">${esc(r.theme)}</span><h3 class="f24 medium" style="margin-bottom:9px">${esc(r.title)}</h3>${meta(r)}</button>
    <div>${mark('routes', r.id)}<button class="ib" style="height:36px" data-a="route" data-id="${r.id}" aria-label="${L('Rotayı aç')}">${icon('arrow_ne', 20, 20)}</button></div>
  </div></article>`;

const bubbles = () => {
  const w = { Sanat: 107, 'Kültür&Tarih': 152, Gastronomi: 150, 'Doğa': 109, 'Eğlence': 121, 'Fotoğraf': 138 };
  return `<div class="bubbles">${INTERESTS.map((t) => { const on = S.interests.includes(t); return `<button data-a="interest" data-v="${esc(t)}" class="${on ? 'on' : ''}" aria-pressed="${on}" style="width:${w[t]}px">${esc(L(t))}</button>`; }).join('')}</div>`;
};
const budgets = () => BUDGETS.map(([t, s], i) => `<button class="opt b e${S.budget === i ? ' on' : ''}" style="--n:${i + 2}" data-a="budget" data-v="${i}" aria-pressed="${S.budget === i}"><span class="grow demi">${L(t)}<small class="book">${L(s)}</small></span><u></u></button>`).join('');
const durations = () => DURATIONS.map(([t, s, ic], i) => `<button class="opt e${S.duration === i ? ' on' : ''}" style="--n:${i + 2}" data-a="duration" data-v="${i}" aria-pressed="${S.duration === i}">${icon(ic)}<span>${L(t)}<small>${L(s)}</small></span></button>`).join('');

/* ---------- Açılış ve sorular ---------- */
let step = 0, timer;

function root(node, cls = 'a-fade') {
  const old = [...app.children];
  app.append(node);
  node.classList.add(cls);
  old.forEach((o) => { o.inert = true; setTimeout(() => o.remove(), 480); });
  setTimeout(() => node.classList.remove(cls), 520);
}

/** Logodaki ok, R harfinin içinden çıkıp kıvrılarak yerine gelir. */
function logoArrow(box) {
  const art = ICONS.logo_arrow.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const done = () => box.insertAdjacentHTML('beforeend', icon('logo_arrow'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  // Harflerin arkasında durur: ucu, R'nin çizgisinin altından görünmeye başlar.
  box.insertAdjacentHTML('afterbegin', `<svg viewBox="118 292 166 155" aria-hidden="true"><defs>
    <mask id="tail" maskUnits="userSpaceOnUse" x="118" y="292" width="166" height="155"><path d="M165 319C157 321.5 146 327 132 338.1C127.5 342.8 125.6 347.5 126.2 351.5C127.2 359 134.5 364.7 145.3 364.7" fill="none" stroke="#fff" stroke-width="11.5"/></mask>
    <clipPath id="head"><path d="M145.1 350h20v30h-20z"/></clipPath><clipPath id="body"><path d="M118 292h27.4v155H118zM145 292h30v50h-30z"/></clipPath></defs>
    <g mask="url(#tail)"><g clip-path="url(#body)">${art}</g></g><g class="tip"><g transform="translate(-145.3 -364.7)"><g clip-path="url(#head)">${art}</g></g></g></svg>`);
  const svg = box.firstElementChild, line = $('mask path', svg), tip = $('.tip', svg), len = line.getTotalLength();
  line.style.strokeDasharray = `${len} ${len + 9}`;
  let t0;
  const frame = (now) => {
    t0 ??= now + 450;
    const t = clamp((now - t0) / 950, 0, 1), k = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, at = len * k;
    const p = line.getPointAtLength(at), a = line.getPointAtLength(Math.max(0, at - 1.5)), b = line.getPointAtLength(Math.min(len, at + 1.5));
    line.style.strokeDashoffset = len - at;
    tip.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI * (1 - k ** 8)}) scale(${.35 + .65 * Math.min(1, k * 1.15)})`);
    tip.style.visibility = t > 0 ? '' : 'hidden';
    if (t < 1) return requestAnimationFrame(frame);
    done();
    svg.remove();
  };
  requestAnimationFrame(frame);
}

async function splash() {
  app.append(el(`<div class="page splash" role="img" aria-label="ROTA"><div class="logo">${icon('logo_base')}</div></div>`));
  logoArrow($('.logo'));
  await Promise.all([wait(2000), document.fonts.ready]);
  // iPhone saat çubuğunun rengini açılış ekranından hatırlamasın: rengi yeniden bildir.
  setTimeout(() => { $('meta[name=theme-color]', document).content = isDark() ? '#12141F' : '#FEFEFE'; }, 500);
  setTimeout(applyLook, 700);
  S.onboarded ? shell() : welcome();
}

function welcome() {
  root(el(`<div class="page"><button class="welcome" data-a="ask">
    <span class="wipe">${icon('arrow_curl', 82, 48)}</span>
    <h1 class="display e" style="--n:5;margin-top:26px">${L('Her Rota,\nBaşka Bir Hikaye')}</h1>
    <span class="f18 medium g5 e" style="--n:9;margin-top:5px">${L('Eskişehir’i kendi rotanda keşfet')}</span></button></div>`));
  clearTimeout(timer);
  timer = setTimeout(ask, 5500);
}

function ask() {
  clearTimeout(timer);
  step = 0;
  const q = (title, sub, body, extra = '') => `<div class="scroll"><div class="q">${extra}<h1 class="display e">${L(title)}</h1><p class="e" style="--n:1">${L(sub)}</p>${body}</div></div>`;
  root(el(`<div class="page ask"><div style="height:48px"><button class="ib" data-a="askback" aria-label="${L('Geri')}" style="margin-left:12px">${icon('back', 20, 18)}</button></div>${steps(3, 0)}
    <div class="track">
      ${q('Nasıl bir gün\ngeçirmek\nistersin?', 'İlgi alanlarını seç, sana uygun rotaları\nbirlikte keşfedelim.', `<div class="e" style="--n:3">${bubbles()}</div><div class="f18 demi g5 e count" style="--n:5" role="status"></div>`, `<span class="s">${icon('arrow_s')}</span>`)}
      ${q('Bugünün\nbütçesi ne?', 'Sana uygun bir rota oluşturalım.', `<div style="margin-top:46px">${budgets()}</div>`)}
      ${q('Keşfe ne kadar\nvaktin var?', 'Zamanına uygun bir rota oluşturalım.', `<div style="margin:28px 11px 0">${durations()}</div>`)}
    </div><div class="foot">${big(L('Devam Et'), 'asknext')}</div></div>`));
  syncAsk();
}

function syncAsk() {
  const p = $$('.ask').at(-1);
  if (!p) return;
  $('.track', p).style.transform = `translateX(${-step * 100 / 3}%)`;
  $$('.track > .scroll', p).forEach((s, i) => { s.inert = i !== step; });
  $$('.steps i', p).forEach((b, i) => b.classList.toggle('on', i === step));
  $('.steps', p).setAttribute('aria-label', `${L('Adım')} ${step + 1} / 3`);
  $('.count', p).textContent = S.interests.length ? cnt(S.interests.length, 'ilgi alanı seçildi') : L('En az bir ilgi alanı seç');
  $('.foot', p).innerHTML = step < 2 ? big(L('Devam Et'), 'asknext', true, step === 0 && !S.interests.length) : big(L('Rotamı Oluştur'), 'asknext', false);
}

/* ---------- Ana sekmeler ---------- */
const TABS = ['explore', 'map', 'community', 'profile'];
let tab = 'explore', dirty = new Set(), mode = 0;
let map, mapId = 'sanat', mapStop = 0, filter = 'Tümü';

function shell(start = 'explore') {
  const item = (id, ic, t) => `<button data-a="tab" data-v="${id}">${icon(ic)}${L(t)}</button>`;
  tab = start;
  map = null;
  document.documentElement.lang = S.lang;
  root(el(`<main class="page shell">${TABS.map((t) => `<section class="tab" id="t-${t}"></section>`).join('')}
    <nav aria-label="${L('Ana menü')}">${item('explore', 'nav_explore', 'Keşfet')}${item('map', 'nav_map', 'Harita')}<button class="new" data-a="create" aria-label="${L('Rota oluştur')}"><span>${ICONS.plus}</span></button>${item('community', 'nav_people', 'Topluluk')}${item('profile', 'nav_person', 'Profil')}</nav></main>`));
  dirty = new Set(TABS);
  showTab(start);
  // Sonraki ekranların fotoğrafları boş anda hazırlanır.
  setTimeout(() => ROUTES.forEach((r) => [r.photo, r.cover].forEach((p) => { new Image().src = src(p); })), 900);
}

function showTab(id) {
  tab = id;
  const box = $(`#t-${id}`);
  if (id === 'map') { map ? syncMap() : mapView(box); }
  else if (dirty.has(id)) {
    const top = $('.scroll', box)?.scrollTop, first = !box.innerHTML;
    box.innerHTML = { explore, community, profile }[id]();
    if (!first) { $$('.e, .wipe', box).forEach((n) => { n.style.animation = 'none'; }); $('.scroll', box).scrollTop = top; }
    dirty.delete(id);
  }
  $$('.tab').forEach((t) => { t.classList.toggle('on', t === box); t.inert = t !== box; });
  $$('nav [data-v]').forEach((b) => { const on = b.dataset.v === id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
}

function explore() {
  const [r, ...rest] = recommended();
  const tags = [DURATIONS[S.duration][0], BUDGETS[S.budget][0], ...INTERESTS.filter((x) => S.interests.includes(x))];
  return `<div class="scroll"><div style="padding:10px var(--pad) 0">
    <div class="f14">Eskişehir, Türkiye</div><h1 class="f24 medium" style="margin:14px 0 8px">${L('Keşfet')}</h1>
    <div class="wipe" style="margin:0 16px;aspect-ratio:308/32">${ICONS.wave}</div>
    <h2 class="f20 demi" style="margin:34px 0 18px">${L('Şehir seni bekliyor')}</h2><div class="f14 g3">${L('Bugün senin için hazırladığımız rotalar')}</div>
    <div class="hs tags">${tags.map((t) => `<span>${esc(L(t))}</span>`).join('')}</div>
    <button class="card e" data-a="route" data-id="${r.id}" style="--n:1"><div class="feat">${img(r.photo, 0, 'data-hero')}<div><span class="f18 light">${L('Rota')} ${two(r.no)}</span><h3 class="f20 medium">${esc(r.title)}</h3></div></div>
      <div style="padding:7px 24px 11px 15px"><div class="f12 light" style="margin-bottom:4px">${esc(r.summary)}</div><div class="row" style="justify-content:space-between">${meta(r)}${icon('arrow_ne', 20, 20)}</div></div></button>
    <div class="row" style="margin-top:8px"><h2 class="f20 medium grow">${L('Alternatif Rotalar')}</h2><button class="f12 or" data-a="all" style="padding:14px 0">${L('Tümünü gör')}</button></div>
    <div class="hs alts">${rest.map((a, i) => `<button class="e" style="--n:${i + 3}" data-a="route" data-id="${a.id}">${img(a.cover, 1, 'data-hero')}<div class="cut">${esc(a.title)}</div><span class="f10 g4">${cnt(a.hours, 'saat')} - ${cnt(a.stops.length, 'durak')}</span></button>`).join('')}</div>
    <button class="onmap" data-a="tab" data-v="map">${icon('map', 18, 17)}<span class="grow">${L('Rotalarını haritada gör')}</span>${icon('chevron_bold', 12, 16)}</button></div></div>`;
}

/* ---------- Harita ---------- */
function mapView(box) {
  box.innerHTML = `<div class="maphead"><label class="search">${icon('search', 20, 20)}<input type="search" enterkeyhint="search" autocomplete="off" placeholder="${L('Eskişehir’de bir yer ara')}" aria-label="${L('Eskişehir’de bir yer ara')}"><button class="ib" data-a="clear" aria-label="${L('Aramayı temizle')}" hidden>${icon('close', 18, 18)}</button></label>
    <div class="hs filters">${['Tümü', 'Sanat', 'Kültür', 'Doğa', 'Eğlence'].map((f) => `<button class="chip" data-a="filter" data-v="${f}">${L(f)}</button>`).join('')}</div></div>
    <div class="grow" id="map"><button class="locate" data-a="center" aria-label="${L('Haritayı ortala')}" style="z-index:1">${icon('navigate', 23, 23)}</button></div>
    <div class="nums"></div><div class="hs cards"></div><div style="flex:none;height:calc(84px + var(--bottom) * .6);background:var(--bg)"></div>`;
  map = new RouteMap($('#map'), { onPin: (i) => pickStop(i) });
  $('#map').prepend(map.box);
  $('.search input').addEventListener('input', results);
  let t;
  const cards = $('.cards');
  cards.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { const i = Math.round(cards.scrollLeft / cards.clientWidth); if (i !== mapStop && cards.clientWidth) pickStop(i, false); }, 90); }, { passive: true });
  syncMap();
}

function syncMap() {
  const r = route(mapId), key = `${r.id}:${r.no}`;
  if (filter !== 'Tümü' && filter !== r.filter) filter = 'Tümü';
  $$('.filters .chip').forEach((c) => { const on = c.dataset.v === filter; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
  if (map.key !== key) {
    map.key = key;
    $('.nums').innerHTML = r.stops.map((_, i) => `<button data-a="stopno" data-v="${i}" aria-label="${L('Durak no')} ${i + 1}"><span>${i + 1}</span></button>`).join('');
    $('.cards').innerHTML = r.stops.map(place).map((p, i) => `<div><button class="stopc" data-a="stop" data-id="${r.id}" data-v="${i}">${img(p.img, 1)}<span class="grow"><span class="f14">${S.lang === 'en' ? 'Stop' : 'Durak'} ${two(i + 1)} · ${esc(L(p.category))}</span><div class="f14 medium cut">${esc(p.name)}</div><div class="f10 cut">${routeOf(r)}</div></span></button></div>`).join('');
    $('.cards').scrollLeft = $('.cards').clientWidth * mapStop;
    map.show(worldScene(r.scene), mapStop); // kartlar yerleştikten sonra: haritanın yüksekliği belli olsun
  }
  pickStop(mapStop);
}

function pickStop(i, scroll = true) {
  mapStop = i;
  map.select(i);
  $$('.nums button').forEach((b, n) => b.classList.toggle('on', n === i));
  const c = $('.cards');
  if (scroll) c.scrollTo({ left: c.clientWidth * i, behavior: 'smooth' });
}

const routeOf = (r) => esc(S.lang === 'en' ? r.title : `${r.title} rotası`);

async function onMap(id, stop = 0) { mapId = id; mapStop = stop; map?.center(false); await home(); showTab('map'); }

const fold = (s) => s.toLocaleLowerCase('tr').replace(/[ışğüöç]/g, (c) => 'isguoc'['ışğüöç'.indexOf(c)]);
function results() {
  const text = $('.search input').value.trim(), q = fold(text);
  $('.search [data-a=clear]').hidden = !text;
  $('.results')?.remove();
  if (!q) return;
  const hits = allRoutes().flatMap((r) => r.stops.map(place).map((p, i) => ({ r, p, i }))).filter(({ r, p }) => fold(`${p.name} ${label(p)} ${r.title} ${PLACES.find((x) => x.id === p.id).name}`).includes(q));
  $('#map').append(el(`<div class="results" style="z-index:2">${hits.map(({ r, p, i }) => `<button data-a="hit" data-id="${r.id}" data-v="${i}">${icon('pin', 17, 20)}<span><span class="f14 medium">${esc(p.name)}</span><div class="f12 g5">${routeOf(r)}</div></span></button>`).join('') || `<div class="f16 g4 center" style="padding-top:80px">${L('Sonuç bulunamadı')}</div>`}</div>`));
}

/* ---------- Rota ve durak ---------- */
const topBar = (title, kind, id) => `<div class="bar"><button class="ib cb" data-a="back" aria-label="${L('Geri')}"><span>${icon('chevron_left', 11, 15)}</span></button><h1 class="f18 ${kind === 'routes' ? 'light' : 'medium'}">${title}</h1><span class="grow"></span><button class="ib cb" data-a="share" data-kind="${kind}" data-id="${id}" aria-label="${L('Paylaş')}"><span>${icon('share', 15, 15)}</span></button>${mark(kind, id, 'ib cb')}</div>`;

function openRoute(id, hero) {
  const r = route(id), e = (n) => `class="e" style="--n:${n}"`;
  push(el(`<div class="page">${topBar(`${L('ROTA')} ${two(r.no)}`, 'routes', r.id)}
    <div class="scroll" style="padding:4px var(--pad) 16px">${img(r.cover, 0, 'class="hero" style="height:189px"')}
    <div ${e(0)}><div class="f18 or" style="margin-top:18px">${esc(r.theme)}</div></div><h2 class="f24 medium e" style="--n:1">${esc(r.title)}</h2>
    <p class="f14 g5 e" style="--n:2;margin:4px 0 14px">${esc(r.story)}</p><div ${e(3)}>${facts([['clock_lg', cnt(r.hours, 'Saat')], ['pin_lg', cnt(r.stops.length, 'Durak')], ['wallet_lg', r.price]], 32, 'f14')}</div>
    <div class="row e" style="--n:4;margin-top:6px"><h3 class="f18 medium grow">${L('Keşif Planın')}</h3><button class="row f12 or" data-a="onmap" data-id="${r.id}" style="gap:4px;padding:12px 0">${icon('map_orange', 16, 15)}${L('Haritada gör')}</button></div>
    <ul class="plan">${r.stops.map(place).map((p, i) => `<li class="e" style="--n:${i + 5}"><button data-a="stop" data-id="${r.id}" data-v="${i}"><b>${i + 1}</b><span class="grow"><div class="f12 demi cut" style="padding-top:1px">${esc(label(p))}</div><span class="f8 g7">${p.minutes} ${L('dakika')}</span></span>${icon('chevron_bold', 11, 14)}</button></li>`).join('')}</ul></div>
    <div class="foot center">${pill(L('Keşfe Başla'), 'start').replace('data-a', `data-id="${r.id}" data-a`)}</div></div>`), { hero });
}

function openStop(id, i) {
  const r = route(id), p = place(r.stops[i]);
  // Önce durağın kendi fotoğrafı, sonra bulunduğu semtten kareler.
  const pics = [...new Set([p.img, ...(p.district === 'Tepebaşı' ? ['canal', 'river', 'park'] : ['odunpazari', 'street', 'houses'])])].slice(0, 3);
  const n = push(el(`<div class="page">${topBar(`${two(i + 1)}/${two(r.stops.length)} ${L('DURAK')}`, 'places', p.id)}
    <div class="scroll" style="padding:10px var(--pad) 12px"><div class="hs gal">${pics.map((x) => img(x)).join('')}</div><div class="dots">${pics.map((_, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</div>
    <div class="row e" style="margin-top:8px"><span class="f22 or grow">${esc(r.theme)}</span><button class="ib" data-a="onmap" data-id="${r.id}" data-v="${i}" aria-label="${L('Haritada göster')}">${icon('arrow_ne', 13, 13)}</button></div>
    <h2 class="f24 medium e" style="--n:1;margin:4px 0 2px">${esc(p.name)}</h2><div class="row f10 medium g6 e" style="--n:2;gap:2px;margin-bottom:8px">${icon('pin', 16, 19)}${esc(p.district)}, Eskişehir</div>
    <div class="e" style="--n:3">${facts([['clock_lg', `${p.minutes} ${L('dakika')}`], ['ticket', p.price], ['footsteps', L('Yürüyerek')]], 24, 'f10 medium g5')}</div>
    <h3 class="f24 medium e" style="--n:4;margin:16px 0 2px">${esc(S.lang === 'en' ? `About ${label(p)}` : `${label(p)} hakkında`)}</h3><p class="f12 e" style="--n:5">${esc(p.about)}</p>
    ${p.exhibition ? `<p class="f12 e" style="--n:6;margin:16px 0 2px">${L('Şu anki sergi')} “<span class="medium">${esc(p.exhibition)}</span>”</p><p class="f12 e" style="--n:7">${esc(p.exhibitionText)}</p>` : ''}</div>
    <div style="height:1px;margin:0 36px;background:var(--g70)"></div><div class="foot center">${pill(L('Yol Tarifi'), 'directions').replace('data-a', `data-id="${p.id}" data-a`)}</div></div>`));
  const g = $('.gal', n);
  g.addEventListener('scroll', () => { const k = Math.round(g.scrollLeft / g.clientWidth); $$('.dots i', n).forEach((d, j) => d.classList.toggle('on', j === k)); }, { passive: true });
}

/* ---------- Topluluk ---------- */
const posts = () => feed(mode).map((p, i) => {
  const r = route(p.route), on = S.liked.includes(p.id);
  return `<article class="card post e" style="--n:${i}"><div class="row" style="padding:7px 11px;gap:8px"><span class="ava f14" style="width:32px;height:32px">${esc([...p.author][0].toLocaleUpperCase('tr'))}</span><div><div class="f10 medium">${esc(p.author)}</div><div class="f6 g4">${L('Eskişehir’de yaşıyor')}</div></div></div>
    <button class="ph" data-a="route" data-id="${r.id}" aria-label="${esc(r.title)}: ${L('Rotayı aç')}">${img(r.photo, 0, 'data-hero')}</button>
    <div style="padding:18px 15px 0"><span class="f14 or">${esc(r.theme)}</span><h2 class="f24 medium" style="margin-bottom:8px">${esc(r.title)}</h2>${meta(r)}<p class="f12 medium" style="margin-top:13px">${esc(p.text)}</p></div>
    <div class="row" style="padding:2px 4px"><button class="act${on ? ' on' : ''}" data-a="like" data-id="${p.id}" data-n="${p.likes}" aria-label="${L('Beğen')}" aria-pressed="${on}">${icon('heart', 22, 19)}<span>${p.likes + on}</span></button>
    <button class="act" data-a="comments" data-id="${p.id}" aria-label="${L('Yorumlar')}">${icon('comment', 20, 20)}<span>${p.comments + (S.comments[p.id]?.length || 0)}</span></button><span class="grow"></span>${mark('routes', r.id)}<button class="ib" data-a="route" data-id="${r.id}" aria-label="${L('Rotayı aç')}">${icon('arrow_ne', 20, 20)}</button></div></article>`;
}).join('');
const community = () => `<div class="scroll"><div style="padding-top:12px"><div class="f18 demi or center">${L('Rota Topluluğu')}</div>
  <div style="padding:18px 29px 16px"><h1 class="f28 medium">${L('Başkalarının izinde')}</h1><span class="f14 g5">${L('aynı şehir farklı hikayeler')}</span></div>
  <div class="wipe" style="margin:0 21px 20px;aspect-ratio:361/44;animation-duration:1.5s">${ICONS.waves}</div>
  <div class="modes">${['Senin için', 'Popüler', 'En yeni'].map((t, i) => `<button class="chip${i === mode ? ' on' : ''}" data-a="mode" data-v="${i}" aria-pressed="${i === mode}">${L(t)}</button>`).join('')}</div><div class="posts">${posts()}</div></div></div>`;

/* ---------- Profil ---------- */
const line = (ic, t, act, v = '') => `<button data-a="${act}">${icon(ic)}<span>${L(t)}</span><span class="grow cut g5" style="text-align:right;margin-left:12px">${esc(L(v))}</span>${icon('chevron_thin')}</button>`;
function profile() {
  const visited = S.history.reduce((a, id) => a + route(id).stops.length, 0);
  const stat = (n, t, act) => `<button data-a="${act}"><span class="f20 demi">${two(n)}</span><div class="f12 medium" style="margin-top:12px">${L(t)}</div></button>`;
  return `<div class="scroll"><div style="padding:6px var(--pad) 0"><div class="row"><h1 class="f24 medium grow">${L('Profil')}</h1><button class="ib cb" data-a="settings" aria-label="${L('Ayarlar')}" style="margin-right:-7px"><span>${icon('gear', 17, 17)}</span></button></div>
    <div class="row" style="gap:18px;margin:24px 0 22px"><span class="ava f24" style="width:84px;height:84px">${esc([...S.name][0].toLocaleUpperCase('tr'))}</span><div class="grow"><h2 class="f24 medium cut">${L('Merhaba')}, ${esc(S.name)}!</h2><div class="f16">${L('Şehrin meraklı bir kaşifi')}</div><button class="f12 or" data-a="rename" style="padding:4px 20px 8px 0">${L('Profili düzenle')}</button></div></div>
    <div class="diary"><div class="row" style="align-items:flex-start"><h2 class="f16 demi grow" style="padding-top:4px">${L('Keşif günlüğün')}</h2><span class="wipe">${icon('squiggle', 65, 33)}</span></div><div class="row">${stat(S.history.length, S.lang === 'en' ? 'Routes' : 'Rota', 'history')}${stat(visited, 'Mekan', 'history')}${stat(S.routes.length + S.places.length, 'Kayıtlı', 'saved')}</div></div>
    <h2 class="f16" style="margin:14px 6px 6px">${L('Keşif Tercihlerim')}</h2><div class="group">${line('wallet', 'Bütçe', 'setbudget', BUDGETS[S.budget][0])}${line('palette', 'İlgi Alanları', 'setinterests', INTERESTS.filter((x) => S.interests.includes(x)).map(L).join(', '))}${line('clock_gray', 'Keşif Süresi', 'setduration', DURATIONS[S.duration][0])}</div>
    <h2 class="f16" style="margin:22px 6px 6px">${L('Uygulama')}</h2><div class="group">${line('history', 'Keşif Geçmişi', 'history')}${line('bell', 'Bildirimler', 'notifications')}${line('moon', 'Görünüm', 'look', LOOKS.find(([id]) => id === S.look)[1])}${line('globe_gray', 'Dil', 'language', 'Türkçe')}${line('info', 'ROTA hakkında', 'about')}</div>
    <div class="center" style="margin-top:10px"><button class="f14 demi or" data-a="logout" style="padding:12px">${L('Çıkış yap')}</button><div class="f14"><span class="demi">ROTA · </span>${L('Şehri kendi yolunda keşfet')}</div></div></div></div>`;
}

/* ---------- Kayıtlı ve tüm rotalar ---------- */
function openSaved() {
  let which = 0;
  const node = el(`<div class="page"><div style="height:44px;margin-left:7px">${backArrow()}</div><div class="row" style="padding:0 40px 14px var(--pad)"><div class="grow"><h1 class="f24 medium">${L('Kayıtlı rotalar')}</h1><span class="f14 g5">${L('Bir sonraki keşfin için sakladıkların.')}</span></div><button class="ib" data-a="offline" aria-label="${L('Çevrimdışı durum')}">${icon('download', 28, 27)}</button></div>
    <div class="seg"><button data-s="0">${L('Rotalar')}</button><button data-s="1">${L('Mekanlar')}</button></div><div class="scroll" style="padding:24px var(--pad) 40px"></div></div>`);
  const draw = (anim) => {
    const list = which ? PLACES.filter((p) => S.places.includes(p.id)).map(loc) : allRoutes().filter((r) => S.routes.includes(r.id));
    const box = $('.scroll', node), top = box.scrollTop;
    $('.seg', node).classList.toggle('r', !!which);
    $$('.seg button', node).forEach((b, i) => { b.classList.toggle('on', i === which); b.setAttribute('aria-pressed', i === which); });
    box.innerHTML = list.map(which ? (p, i) => {
      const r = ROUTES.find((x) => x.stops.includes(p.id));
      return `<div class="row e" style="--n:${i};padding:12px;margin-bottom:12px;border-radius:23px;background:var(--g95)"><button class="row grow" style="gap:15px" ${r ? `data-a="stop" data-id="${r.id}" data-v="${r.stops.indexOf(p.id)}"` : ''}>${img(p.img, 1, 'style="width:73px;height:66px;border-radius:12px"')}<span class="grow"><span class="f12 or">${esc(L(p.category))}</span><div class="f16 medium">${esc(p.name)}</div><span class="f12 g5">${esc(p.district)}, Eskişehir</span></span></button>${mark('places', p.id)}</div>`;
    } : card).join('') || `<div class="empty"><span class="wipe">${icon('arrow_curl', 70, 41)}</span>${L(which ? 'Henüz mekan kaydetmedin.' : 'Henüz rota kaydetmedin.')}</div>`;
    if (!anim) { $$('.e', box).forEach((n) => { n.style.animation = 'none'; }); box.scrollTop = top; }
  };
  $('.seg', node).addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b && +b.dataset.s !== which) { which = +b.dataset.s; $('.scroll', node).scrollTop = 0; draw(true); } });
  draw(true);
  push(node, { refresh: () => draw(false) });
}
const openAll = () => push(el(`<div class="page"><div style="height:44px">${backArrow()}</div><div class="scroll" style="padding:6px var(--pad) 40px"><h1 class="f24 medium">${L('Tüm rotalar')}</h1><div class="f14 g5" style="margin-bottom:18px">${L('Tercihlerine en yakın olandan başlayarak.')}</div>${recommended().map(card).join('')}</div></div>`));

/* ---------- Rota oluşturma ---------- */
let draft, draftMap;
function openCreate() {
  draft = { stops: ['fahrenheit', 'insancil', 'heybeli'], sel: -1, title: '', story: '', photo: 'tree', themes: null, public: true };
  const n = push(el(`<div class="page"><div style="height:48px">${backArrow()}</div>${steps(2, 0)}<div class="scroll"><div style="padding:36px var(--pad) 12px"><h1 class="f28 heavy">${L('Kendi yolunu çiz.')}</h1><p class="f16 medium g5" style="white-space:pre-line">${L('Sevdiğin yerleri bir araya getir, kendi\nrotanı oluştur.')}</p></div>
    <div class="cmap"></div><div class="row f18" style="padding:26px 45px 14px 32px"><h2 class="demi grow">${L('Durakların')}</h2><span class="g5 howmany"></span></div><ul class="stops"></ul>
    <div class="row" style="justify-content:space-between;width:248px;margin:14px auto 20px"><button class="ol" data-a="addstop" aria-label="${L('Durak ekle')}">${L('+Durak')}</button><span class="ol mins"></span></div></div><div class="foot"></div></div>`), { enter: 'a-up', leave: 'a-down' });
  draftMap = new RouteMap($('.cmap', n), { still: true, onPin: (i) => { draft.sel = i; draftMap.select(i); $$('.stops li').forEach((l, k) => l.classList.toggle('hl', k === i)); } });
  drawStops();
  dragging($('.stops', n));
}
function drawStops() {
  const list = draft.stops.map(place);
  draft.sel = -1;
  draftMap.show(sceneFor(list), -1);
  $('.howmany').textContent = cnt(list.length, 'mekan');
  $('.mins').textContent = `${list.reduce((a, p) => a + p.minutes, 0)} ${L('Dakika')}`;
  $('.stops').innerHTML = list.map((p, i) => `<li data-id="${p.id}"><b>${i + 1}</b><div><span class="grow cut">${esc(p.name)}</span><button class="ib" style="height:28px;width:40px" data-a="rmstop" data-id="${p.id}" aria-label="${esc(p.name)}: ${L('durağını çıkar')}">${icon('minus', 19, 19)}</button></div><button class="grip" aria-label="${esc(p.name)}: ${L('sıralamak için sürükle ya da yukarı/aşağı tuşlarını kullan')}">${icon('grip', 13, 19)}</button></li>`).join('') || `<div class="f14 g5" style="padding:0 32px;background:none">${L('Rotan henüz boş. +Durak ile ilk mekanını ekle.')}</div>`;
  $('.stops').parentNode.parentNode.querySelector('.foot').innerHTML = big(L('Devam Et'), 'tostory', true, list.length < 2);
}
function dragging(ul) {
  const H = 36;
  ul.addEventListener('pointerdown', (e) => {
    const li = e.target.closest('.grip')?.closest('li');
    if (!li) return;
    e.preventDefault();
    const items = $$('li', ul), from = items.indexOf(li), y0 = e.clientY;
    let to = from;
    li.classList.add('drag');
    li.setPointerCapture(e.pointerId);
    const move = (m) => {
      const dy = clamp(m.clientY - y0, -from * H, (items.length - 1 - from) * H);
      li.style.transform = `translateY(${dy}px) scale(1.02)`;
      to = Math.round(from + dy / H);
      items.forEach((x, i) => { if (x !== li) x.style.transform = `translateY(${i > from && i <= to ? -H : i < from && i >= to ? H : 0}px)`; });
    };
    const end = () => {
      li.removeEventListener('pointermove', move);
      if (to !== from) { draft.stops.splice(to, 0, ...draft.stops.splice(from, 1)); drawStops(); } else { items.forEach((x) => { x.style.transform = ''; }); li.classList.remove('drag'); }
    };
    li.addEventListener('pointermove', move);
    li.addEventListener('pointerup', end, { once: true });
    li.addEventListener('pointercancel', end, { once: true });
  });
  ul.addEventListener('keydown', (e) => {
    const li = e.target.closest('.grip')?.closest('li'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!li || !d) return;
    e.preventDefault();
    const i = draft.stops.indexOf(li.dataset.id), k = clamp(i + d, 0, draft.stops.length - 1);
    draft.stops.splice(k, 0, ...draft.stops.splice(i, 1));
    drawStops();
    $$('.grip', ul)[k].focus();
  });
}

function openStory() {
  draft.themes ??= [...new Set(draft.stops.map((s) => place(s).category))].slice(0, 2);
  const n = push(el(`<div class="page"><div style="height:44px">${backArrow()}</div>${steps(2, 1).replace('class="steps"', 'class="steps" style="margin:0 17px"')}<div class="scroll" style="padding:24px var(--pad) 16px"><h1 class="f28 heavy">${L('Hikayeni paylaş')}</h1><p class="f14 medium">${L('Senin yolun bir başkasının ilhamı olsun.')}</p>
    <button class="shot" data-a="photo" aria-label="${L('Fotoğrafı değiştir')}">${img(draft.photo, 0, 'class="cover"')}<span class="b">${icon('camera', 21, 16)}${L('Fotoğrafı değiştir')}</span></button>
    <label class="field">${L('Rotanın adı')}<input name="title" maxlength="60" autocomplete="off" placeholder="${L('Doğada Benliğimle Baş Başa Bir Gün')}" value="${esc(draft.title)}"></label><div class="f10 g5 len" style="text-align:right;margin:6px 0"></div>
    <label class="field">${L('Rotanın hikayesi')}<textarea name="story" maxlength="240" rows="2" placeholder="${L('Kalabalıktan uzak çimenlerde bir yanında kahven bir yanında kitabınla bir gün.')}">${esc(draft.story)}</textarea></label>
    <h2 class="f14" style="margin:14px 4px 8px">${L('Rotanın teması')}</h2><div class="row" style="gap:10px"><div class="grow themes" style="display:flex;flex-wrap:wrap;gap:8px 12px"></div><button class="box f8 center" data-a="back" aria-label="${cnt(draft.stops.length, 'durak')}, ${L('düzenle')}" style="width:64px;height:36px;border-radius:11px">${cnt(draft.stops.length, 'Durak')}<br>${L('istediğin kadar')}</button></div>
    <div class="row" style="gap:16px;margin:20px 40px 0 19px">${icon('globe', 17, 17)}<span class="grow f14 g3">${L('Görünürlük')}</span><button class="box row f10 vis" data-a="visibility" style="width:144px;height:26px;padding:0 9px;border-radius:9px"></button></div></div><div class="foot center"></div></div>`));
  n.addEventListener('input', (e) => { draft[e.target.name] = e.target.value; syncStory(); });
  syncStory();
}
function syncStory() {
  $('.len').textContent = cnt([...draft.title].length, 'Karakter');
  $('.themes').innerHTML = (draft.themes.length ? draft.themes : ['Tema seç']).map((t) => `<button class="theme" data-a="themes">${esc(L(t))}</button>`).join('');
  $('.vis').innerHTML = `<span class="grow">${L(draft.public ? 'Herkese Açık' : 'Sadece Ben')}</span>${icon('chevron_down', 14, 10)}`;
  $('.len').closest('.page').querySelector('.foot').innerHTML = pill(L('Rotamı Paylaş'), 'publish', !draft.title.trim() || !draft.themes.length);
}
function setPhoto(p) { draft.photo = p; $('.cover').src = src(p); $('.cover').animate([{ opacity: 0 }, { opacity: 1 }], 300); }
async function fromGallery(file) {
  try {
    const url = URL.createObjectURL(file), im = new Image();
    im.src = url;
    await im.decode();
    const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = im.naturalWidth * k; c.height = im.naturalHeight * k;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    setPhoto(c.toDataURL('image/jpeg', .75));
  } catch { toast('Fotoğraf açılamadı'); }
}
async function publish() {
  const pub = draft.public;
  S.mine.unshift({ id: `u${Date.now()}`, title: draft.title.trim(), story: draft.story.trim() || L('Kendi yolunu çizen bir rota.'), themes: draft.themes, stops: draft.stops, photo: draft.photo, public: pub, date: new Date().toISOString() });
  if (!save()) { S.mine.shift(); syncStory(); return toast('Telefonda yer kalmadı, rota kaydedilemedi'); }
  if (pub) mode = 2;
  const done = el(`<div class="done a-fade" role="dialog" aria-label="${L('Rotan hazır')}"><span class="wipe">${icon('squiggle', 130, 66)}</span><h1 class="display e" style="--n:4;font-size:34px;margin-top:26px">${L(pub ? 'Rotan yayında!' : 'Rotan kaydedildi!')}</h1><p class="f16 e" style="--n:6;margin:8px 0 30px">${L(pub ? 'Artık bir başkasının ilhamı olabilir.' : 'Onu yalnızca sen görebilirsin.')}</p><button class="f16 demi or e" style="--n:8;padding:14px">${L(pub ? 'Toplulukta gör' : 'Tamam')}</button></div>`);
  if (!pub) toggle(S.routes, S.mine[0].id) && save();
  app.append(done);
  $('button', done).addEventListener('click', async () => {
    tab = pub ? 'community' : 'profile';
    await home();
    $(`#t-${tab} .scroll`)?.scrollTo(0, 0);
    done.classList.add('a-gone');
    setTimeout(() => done.remove(), 400);
  }, { once: true });
}

/* ---------- Dokunma olayları ---------- */
const pick = (cls, b) => $$(cls, b.parentNode).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
const A = {
  back: () => back(),
  ask, tab: (b) => showTab(b.dataset.v), create: openCreate, all: openAll, saved: openSaved,
  asknext: () => { if (step < 2) { step++; syncAsk(); } else { S.onboarded = true; save(); shell(); } },
  askback: () => { if (step) { step--; syncAsk(); } else welcome(); },
  interest: (b) => { const on = toggle(S.interests, b.dataset.v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); save(); syncAsk(); },
  budget: (b) => { S.budget = +b.dataset.v; pick('.opt', b); save(); },
  duration: (b) => { S.duration = +b.dataset.v; pick('.opt', b); save(); },
  route: (b) => openRoute(b.dataset.id, (b.closest('.card') || b).querySelector('[data-hero]')),
  stop: (b) => openStop(b.dataset.id, +b.dataset.v),
  onmap: (b) => onMap(b.dataset.id, +(b.dataset.v || 0)),
  start: (b) => { S.history = [b.dataset.id, ...S.history.filter((x) => x !== b.dataset.id)]; save(); onMap(b.dataset.id); },
  mark: (b) => {
    const { kind, id } = b.dataset, on = toggle(S[kind], id);
    save();
    $$(`.mark[data-kind=${kind}][data-id="${id}"]`).forEach((m) => { m.classList.toggle('on', on); m.setAttribute('aria-pressed', on); });
    if (!layers.length) dirty.delete(tab);
  },
  like: (b) => { const on = toggle(S.liked, b.dataset.id); save(); dirty.delete('community'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.lastElementChild.textContent = +b.dataset.n + on; },
  mode: (b) => { mode = +b.dataset.v; pick('.chip', b); $('.posts').innerHTML = posts(); },
  filter: (b) => { filter = b.dataset.v; mapId = ROUTES.find((r) => filter === 'Tümü' || r.filter === filter).id; mapStop = 0; syncMap(); },
  stopno: (b) => pickStop(+b.dataset.v),
  center: () => map.center(),
  clear: () => { $('.search input').value = ''; results(); },
  hit: (b) => { document.activeElement?.blur(); mapId = b.dataset.id; mapStop = +b.dataset.v; A.clear(); syncMap(); },
  share: async (b) => {
    const { kind, id } = b.dataset, r = kind === 'routes' && route(id), p = !r && place(id);
    const t = r ? `ROTA: ${r.title}\n${r.story}\n${r.stops.map((s) => label(place(s))).join(' → ')}` : `${p.name}, ${p.district}\n${p.about}`;
    try {
      if (navigator.share) return await navigator.share({ text: t });
      await navigator.clipboard.writeText(t);
      toast('Metin kopyalandı');
    } catch (e) { if (e.name !== 'AbortError') toast('Paylaşım açılamadı'); }
  },
  directions: (b) => {
    const to = encodeURIComponent(`${place(b.dataset.id).name}, Eskişehir`);
    open(/iPhone|iPad|Mac/.test(navigator.userAgent) ? `https://maps.apple.com/?daddr=${to}&dirflg=w` : `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=walking`, '_blank', 'noopener');
  },
  comments: (b) => {
    const { id } = b.dataset;
    sheet('Yorumlar', () => `${(S.comments[id] || []).map((c) => `<div style="padding:10px 16px;margin-bottom:8px;border-radius:16px;background:var(--g95)"><div class="f12 demi or">${esc(S.name)}</div><span class="f14">${esc(c)}</span></div>`).join('') || `<p class="f14 g5">${L('Bu rota hakkında ne düşünüyorsun? İlk yorumunu yaz.')}</p>`}<form class="row" data-form="comment" data-id="${id}" style="gap:8px;margin-top:14px"><input class="say" name="t" maxlength="240" autocomplete="off" enterkeyhint="send" placeholder="${L('Yorum yaz')}" aria-label="${L('Yorum yaz')}"><button class="ib" aria-label="${L('Gönder')}" style="border-radius:50%;background:var(--navy)">${icon('send', 16, 18)}</button></form>`);
  },
  history: () => sheet('Keşif Geçmişi', () => S.history.map(route).map((r) => `<button class="item" data-a="past" data-id="${r.id}">${img(r.photo, 1)}<span class="grow"><span class="medium">${esc(r.title)}</span><div class="f12 g5">${cnt(r.hours, 'Saat')} · ${cnt(r.stops.length, 'Durak')}</div></span>${icon('chevron_thin', 10, 14)}</button>`).join('')),
  past: async (b) => { await back(); openRoute(b.dataset.id); },
  setbudget: () => sheet('Bütçe', budgets), setinterests: () => sheet('İlgi Alanları', bubbles), setduration: () => sheet('Keşif Süresi', durations),
  notifications: () => sheet('Bildirimler', () => `<div class="item"><span class="grow">${L('Yeni rotalardan haberdar ol')}</span><button class="switch${S.notifications ? ' on' : ''}" role="switch" aria-checked="${S.notifications}" aria-label="${L('Yeni rotalardan haberdar ol')}" data-a="notify"></button></div>`),
  notify: (b) => { S.notifications = !S.notifications; save(); b.classList.toggle('on', S.notifications); b.setAttribute('aria-checked', S.notifications); },
  look: () => sheet('Görünüm', () => LOOKS.map(([id, name]) => `<button class="item${S.look === id ? ' medium' : ''}" data-a="setlook" data-v="${id}" aria-pressed="${S.look === id}"><span class="grow">${L(name)}</span>${S.look === id ? `<span class="or">${icon('check', 24, 24)}</span>` : ''}</button>`).join('')),
  setlook: (b) => { S.look = b.dataset.v; save(); applyLook(); redraw(); },
  language: () => sheet('Dil', () => [['tr', 'Türkçe'], ['en', 'English']].map(([id, name]) => `<button class="item${S.lang === id ? ' medium' : ''}" data-a="setlang" data-v="${id}" lang="${id}" aria-pressed="${S.lang === id}"><span class="grow">${name}</span>${S.lang === id ? `<span class="or">${icon('check', 24, 24)}</span>` : ''}</button>`).join('')),
  setlang: async (b) => {
    const id = b.dataset.v;
    await home();
    if (id === S.lang) return;
    S.lang = id;
    save();
    $$('.shell').forEach((n) => n.remove());
    shell('profile');
  },
  about: () => sheet('ROTA hakkında', () => `<p class="f16 g3" style="line-height:1.35">${L('ROTA, Eskişehir’i ilgi alanlarına, bütçene ve zamanına göre keşfetmen için rotalar önerir. Kendi yolunu çizer, hikayeni başkalarıyla paylaşırsın.')}</p><p class="f12 g5" style="margin-top:16px">${L('Sürüm')} 1.4.0</p>`),
  settings: () => sheet('Ayarlar', () => `<div class="group">${line('bell', 'Bildirimler', 'swap').replace('data-a', 'data-v="notifications" data-a')}${line('moon', 'Görünüm', 'swap').replace('data-a', 'data-v="look" data-a')}${line('globe_gray', 'Dil', 'swap', 'Türkçe').replace('data-a', 'data-v="language" data-a')}${line('info', 'ROTA hakkında', 'swap').replace('data-a', 'data-v="about" data-a')}</div>`),
  swap: async (b) => { await back(); A[b.dataset.v](); },
  rename: () => sheet('Profili düzenle', () => `<form data-form="name"><label class="field f14">${L('Adın')}<input name="t" maxlength="20" required autocomplete="off" value="${esc(S.name)}" style="font-size:18px;margin-bottom:16px"></label><button class="big mid">${L('Kaydet')}</button></form>`),
  logout: () => sheet('Çıkış yapılsın mı?', () => `<p class="f16 g4" style="margin-bottom:22px">${L('Başlangıç ekranına dönersin. Kayıtların bu telefonda kalır.')}</p>${big(L('Çıkış yap'), 'bye', false)}<div class="center"><button class="f16 demi g5" data-a="back" style="padding:16px">${L('Vazgeç')}</button></div>`),
  bye: async () => { S.onboarded = false; save(); await home(); welcome(); },
  offline: async () => toast(await window.caches?.has('rota-7') && navigator.serviceWorker?.controller ? 'Kayıtlı rotaların internetsiz de açılır' : 'İnternetsiz kullanım bu bağlantıda kapalı'),
  addstop: () => sheet('Durak ekle', () => PLACES.filter((p) => !draft.stops.includes(p.id)).map(loc).map((p) => `<button class="item" data-a="addthis" data-id="${p.id}">${img(p.img, 1)}<span class="grow"><span class="medium">${esc(p.name)}</span><div class="f12 g5">${esc(L(p.category))} · ${p.minutes} ${L('dakika')}</div></span><span class="or">${icon('add', 24, 24)}</span></button>`).join('')),
  addthis: async (b) => { b.disabled = true; await back(); draft.stops.push(b.dataset.id); drawStops(); },
  rmstop: (b) => { draft.stops = draft.stops.filter((x) => x !== b.dataset.id); drawStops(); },
  tostory: openStory, publish: (b) => { b.disabled = true; publish(); },
  photo: () => sheet('Fotoğrafı değiştir', () => `<div class="grid4">${PHOTOS.map((p, i) => `<button data-a="photopick" data-v="${p}" aria-label="${L('Fotoğraf')} ${i + 1}">${img(p, 1)}</button>`).join('')}</div><div class="center"><label class="pillb">${icon('send', 13, 15)}${L('Galeriden seç')}<input type="file" accept="image/*" hidden></label></div>`),
  photopick: async (b) => { await back(); setPhoto(b.dataset.v); },
  themes: () => sheet('Rotanın teması', () => `<div style="display:flex;flex-wrap:wrap;gap:10px 8px">${INTERESTS.map((t) => { const on = draft.themes.includes(t); return `<button class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-a="theme" data-v="${esc(t)}" ${on ? '' : 'style="background:var(--g95)"'}>${esc(L(t))}</button>`; }).join('')}</div>`),
  theme: (b) => { toggle(draft.themes, b.dataset.v); syncStory(); redraw(); },
  visibility: () => sheet('Görünürlük', () => ['Herkese Açık', 'Sadece Ben'].map((t, i) => `<button class="item" data-a="setvis" data-v="${i}"><span class="grow">${L(t)}</span>${draft.public === !i ? `<span class="or">${icon('check', 24, 24)}</span>` : ''}</button>`).join('')),
  setvis: async (b) => { draft.public = b.dataset.v === '0'; syncStory(); await back(); },
};

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) A[b.dataset.a](b);
});
app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, t = f.t.value.trim();
  if (!t) return;
  if (f.dataset.form === 'name') { S.name = t; save(); return back(); }
  (S.comments[f.dataset.id] ??= []).push(t);
  save();
  redraw();
});
app.addEventListener('change', async (e) => { const file = e.target.type === 'file' && e.target.files[0]; if (file) { await back(); fromGallery(file); } });
document.addEventListener('touchstart', () => {}, { passive: true }); // iOS'ta :active tepkisi
app.addEventListener('scroll', () => { app.scrollTop = 0; app.scrollLeft = 0; }); // klavye açılınca kayma olmasın

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
document.documentElement.lang = S.lang;
applyLook();
splash();
