// 24-hour timeline over the map. Reads the server's rolling archive (/api/timeline), merges the live
// list the page already receives, and filters what the map draws by the playhead. With the playhead at
// "now" the map is exactly the live map: nothing here changes its behaviour or look.
import { AlertMap } from '/js/map.js?v=100';
import { eventVisual } from '/shared/types.js?v=42';

const HOUR = 3600e3;
const SPAN = 24; // hours in the window
const TZ = 'Asia/Damascus';
const EN = document.documentElement.lang === 'en';
const L = EN
  ? { title: 'Last 24 hours', none: 'No alerts in this window', alerts: (n) => `${n} alert${n === 1 ? '' : 's'}`, until: 'until', last: 'Latest event', now: 'Now', back: (h) => `${h}h ago`, range: 'Pick the hour', live: 'live now' }
  : { title: 'آخر 24 ساعة', none: 'لا تنبيهات في هذه النافذة', alerts: (n) => `${n} تنبيه`, until: 'حتى', last: 'آخر حدث', now: 'الآن', back: (h) => `قبل ${h} س`, range: 'اختر الساعة', live: 'الآن على الخريطة' };
const fmtTime = (ms) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));

const alertTime = (a) => {
  const t = Date.parse(a?.timestamp || '');
  return Number.isFinite(t) ? t : null;
};

let endMs = Date.now(); // the playhead: the window ends here
let atNow = true;
const ARC = new Map(); // id -> alert: the archive plus whatever the page has seen live
let liveList = [];

const inWindow = (a) => {
  const t = alertTime(a);
  if (t === null) return false;
  return t <= endMs && t >= endMs - SPAN * HOUR;
};
const allSorted = () => [...ARC.values()];
// Entries restored from the channel can have no coordinates: they count in the strip but have no marker.
const hasGeo = (a) => Number.isFinite(a?.location?.latitude) && Number.isFinite(a?.location?.longitude) || !!a?.geographic_reference;

async function loadArchive() {
  try {
    const r = await fetch('/api/timeline', { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    for (const a of j.alerts || []) if (!ARC.has(a.id)) ARC.set(a.id, a);
    prune();
    paint();
    if (!atNow) applyFilter();
  } catch { /* the strip stays on what the page already has */ }
}
function prune() {
  const cut = Date.now() - SPAN * HOUR;
  for (const [id, a] of ARC) { const t = alertTime(a); if (t === null || t < cut) ARC.delete(id); }
}

const origSetAlerts = AlertMap.prototype.setAlerts;
AlertMap.prototype.setAlerts = function (list, sel) {
  window.__amap = this;
  liveList = Array.isArray(list) ? list : [];
  for (const a of liveList) if (a && a.id) ARC.set(a.id, a);
  if (atNow) { paint(); return origSetAlerts.call(this, list, sel); }
  return origSetAlerts.call(this, allSorted().filter(inWindow).filter(hasGeo), sel);
};

let raf = 0;
function applyFilter() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const m = window.__amap;
    if (!m) return;
    origSetAlerts.call(m, atNow ? liveList : allSorted().filter(inWindow).filter(hasGeo), null);
  });
}

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

function buildUI() {
  const wrap = document.getElementById('mapWrap');
  if (!wrap || document.getElementById('pvTl')) return;
  const panel = el('div', 'pv-tl');
  panel.id = 'pvTl';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', L.title);
  panel.innerHTML = `
    <div class="pv-tl-head"><span class="pv-tl-title">${L.title}</span></div>
    <div class="pv-tl-read"><span class="pv-tl-count" id="pvCount">—</span><span class="pv-tl-last" id="pvLast"></span></div>
    <div class="pv-tl-rail" id="pvRail">
      <div class="pv-tl-window" id="pvWindow"></div>
      <div class="pv-tl-bars" id="pvBars"></div>
      <input id="pvRange" class="pv-tl-range" type="range" min="0" max="${SPAN}" step="0.25" value="0" aria-label="${L.range}" />
    </div>
    <div class="pv-tl-ticks" id="pvTicks"><span>${L.now}</span><span>${L.back(6)}</span><span>${L.back(12)}</span><span>${L.back(18)}</span><span>${L.back(24)}</span></div>`;
  wrap.appendChild(panel);

  const range = panel.querySelector('#pvRange');
  range.addEventListener('input', () => {
    const v = Number(range.value);
    atNow = v === 0;
    endMs = Date.now() - v * HOUR;
    applyFilter();
    paint();
  });
  const bars = panel.querySelector('#pvBars');
  for (let i = 0; i < SPAN; i++) bars.appendChild(el('div', 'b'));
  paint();
  setInterval(() => { if (atNow) endMs = Date.now(); prune(); paint(); }, 60_000);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 10 * 60_000) loadArchive();
  });
}

function hourBuckets() {
  const now = Date.now();
  const buckets = Array.from({ length: SPAN }, () => ({}));
  for (const a of ARC.values()) {
    const t = alertTime(a);
    if (t === null) continue;
    const back = Math.floor((now - t) / HOUR);
    if (back >= 0 && back < SPAN) buckets[back][a.type] = (buckets[back][a.type] || 0) + 1;
  }
  return buckets;
}

function paint() {
  const panel = document.getElementById('pvTl');
  if (!panel) return;
  const now = Date.now();
  const buckets = hourBuckets();
  const totals = buckets.map((b) => Object.values(b).reduce((x, y) => x + y, 0));
  const max = Math.max(1, ...totals);
  // bars run right to left in RTL: index 0 (the hour just ended) sits at the "now" edge
  panel.querySelectorAll('#pvBars .b').forEach((b, i) => {
    const total = totals[i];
    b.style.height = `${Math.round(6 + (total / max) * 30)}px`;
    b.replaceChildren(...Object.entries(buckets[i]).map(([type, n]) => {
      const seg = document.createElement('i');
      seg.style.flexGrow = String(n);
      seg.style.background = eventVisual(type).color;
      return seg;
    }));
    b.classList.toggle('dim', i * HOUR < now - endMs - HOUR);
  });

  const backHours = (now - endMs) / HOUR;
  panel.querySelector('#pvWindow').style.width = `${Math.max(0, 100 - (backHours / SPAN) * 100)}%`;

  const shown = atNow ? liveList : allSorted().filter(inWindow); // the count includes entries without a marker
  const count = shown.length;
  panel.querySelector('#pvCount').textContent = count === 0 ? L.none : atNow ? `${L.alerts(count)} · ${L.live}` : `${L.alerts(count)} · ${L.until} ${fmtTime(endMs)}`;
  const upto = allSorted().map((a) => ({ a, t: alertTime(a) })).filter((x) => x.t !== null && x.t <= endMs).sort((x, y) => y.t - x.t)[0];
  const name = upto ? (EN ? upto.a.place?.name_en : upto.a.place?.name_ar) || upto.a.areas?.[0] || '—' : null;
  panel.querySelector('#pvLast').textContent = upto ? `${L.last}: ${name} · ${fmtTime(upto.t)}` : `${L.last}: —`;
  // The list shows the same window; entries with no coordinates are listed but never drawn on the map.
  window.__rasArchive?.set(atNow ? [] : allSorted().filter(inWindow).filter((a) => !hasGeo(a)),
    atNow ? '' : `${L.title} · ${L.until} ${fmtTime(endMs)}`, endMs);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { buildUI(); loadArchive(); });
else { buildUI(); loadArchive(); }
