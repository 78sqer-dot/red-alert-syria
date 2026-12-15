// Preview only — a 24-hour timeline over the map screen.
// This page lives at /preview/index.html and is not linked from the site.
// It reuses the site's own AlertMap so the map, markers and popups are the live ones.
import { AlertMap } from '/js/map.js?v=100';

const HOUR = 3600e3;
const SPAN = 24; // hours in the window
const TZ = 'Asia/Damascus';
const fmtTime = (ms) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));

/* ------------------------------------------------------------------ */
/* demo history — the live store keeps one hour, so the preview needs  */
/* 24 hours of sample alerts to show what the slider does.             */
/* ------------------------------------------------------------------ */
const PLACES = [
  ['دمشق', 'Damascus', 33.5138, 36.2765, '13', 'دمشق', 'Damascus'],
  ['دوما', 'Douma', 33.5717, 36.4025, '08', 'ريف دمشق', 'Rif Dimashq'],
  ['حلب', 'Aleppo', 36.2021, 37.1343, '09', 'حلب', 'Aleppo'],
  ['أعزاز', 'Azaz', 36.5866, 37.0611, '09', 'حلب', 'Aleppo'],
  ['منبج', 'Manbij', 36.5281, 37.9549, '09', 'حلب', 'Aleppo'],
  ['عفرين', 'Afrin', 36.5119, 36.8697, '09', 'حلب', 'Aleppo'],
  ['حمص', 'Homs', 34.7308, 36.7090, '11', 'حمص', 'Homs'],
  ['تدمر', 'Palmyra', 34.5560, 38.2739, '11', 'حمص', 'Homs'],
  ['حماة', 'Hama', 35.1318, 36.7578, '10', 'حماة', 'Hama'],
  ['سلمية', 'Salamiyah', 35.0111, 37.0531, '10', 'حماة', 'Hama'],
  ['اللاذقية', 'Latakia', 35.5317, 35.7901, '02', 'اللاذقية', 'Latakia'],
  ['جبلة', 'Jableh', 35.3614, 35.9256, '02', 'اللاذقية', 'Latakia'],
  ['طرطوس', 'Tartus', 34.8890, 35.8866, '14', 'طرطوس', 'Tartus'],
  ['بانياس', 'Baniyas', 35.1819, 35.9486, '14', 'طرطوس', 'Tartus'],
  ['درعا', 'Daraa', 32.6189, 36.1021, '06', 'درعا', 'Daraa'],
  ['السويداء', 'As-Suwayda', 32.7094, 36.5695, '05', 'السويداء', 'As-Suwayda'],
  ['القنيطرة', 'Quneitra', 33.1259, 35.8239, '03', 'القنيطرة', 'Quneitra'],
  ['دير الزور', 'Deir ez-Zor', 35.3359, 40.1408, '07', 'دير الزور', 'Deir ez-Zor'],
  ['البوكمال', 'Al-Bukamal', 34.4500, 40.9186, '07', 'دير الزور', 'Deir ez-Zor'],
  ['الرقة', 'Raqqa', 35.9594, 38.9980, '04', 'الرقة', 'Raqqa'],
  ['تل أبيض', 'Tell Abyad', 36.6958, 38.9536, '04', 'الرقة', 'Raqqa'],
  ['الحسكة', 'Al-Hasakah', 36.5024, 40.7477, '01', 'الحسكة', 'Al-Hasakah'],
  ['القامشلي', 'Qamishli', 37.0524, 41.2292, '01', 'الحسكة', 'Al-Hasakah'],
  ['إدلب', 'Idlib', 35.9306, 36.6339, '12', 'إدلب', 'Idlib'],
  ['معرة النعمان', "Ma'arrat al-Nu'man", 35.6436, 36.6769, '12', 'إدلب', 'Idlib'],
];
const TITLES = {
  uav: ['مسيّرة معادية — {p}', 'Hostile drone — {p}'],
  warplane: ['طيران حربي — {p}', 'Warplanes — {p}'],
  airstrike: ['غارة جوية — {p}', 'Airstrike — {p}'],
  missile: ['صاروخ — {p}', 'Missile — {p}'],
  artillery: ['قصف مدفعي — {p}', 'Artillery shelling — {p}'],
  explosion: ['انفجار — {p}', 'Explosion — {p}'],
  air_movement: ['حركة طيران — {p}', 'Air movement — {p}'],
  clashes: ['اشتباكات — {p}', 'Clashes — {p}'],
  border: ['تحرّك على الحدود — {p}', 'Border movement — {p}'],
};
const DESC = {
  uav: ['رصد تحليق مسيّرة معادية فوق أجواء المنطقة.', 'A hostile drone was tracked over the area.'],
  warplane: ['تحليق طيران حربي في أجواء المنطقة.', 'Warplanes were seen over the area.'],
  airstrike: ['غارة جوية استهدفت أطراف المنطقة.', 'An airstrike hit the outskirts of the area.'],
  missile: ['إطلاق صاروخ سقط في محيط المنطقة.', 'A missile landed near the area.'],
  artillery: ['قصف مدفعي استهدف محيط المنطقة.', 'Artillery shelling hit the area surroundings.'],
  explosion: ['انفجار سُمع في المنطقة، السبب قيد التحقق.', 'An explosion was heard in the area; cause under review.'],
  air_movement: ['حركة طيران مكثفة في الأجواء.', 'Intense air movement overhead.'],
  clashes: ['اشتباكات متقطعة في المنطقة.', 'Sporadic clashes in the area.'],
  border: ['تحرّك على الشريط الحدودي.', 'Movement along the border strip.'],
};
// how many sample alerts each hour back holds (index 0 = the hour just ended)
const HOURS_BACK = [1, 2, 1, 0, 3, 1, 0, 2, 1, 0, 2, 3, 1, 0, 2, 1, 0, 3, 2, 1, 0, 2, 1, 3];
const TYPE_CYCLE = ['uav', 'warplane', 'artillery', 'uav', 'airstrike', 'air_movement', 'missile', 'uav', 'explosion', 'clashes', 'border'];

