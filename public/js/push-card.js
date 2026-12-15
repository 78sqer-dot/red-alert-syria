// "Turn on alerts" card: offered once the visitor has seen a live alert, never to someone who already answered,
// snoozed for a week if they say later. Counts its own steps through /api/track so the offer can be judged.
// It reuses the install card's look, so nothing about the map itself changes.
const KEY = 'ras-pushcard';
const DAY = 86_400_000;

const L = document.documentElement.lang === 'en'
  ? {
    title: 'Get alerts the moment they happen',
    sub: 'Allow notifications and this browser tells you when a new alert is published — even with the map closed.',
    go: 'Turn on alerts',
    later: 'Later',
    done: 'Notifications are on',
    denied: 'Notifications are blocked in your browser settings.',
  }
  : {
    title: 'وصلك التنبيه أول بأول',
    sub: 'اسمح بالإشعارات وهاد المتصفح بيخبّرك أول ما ينشر تنبيه جديد — حتى لو الخريطة مسكّرة.',
    go: 'شغّل الإشعارات',
    later: 'بعدين',
    done: 'الإشعارات صارت مفعّلة',
    denied: 'الإشعارات محجوبة من إعدادات المتصفح.',
  };

const track = (event) => {
  try {
    const body = JSON.stringify({ event });
    if (navigator.sendBeacon) { navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' })); return; }
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* counting never blocks the page */ }
};

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (patch) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch })); } catch { /* ignore */ } };

let card = null;
let ctx = null;

function hide() {
  if (!card) return;
  const c = card;
  card = null;
  c.classList.remove('show');
  setTimeout(() => c.remove(), 260);
}

function eligible() {
  if (!ctx || card) return false;
  if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) return false;
  if (Notification.permission !== 'default') return false; // already allowed or blocked: nothing to offer
  const s = load();
  if (s.until && Date.now() < s.until) return false;
  return true;
}

export function showPushCard() {
  if (!eligible()) return false;
  const { icon, esc, enable } = ctx;
  card = document.createElement('div');
  card.className = 'inst-card';
  card.id = 'pushCard';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', L.title);
  card.innerHTML = `<button class="inst-x" data-p="close" aria-label="close">${icon('x', 16)}</button>
    <div class="inst-head"><img src="/img/icon-192.png" alt="" width="46" height="46"/><div><h4>${esc(L.title)}</h4></div></div>
    <p class="inst-sub">${esc(L.sub)}</p>
    <div class="inst-btns"><button class="btn-red inst-go" data-p="go">${icon('bell', 18)}${esc(L.go)}</button><button class="btn-text" data-p="later">${esc(L.later)}</button></div>`;
  card.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const a = b.dataset.p;
    if (a === 'close') { save({ until: Date.now() + 7 * DAY }); track('push_card_close'); hide(); return; }
    if (a === 'later') { save({ until: Date.now() + 7 * DAY }); track('push_card_later'); hide(); return; }
    if (a === 'go') {
      try {
        const ok = await enable();
        if (ok) { track('push_optin'); save({ until: Date.now() + 3650 * DAY }); ctx.toast(L.done); }
        else if (Notification.permission === 'denied') { track('push_denied'); ctx.toast(L.denied); }
        else track('push_fail');
      } catch { track('push_fail'); }
      hide();
    }
  });
  (document.getElementById('app') || document.body).appendChild(card);
  requestAnimationFrame(() => requestAnimationFrame(() => card && card.classList.add('show')));
  save({ shown: (load().shown || 0) + 1, lastShown: Date.now() });
  track('push_card_shown');
  return true;
}

/** Called by the map once alerts are on screen; shows the offer the first time only. */
export function maybeOfferPush() {
  if (!eligible()) return;
  const s = load();
  if (s.shown) return; // one offer per browser unless the visitor asks for it again from the menu
  showPushCard();
}

export function initPushCard(c) { ctx = c; }