function demoId(n) {
  return '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
}

function buildDemo() {
  const now = Date.now();
  const out = [];
  let n = 0;
  HOURS_BACK.forEach((count, h) => {
    for (let k = 0; k < count; k++) {
      n += 1;
      const place = PLACES[(n * 7 + h * 3) % PLACES.length];
      const type = TYPE_CYCLE[(n + h) % TYPE_CYCLE.length];
      const ts = now - h * HOUR - (k * 17 + 6) * 60_000;
      const [nameAr, nameEn, lat, lon, gov, govAr, govEn] = place;
      const title = TITLES[type][0].replace('{p}', nameAr);
      const titleEn = TITLES[type][1].replace('{p}', nameEn);
      const desc = DESC[type][0];
      out.push({
        id: demoId(n),
        type,
        title,
        title_en: titleEn,
        description: desc,
        description_en: DESC[type][1],
        location: { latitude: lat, longitude: lon },
        place: {
          name_ar: nameAr, name_en: nameEn,
          district_ar: nameAr, district_en: nameEn,
          governorate_ar: govAr, governorate_en: govEn, governorate: gov,
        },
        areas: [nameAr],
        scope: 'place',
        zones: [{ lat, lon, km: 3 + (n % 4) }],
        timestamp: new Date(ts).toISOString(),
        source_info: { kind: 'publisher', name: 'Red Alert Syria' },
        verification: { status: 'attributed', label: 'منسوب إلى المصدر' },
        updates: [{ at: new Date(ts).toISOString(), kind: 'published', title, description: desc, is_active: true }],
        expires_at: new Date(ts + HOUR).toISOString(),
        is_active: true,
        telegram_url: 'https://t.me/Red_Alert_Syria',
        __preview: true,
      });
    }
  });
  return out;
}
const DEMO = buildDemo();

/* ------------------------------------------------------------------ */
/* timeline state                                                      */
/* ------------------------------------------------------------------ */
let endMs = Date.now(); // the playhead: the window ends here
const alertTime = (a) => {
  const t = Date.parse(a?.timestamp || a?.created_at || '');
  return Number.isFinite(t) ? t : null;
};
const inWindow = (a) => {
  const t = alertTime(a);
  if (t === null) return true;
  return t <= endMs && t >= endMs - SPAN * HOUR;
};

let ALL = [];
const origSetAlerts = AlertMap.prototype.setAlerts;
AlertMap.prototype.setAlerts = function (list, sel) {
  window.__amap = this;
  ALL = (Array.isArray(list) ? list : []).concat(DEMO);
  return origSetAlerts.call(this, ALL.filter(inWindow), sel);
};

let raf = 0;
function applyFilter() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const m = window.__amap;
    if (m) origSetAlerts.call(m, ALL.filter(inWindow), null);
  });
}

/* ------------------------------------------------------------------ */
/* the slider UI                                                       */
/* ------------------------------------------------------------------ */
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
  panel.setAttribute('aria-label', 'الشريط الزمني — آخر 24 ساعة');
  panel.innerHTML = `
    <div class="pv-tl-head">
      <span class="pv-tl-title">آخر 24 ساعة</span>
      <span class="pv-tl-badge">معاينة · بيانات تجريبية</span>
    </div>
    <div class="pv-tl-read">
      <span class="pv-tl-count" id="pvCount">—</span>
      <span class="pv-tl-last" id="pvLast"></span>
    </div>
    <div class="pv-tl-rail" id="pvRail">
      <div class="pv-tl-window" id="pvWindow"></div>
      <div class="pv-tl-bars" id="pvBars"></div>
      <input id="pvRange" class="pv-tl-range" type="range" min="0" max="${SPAN}" step="0.25" value="0"
             aria-label="اختر الساعة" />
    </div>
    <div class="pv-tl-ticks" id="pvTicks">
      <span>الآن</span><span>قبل 6 س</span><span>قبل 12 س</span><span>قبل 18 س</span><span>قبل 24 س</span>
    </div>`;
  wrap.appendChild(panel);

  const range = panel.querySelector('#pvRange');
  range.addEventListener('input', () => {
    endMs = Date.now() - Number(range.value) * HOUR;
    applyFilter();
    paint();
  });

  const bars = panel.querySelector('#pvBars');
  for (let i = 0; i < SPAN; i++) bars.appendChild(el('i'));
  paint();
  setInterval(paint, 60_000);
}

function hourCounts() {
  const now = Date.now();
  const counts = new Array(SPAN).fill(0);
  for (const a of ALL) {
    const t = alertTime(a);
    if (t === null) continue;
    const back = Math.floor((now - t) / HOUR);
    if (back >= 0 && back < SPAN) counts[back] += 1;
  }
  return counts;
}

function paint() {
  const panel = document.getElementById('pvTl');
  if (!panel) return;
  const counts = hourCounts();
  const max = Math.max(1, ...counts);
  const bars = panel.querySelectorAll('#pvBars i');
  bars.forEach((b, i) => {
    const h = counts[i] / max;
    b.style.height = `${Math.round(6 + h * 30)}px`;
    b.classList.toggle('on', counts[i] > 0);
    // bars newer than the playhead are outside the window
    b.classList.toggle('dim', i * HOUR < Date.now() - endMs - HOUR);
  });

  const backHours = (Date.now() - endMs) / HOUR;
  const win = panel.querySelector('#pvWindow');
  win.style.width = `${Math.max(0, 100 - (backHours / SPAN) * 100)}%`;

  const shown = ALL.filter(inWindow);
  const count = shown.length;
  panel.querySelector('#pvCount').textContent =
    count === 0 ? 'لا تنبيهات في هذه النافذة' : `${count} تنبيه · حتى ${fmtTime(endMs)}`;

  const upto = shown
    .map((a) => ({ a, t: alertTime(a) }))
    .filter((x) => x.t !== null)
    .sort((x, y) => y.t - x.t)[0];
  const lastEl = panel.querySelector('#pvLast');
  if (upto) {
    const name = upto.a.place?.name_ar || upto.a.areas?.[0] || '—';
    lastEl.textContent = `آخر حدث: ${name} · ${fmtTime(upto.t)}`;
  } else {
    lastEl.textContent = 'آخر حدث: —';
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUI);
else buildUI();
