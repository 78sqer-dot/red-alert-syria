// Control app — client. Talks only to /api/app/* with a session token.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TOKEN_KEY = 'ras.control.token';
const THEME_KEY = 'ras.control.theme';
const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

const state = {
  token: localStorage.getItem(TOKEN_KEY) || '',
  tab: 'news', mode: 'feed', q: '',
  news: [], pending: [], types: [], home: null,
  publishing: null, stats: null, bots: null, jobs: null,
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dparts = (ms = Date.now()) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Damascus', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));

function hm(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Damascus', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
}
const dateKey = (ms) => { const p = dparts(ms); return `${p.year}-${p.month}-${p.day}`; };
function when(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = dateKey(d.getTime());
  const t = dateKey(Date.now()), y = dateKey(Date.now() - 86400000);
  if (p === t) return `اليوم ${hm(iso)}`;
  if (p === y) return `أمس ${hm(iso)}`;
  const [, m, day] = p.split('-');
  return `${Number(day)} ${MONTHS[Number(m) - 1]} · ${hm(iso)}`;
}
const todayLabel = () => { const p = dparts(); return `${Number(p.day)} ${MONTHS[Number(p.month) - 1]}`; };
const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* ignore */ } };

function toast(msg, { kind = '', action = null, ms = 3200 } = {}) {
  const el = $('#toast');
  $('#toast-text').textContent = msg;
  el.className = `toast show ${kind}`;
  el.querySelector('svg use').setAttribute('href', kind === 'bad' ? '#i-close' : '#i-check');
  $$('#toast button').forEach((b) => b.remove());
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.addEventListener('click', () => { el.classList.remove('show'); action.run(); });
    el.appendChild(b);
  }
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), ms);
}

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/app${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(state.token ? { authorization: `Bearer ${state.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { logout(); throw new Error('unauthorized'); }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok) {
    const e = new Error(data?.message || data?.error || `HTTP ${res.status}`);
    e.code = data?.error;
    throw e;
  }
  return data;
}

// ---------------------------------------------------------------- theme
function applyTheme(mode) {
  const dark = mode !== 'light';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').setAttribute('content', dark ? '#08090b' : '#f4f5f7');
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
}
function toggleTheme() {
  applyTheme(localStorage.getItem(THEME_KEY) === 'light' ? 'dark' : 'light');
  buzz(8);
}

// ---------------------------------------------------------------- auth
function showLogin(msg = '') {
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#login-err').textContent = msg;
  setTimeout(() => $('#pw')?.focus(), 80);
}
function logout() {
  state.token = '';
  localStorage.removeItem(TOKEN_KEY);
  showLogin('');
}

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#login-btn');
  const pw = $('#pw').value;
  if (!pw) return;
  btn.disabled = true; btn.textContent = '...';
  try {
    const out = await api('/login', { method: 'POST', body: { password: pw } });
    state.token = out.token;
    localStorage.setItem(TOKEN_KEY, out.token);
    $('#pw').value = '';
    buzz(14);
    await boot();
  } catch (err) {
    $('#login-err').textContent = { bad_password: 'كلمة السر غلط', too_many: 'محاولات كتير — جرّب بعد ربع ساعة', not_configured: 'التطبيق بعدو غير مهيّأ على السيرفر' }[err.code] || 'ما قدرت أدخل — جرّب مرة تانية';
  } finally {
    btn.disabled = false; btn.textContent = 'دخول';
  }
});

// ---------------------------------------------------------------- sheet
let sheetSeq = 0;
function openSheet(html) {
  sheetSeq += 1; // cancels any pending close cleanup, so a sheet opened right after a close is not wiped
  $('#sheet-body').innerHTML = html;
  const wrap = $('#sheet-wrap');
  wrap.hidden = false;
  requestAnimationFrame(() => wrap.classList.add('open'));
  document.body.style.overflow = 'hidden';
  return $('#sheet-body');
}
function closeSheet() {
  const wrap = $('#sheet-wrap');
  const my = ++sheetSeq;
  wrap.classList.remove('open');
  document.body.style.overflow = '';
  setTimeout(() => {
    if (sheetSeq !== my) return;
    wrap.hidden = true;
    $('#sheet-body').innerHTML = '';
  }, 380);
}
$('#backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

function confirmSheet({ title, note, confirmLabel = 'تأكيد', onConfirm }) {
  const box = openSheet(`
    <h2>${esc(title)}</h2>
    <div class="confirm-note">${esc(note)}</div>
    <div class="sheet-actions">
      <button class="btn quiet" data-no>إلغاء</button>
      <button class="btn primary" data-yes>${esc(confirmLabel)}</button>
    </div>`);
  box.querySelector('[data-no]').addEventListener('click', closeSheet);
  box.querySelector('[data-yes]').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.disabled = true; b.textContent = '...';
    try { await onConfirm(); closeSheet(); } catch (err) { b.disabled = false; b.textContent = confirmLabel; toast(err.message || 'ما زبط', { kind: 'bad' }); }
  });
}

// ---------------------------------------------------------------- shell
const TABS = {
  news: { title: 'الأخبار', sub: () => `${todayLabel()}${state.home ? ` · ${state.home.publishedToday} منشور اليوم` : ''}`, actions: () => headerIcons() },
  publish: { title: 'النشر', sub: () => (state.publishing ? (state.publishing.on ? 'النشر التلقائي شغّال' : 'النشر التوقّف') : ''), actions: () => headerIcons() },
  stats: { title: 'الأرقام', sub: () => state.home?.channel || '', actions: () => headerIcons() },
  bots: { title: 'البوتات', sub: () => (state.bots ? `${state.bots.bots.filter((b) => b.on).length} شغّالة من ${state.bots.bots.length}` : ''), actions: () => headerIcons() },
  jobs: { title: 'الوظائف', sub: () => (state.jobs ? `${state.jobs.jobs.length} منشورة` : ''), actions: () => headerIcons(true) },
};
function headerIcons(withAdd = false) {
  return `${withAdd ? '<button class="ico-btn accent" data-act="add-job" aria-label="وظيفة جديدة"><svg class="ic"><use href="#i-plus"/></svg></button>' : ''}
    <button class="ico-btn" data-act="theme" aria-label="المظهر"><svg class="ic"><use href="#i-${localStorage.getItem(THEME_KEY) === 'light' ? 'moon' : 'sun'}"/></svg></button>
    <button class="ico-btn" data-act="logout" aria-label="خروج"><svg class="ic"><use href="#i-out"/></svg></button>`;
}
function paintHeader() {
  const t = TABS[state.tab];
  $('#h-title').textContent = t.title;
  $('#h-sub').textContent = t.sub();
  $('#h-actions').innerHTML = t.actions();
  $('#fab').hidden = state.tab !== 'news';
}
$('#h-actions').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  if (b.dataset.act === 'theme') return toggleTheme();
  if (b.dataset.act === 'logout') { if (confirm('تسجيل الخروج؟')) logout(); return; }
  if (b.dataset.act === 'add-job') return openJobSheet();
});

$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b || b.dataset.tab === state.tab) return;
  buzz(6);
  state.tab = b.dataset.tab;
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === state.tab));
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  render();
});
$('#fab').addEventListener('click', () => { buzz(8); openNewsSheet(); });

// condensed header on scroll
let lastY = 0;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  $('#hdr').classList.toggle('condensed', y > 26);
  lastY = y;
}, { passive: true });

// ---------------------------------------------------------------- render
async function render() {
  paintHeader();
  const view = $('#view');
  if (state.tab === 'news') return renderNews(view);
  if (state.tab === 'publish') return renderPublish(view);
  if (state.tab === 'stats') return renderStats(view);
  if (state.tab === 'bots') return renderBots(view);
  if (state.tab === 'jobs') return renderJobs(view);
}
const sk = (n = 4) => Array.from({ length: n }, () => '<div class="sk sk-card"></div>').join('');
const empty = (t, icon = 'i-feed') => `<div class="empty"><svg class="ic"><use href="#${icon}"/></svg><div class="t">${esc(t)}</div></div>`;

// ---------------------------------------------------------------- news
async function renderNews(view) {
  const m = state.home || {};
  view.innerHTML = `
    <div class="metrics">
      <div class="m"><div class="v">${m.publishedToday ?? '—'}</div><div class="l">منشور اليوم</div></div>
      <div class="m"><div class="v">${m.onMap ?? '—'}</div><div class="l">عالخريطة</div></div>
      <div class="m"><div class="v">${m.viewsToday ?? '—'}</div><div class="l">زيارة اليوم</div></div>
    </div>
    <div class="seg">
      <button data-mode="feed" class="${state.mode === 'feed' ? 'on' : ''}">المنشور</button>
      <button data-mode="pending" class="${state.mode === 'pending' ? 'on' : ''}">المعلّق${state.pending.length ? `<span class="n">${state.pending.length}</span>` : ''}</button>
    </div>
    ${state.mode === 'feed' ? '<div id="feed" class="feed">' + sk(5) + '</div>' : '<div id="pending">' + sk(2) + '</div>'}
  `;
  view.querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    state.mode = b.dataset.mode; buzz(6); renderNews(view);
  });
  if (state.mode === 'feed') await loadFeed(); else await loadPending();
}

async function loadFeed() {
  const box = $('#feed');
  if (!box) return;
  try {
    const out = await api('/news');
    state.news = out.news;
    if (!out.news.length) { box.innerHTML = empty('ما في أخبار بالآخر ٧٢ ساعة'); return; }
    box.innerHTML = out.news.map(feedCard).join('');
    $$('.swipe', box).forEach(bindSwipe);
    $$('.card', box).forEach((card) => {
      card.addEventListener('click', () => {
        if (card.dataset.open === '1') { closeSwipes(); return; }
        openItemActions(card.closest('.swipe').dataset.id);
      });
      bindLongPress(card, () => openItemActions(card.closest('.swipe').dataset.id));
    });
  } catch {
    box.innerHTML = empty('ما قدرت أجيب الأخبار', 'i-refresh');
  }
}

function feedCard(n) {
  const dot = n.onChannel ? 'ok' : n.channelStatus === 'failed' ? 'warn' : '';
  const chip = n.onChannel ? '<span class="chip ok">على القناة</span>' : n.channelStatus === 'failed' ? '<span class="chip warn">فشل النشر</span>' : '<span class="chip">بلا قناة</span>';
  return `
    <div class="swipe" data-id="${esc(n.id)}">
      <div class="acts">
        <button class="edit" data-edit><svg class="ic"><use href="#i-edit"/></svg>تعديل</button>
        <button class="del" data-del><svg class="ic"><use href="#i-trash"/></svg>حذف</button>
      </div>
      <article class="card">
        <div class="top"><span class="dot ${dot}"></span>${esc(when(n.at))}${n.onChannel ? '' : ' · لم ينشر'}</div>
        <h3>${esc(n.title)}</h3>
        <div class="meta">
          ${n.place ? `<span>${esc(n.place)}</span>` : ''}
          <span class="chip">${esc(n.typeAr)}</span>
          ${chip}
        </div>
      </article>
    </div>`;
}

function closeSwipes(except = null) {
  $$('.swipe').forEach((s) => {
    if (s === except) return;
    const c = s.querySelector('.card');
    c.style.transform = '';
    c.dataset.open = '';
    s.classList.remove('open');
  });
}

function bindSwipe(el) {
  const card = el.querySelector('.card');
  el.querySelector('[data-edit]').addEventListener('click', (e) => {
    e.stopPropagation();
    const n = state.news.find((x) => x.id === el.dataset.id);
    closeSwipes(); openNewsSheet(n);
  });
  el.querySelector('[data-del]').addEventListener('click', (e) => {
    e.stopPropagation();
    const n = state.news.find((x) => x.id === el.dataset.id);
    closeSwipes(); askDeleteNews(n);
  });
  let sx = 0, sy = 0, base = 0, dx = 0, lock = null;
  el.addEventListener('touchstart', (e) => {
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; lock = null;
    base = card.dataset.open === '1' ? -132 : 0; dx = base;
    card.style.transition = 'none';
    closeSwipes(el);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    const mx = t.clientX - sx, my = t.clientY - sy;
    if (lock === null) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
    }
    if (lock !== 'x') return;
    dx = Math.max(-140, Math.min(0, base + mx));
    card.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  el.addEventListener('touchend', () => {
    card.style.transition = '';
    const open = dx < -62;
    card.style.transform = open ? 'translateX(-132px)' : '';
    card.dataset.open = open ? '1' : '';
    el.classList.toggle('open', open);
    if (open) buzz(6);
  });
}

function bindLongPress(el, fn) {
  let timer = null, moved = false, sx = 0, sy = 0;
  el.addEventListener('touchstart', (e) => {
    moved = false; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    timer = setTimeout(() => { if (!moved) { buzz(16); fn(); } }, 460);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (Math.abs(e.touches[0].clientX - sx) > 9 || Math.abs(e.touches[0].clientY - sy) > 9) { moved = true; clearTimeout(timer); }
  }, { passive: true });
  el.addEventListener('touchend', () => clearTimeout(timer));
}

function openItemActions(id) {
  const n = state.news.find((x) => x.id === id);
  if (!n) return;
  buzz(6);
  const box = openSheet(`
    <h2>${esc(n.title)}</h2>
    <p class="sub">${esc(n.typeAr)}${n.place ? ` · ${esc(n.place)}` : ''} · ${esc(when(n.at))}</p>
    ${n.description ? `<div style="background:var(--surface2);border-radius:16px;padding:14px;font-size:13.5px;line-height:1.8">${esc(n.description)}</div>` : ''}
    <div class="action-list" style="margin-top:14px">
      <button data-a="open"><svg class="ic"><use href="#i-link"/></svg> افتح على الخريطة</button>
      <button data-a="edit"><svg class="ic"><use href="#i-edit"/></svg> تعديل الخبر</button>
      ${!n.onChannel && n.channelStatus === 'failed' ? '<button data-a="repost"><svg class="ic"><use href="#i-refresh"/></svg> أعد النشر على القناة</button>' : ''}
      <button data-a="delete" class="danger"><svg class="ic"><use href="#i-trash"/></svg> احذف الخبر</button>
    </div>`);
  box.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async () => {
    const a = b.dataset.a;
    if (a === 'open') { window.open(n.url, '_blank', 'noopener'); return; }
    if (a === 'edit') return openNewsSheet(n);
    if (a === 'repost') {
      b.disabled = true;
      try { await api(`/news/${n.id}/repost`, { method: 'POST' }); toast('انشر عالقناة'); closeSheet(); refreshAll(); }
      catch (e) { toast(e.message || 'ما زبط', { kind: 'bad' }); b.disabled = false; }
      return;
    }
    if (a === 'delete') { closeSheet(); setTimeout(() => askDeleteNews(n), 240); }
  }));
}

function askDeleteNews(n) {
  confirmSheet({
    title: 'حذف الخبر؟',
    note: 'بينحذف من القناة ومن الخريطة مع بعض، وما بينرجع بضغطة. إذا بس بدك تعدّل النص، اختَر «تعديل».',
    confirmLabel: 'احذف',
    onConfirm: async () => {
      await api(`/news/${n.id}`, { method: 'DELETE' });
      toast('انحذف من القناة والخريطة');
      buzz(18);
      refreshAll();
    },
  });
}

async function loadPending() {
  const box = $('#pending');
  if (!box) return;
  try {
    const out = await api('/pending');
    state.pending = out.pending;
    paintBadge(out.count);
    if (!out.pending.length) { box.innerHTML = empty('ما في خبر معلّق — كل شي منشور', 'i-check'); return; }
    box.innerHTML = out.pending.map(pendingCard).join('');
    $$('[data-pid]', box).forEach((card) => {
      const id = card.dataset.pid;
      card.querySelector('[data-approve]').addEventListener('click', (e) => decide(id, 'approve', e.currentTarget));
      card.querySelector('[data-reject]').addEventListener('click', (e) => decide(id, 'reject', e.currentTarget));
    });
  } catch {
    box.innerHTML = empty('ما قدرت أجيب المعلّق', 'i-refresh');
  }
}

function pendingCard(p) {
  return `
    <article class="pcard" data-pid="${esc(p.id)}">
      <div class="meta">
        <span class="chip bad">${esc(p.typeAr)}</span>
        ${p.where ? `<span class="chip">${esc(p.where)}</span>` : ''}
        ${p.held ? '<span class="chip warn">محجوز</span>' : ''}
        <span class="dim" style="font-size:11.5px">${esc(when(p.at))}</span>
      </div>
      <div class="body">${esc(p.body || p.headline)}</div>
      ${p.sources?.length ? `<div class="dim" style="font-size:11.5px;margin:-6px 0 12px">المصادر: ${esc(p.sources.join('، '))}</div>` : ''}
      <div class="row2">
        <button class="btn ok" data-approve><svg class="ic" style="width:18px;height:18px"><use href="#i-check"/></svg> انشر</button>
        <button class="btn bad" data-reject><svg class="ic" style="width:18px;height:18px"><use href="#i-close"/></svg> ارفض</button>
      </div>
    </article>`;
}

async function decide(id, action, btn) {
  if (action === 'reject') {
    confirmSheet({
      title: 'رفض الخبر؟',
      note: 'بينشال من المعلّق وما بينشر عالقناة ولا عالخريطة.',
      confirmLabel: 'ارفض',
      onConfirm: () => runDecision(id, action, null),
    });
    return;
  }
  await runDecision(id, action, btn);
}
async function runDecision(id, action, btn) {
  const card = btn ? btn.closest('.pcard') : null;
  if (card) card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  if (btn) btn.textContent = action === 'approve' ? 'عم ينشر…' : '…';
  try {
    const out = await api(`/pending/${id}/${action}`, { method: 'POST' });
    buzz(16);
    if (action === 'approve') toast(out.channel?.status === 'confirmed' ? 'انشر عالقناة والخريطة' : 'انحفظ — تأكد من القناة');
    else toast('انرفض');
    if (card) { card.style.transition = 'opacity .22s, transform .22s'; card.style.opacity = '0'; card.style.transform = 'scale(.97)'; }
    setTimeout(() => { refreshAll(); }, 220);
  } catch (e) {
    toast(e.message || 'ما زبط', { kind: 'bad' });
    if (card) card.querySelectorAll('button').forEach((b) => { b.disabled = false; });
  }
}

function paintBadge(n) {
  const b = $('#badge');
  if (n > 0) { b.hidden = false; b.textContent = n > 9 ? '9+' : String(n); } else b.hidden = true;
}

// ---------------------------------------------------------------- news form
async function openNewsSheet(existing = null) {
  if (!state.types.length) { try { state.types = (await api('/types')).types; } catch { state.types = []; } }
  let type = existing?.type || 'breaking';
  let placeSel = null;
  const box = openSheet(`
    <h2>${existing ? 'تعديل الخبر' : 'خبر جديد'}</h2>
    <p class="sub">${existing ? 'التعديل بيغيّر نفس المنشور عالقناة والخريطة' : 'بينشر عالقناة وعلى الخريطة بمنشور واحد'}</p>
    <span class="lbl">النوع</span>
    <div class="chips-row" id="types">${state.types.map((x) => `<button data-type="${esc(x.key)}" class="${x.key === type ? 'on' : ''}">${esc(x.ar)}</button>`).join('')}</div>
    <span class="lbl">المكان</span>
    <input class="inp" id="pq" placeholder="اكتب اسم البلدة أو المدينة" autocomplete="off" />
    <div id="pres"></div>
    <span class="lbl">العنوان ${existing ? '' : '<span class="dim" style="font-weight:400">— اختياري، بيكتب لحاله من النوع والمكان</span>'}</span>
    <input class="inp" id="ntitle" maxlength="160" placeholder="غارة جوية — كفرنبل" value="${esc(existing?.title || '')}" />
    <span class="lbl">النص</span>
    <textarea class="ta" id="ntext" maxlength="900" placeholder="نص الخبر بجملة أو جملتين…">${esc(existing?.description || '')}</textarea>
    <div class="sheet-actions">
      ${existing ? '' : '<button class="btn quiet" id="prev">معاينة</button>'}
      <button class="btn primary" id="save">${existing ? 'حفظ' : 'انشر'}</button>
    </div>
    <p class="err" id="nerr"></p>
  `);

  box.querySelector('#types').addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]');
    if (!b) return;
    type = b.dataset.type;
    $$('#types button', box).forEach((x) => x.classList.toggle('on', x.dataset.type === type));
    buzz(5);
  });

  const pq = box.querySelector('#pq'), pres = box.querySelector('#pres');
  let timer;
  pq.addEventListener('input', () => {
    clearTimeout(timer);
    const q = pq.value.trim();
    if (q.length < 2) { pres.innerHTML = ''; return; }
    timer = setTimeout(async () => {
      try {
        const res = await api(`/places?q=${encodeURIComponent(q)}`);
        pres.innerHTML = res.places.length
          ? `<div class="results">${res.places.map((p) => `<button data-pid="${p.kind === 'place' ? p.id : ''}" data-gov="${p.kind === 'gov' ? p.code : ''}"><span>${esc(p.name)}</span><span class="g">${esc(p.govName || '')}</span></button>`).join('')}</div>`
          : '<p class="dim" style="font-size:12.5px;margin:10px 2px">ما لقيت مكان بهالاسم</p>';
        $$('[data-pid]', pres).forEach((b) => b.addEventListener('click', () => {
          placeSel = b.dataset.pid ? { placeId: b.dataset.pid } : { govCode: b.dataset.gov };
          pres.innerHTML = `<div class="picked"><svg class="ic" style="width:17px;height:17px"><use href="#i-check"/></svg> ${esc(b.querySelector('span').textContent)}</div>`;
          pq.value = b.querySelector('span').textContent;
          buzz(8);
        }));
      } catch { pres.innerHTML = ''; }
    }, 260);
  });

  const err = box.querySelector('#nerr');
  const payload = () => ({
    type,
    ...(placeSel?.placeId ? { placeId: Number(placeSel.placeId) } : {}),
    ...(placeSel?.govCode ? { govCode: placeSel.govCode } : {}),
    title: box.querySelector('#ntitle').value.trim() || undefined,
    text: box.querySelector('#ntext').value.trim(),
  });

  box.querySelector('#prev')?.addEventListener('click', async (e) => {
    const b = e.currentTarget, p = payload();
    if (!p.text) return (err.textContent = 'اكتب نص الخبر');
    if (!p.placeId && !p.govCode) return (err.textContent = 'اختر المكان');
    b.disabled = true; const old = b.innerHTML; b.innerHTML = 'عم يجهّز…';
    try { await api('/news/preview', { method: 'POST', body: p }); toast('وصلت المعاينة على تيليغرام'); buzz(10); }
    catch (e2) { err.textContent = e2.message || 'ما زبطت المعاينة'; }
    finally { b.disabled = false; b.innerHTML = old; }
  });

  box.querySelector('#save').addEventListener('click', async (e) => {
    const b = e.currentTarget, p = payload();
    err.textContent = '';
    if (!p.text || p.text.length < 8) return (err.textContent = 'نص الخبر قصير كتير');
    if (!existing && !p.placeId && !p.govCode) return (err.textContent = 'اختر المكان — كل خبر لازم يكون عالخريطة');
    b.disabled = true; const old = b.innerHTML; b.innerHTML = existing ? 'عم يحفظ…' : 'عم ينشر…';
    try {
      if (existing) { await api(`/news/${existing.id}`, { method: 'PATCH', body: p }); toast('تعدّل عالقناة والخريطة'); }
      else {
        const res = await api('/news', { method: 'POST', body: p });
        toast(res.channel?.status === 'confirmed' ? 'انشر عالقناة والخريطة' : 'انحفظ عالخريطة — راجع القناة');
      }
      buzz(18); closeSheet(); state.mode = 'feed'; state.tab = 'news';
      $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === 'news'));
      refreshAll();
    } catch (e2) {
      err.textContent = e2.message || 'ما زبط — جرّب مرة تانية';
      b.disabled = false; b.innerHTML = old;
    }
  });
}

// ---------------------------------------------------------------- publish
async function renderPublish(view) {
  view.innerHTML = `<div class="pubcard" id="pubcard">${sk(1)}</div><div class="timeline" id="tl">${sk(4)}</div>`;
  try {
    const out = await api('/publishing');
    state.publishing = out;
    paintHeader();
    $('#pubcard').outerHTML = `
      <div class="pubcard" id="pubcard">
        <div class="row">
          <div style="flex:1">
            <h3>النشر التلقائي</h3>
            <div class="st" id="pubst">${out.on ? 'شغّال — الأخبار بتنشر لحالها' : 'موقوف — الأخبار بتنحجز'}</div>
          </div>
          <button class="sw ${out.on ? 'on' : ''}" id="pubsw" aria-label="النشر التلقائي"></button>
        </div>
      </div>`;
    const tl = $('#tl');
    tl.innerHTML = out.today.length
      ? out.today.map((x, i) => `
        <div class="titem ${i === 0 ? 'live' : ''}">
          <div class="time">${esc(hm(x.at))}${x.onChannel ? '' : ' · بلا قناة'}</div>
          <div class="tt">${esc(x.title || 'خبر محذوف')}</div>
        </div>`).join('')
      : empty('ما نُشر شي اليوم بعد', 'i-clock');
    $('#pubsw').addEventListener('click', async (e) => {
      const sw = e.currentTarget, next = !sw.classList.contains('on');
      sw.classList.add('busy');
      try {
        const res = await api('/publishing', { method: 'POST', body: { on: next } });
        sw.classList.toggle('on', res.on);
        state.publishing.on = res.on;
        $('#pubst').textContent = res.on ? 'شغّال — الأخبار بتنشر لحالها' : 'موقوف — الأخبار بتنحجز';
        paintHeader();
        buzz(14);
        toast(res.on ? 'النشر التلقائي رجع' : 'النشر التلقائي موقوف', { action: { label: 'تراجع', run: async () => { await api('/publishing', { method: 'POST', body: { on: !res.on } }); render(); } } });
      } catch { toast('ما زبط', { kind: 'bad' }); } finally { sw.classList.remove('busy'); }
    });
  } catch {
    $('#tl').innerHTML = empty('ما قدرت أجيب سجل النشر', 'i-refresh');
  }
}

// ---------------------------------------------------------------- stats
async function renderStats(view) {
  view.innerHTML = sk(2);
  try {
    const s = await api('/stats');
    state.stats = s;
    const max = Math.max(1, ...s.views.days.map((d) => d.n));
    view.innerHTML = `
      <div class="hero">
        <div class="big">${s.followers == null ? '—' : Number(s.followers).toLocaleString('en-US')}</div>
        <div class="cap">متابعين القناة${s.followers == null && s.followersWhy ? ' · تعذّر القراءة' : ''}</div>
        <div class="spark">${s.views.days.map((d, i) => `<div class="b ${i === s.views.days.length - 1 ? 'now' : ''}" style="height:${Math.max(5, Math.round((d.n / max) * 100))}%"></div>`).join('')}</div>
        <div class="spark-l">${s.views.days.map((d) => `<span>${esc(d.date.slice(8))}</span>`).join('')}</div>
      </div>
      <div class="metrics" style="margin-bottom:14px">
        <div class="m"><div class="v">${s.views.today.toLocaleString('en-US')}</div><div class="l">زيارات اليوم</div></div>
        <div class="m"><div class="v">${s.published.today}</div><div class="l">منشورات اليوم</div></div>
        <div class="m"><div class="v">${s.alertsOnMap}</div><div class="l">عالخريطة</div></div>
      </div>
      <div class="lbl">أكثر الأخبار قراءة · آخر ٤٥ يوم</div>
      <div class="list">
        ${s.reads.length ? s.reads.map((r, i) => `<div class="rank"><span class="i">${i + 1}</span><span class="tt">${esc(r.title)}</span><span class="n">${r.n.toLocaleString('en-US')}</span></div>`).join('') : '<div style="padding:22px;text-align:center" class="dim">ما في قراءات مسجّلة بعد — العدّ بيبلّش من اليوم</div>'}
      </div>
      <p class="dim" style="font-size:11.5px;margin:14px 4px 0">إجمالي المنشورات ${Number(s.published.total).toLocaleString('en-US')} · مشتركي الإشعارات ${s.pushSubscribers}</p>
    `;
  } catch {
    view.innerHTML = empty('ما قدرت أجيب الأرقام', 'i-refresh');
  }
}

// ---------------------------------------------------------------- bots
async function renderBots(view) {
  view.innerHTML = sk(3);
  try {
    const out = await api('/bots');
    state.bots = out;
    paintHeader();
    const group = (keys) => out.bots.filter((b) => keys.includes(b.key));
    const rowHtml = (b) => `
      <div class="li">
        <span class="led ${b.on ? 'on' : 'off'}"></span>
        <div class="grow">
          <div class="t">${esc(b.name)}</div>
          <div class="s">${b.on ? 'شغّال' : 'واقف'}${b.note ? ` · ${esc(b.note)}` : ''}${b.detail ? ` · ${esc(b.detail)}` : ''}</div>
        </div>
        ${b.switchable ? `<button class="sw ${b.on ? 'on' : ''}" data-bot="${esc(b.key)}" aria-label="${esc(b.name)}"></button>` : `<span class="chip ${b.on ? 'ok' : ''}">${b.on ? 'شغّال' : 'واقف'}</span>`}
      </div>`;
    view.innerHTML = `
      <div class="lbl" style="margin-top:4px">الرصد</div>
      <div class="list">${group(['news', 'jobs', 'army']).map(rowHtml).join('')}</div>
      <div class="lbl">المحتوى والتنبيهات</div>
      <div class="list">${group(['quakes', 'weather', 'fajr', 'prices', 'schedule']).map(rowHtml).join('')}</div>
      ${out.telegram ? `<p class="dim" style="font-size:11.5px;margin:14px 4px">بوت النشر على تيليغرام: ${out.telegram.lastError ? `آخر خطأ ${esc(when(out.telegram.lastErrorAt))}` : 'ما في خطأ مسجّل'}</p>` : ''}
    `;
    $$('[data-bot]', view).forEach((sw) => sw.addEventListener('click', async () => {
      const next = !sw.classList.contains('on');
      sw.classList.add('busy');
      try {
        const res = await api(`/bots/${sw.dataset.bot}`, { method: 'POST', body: { on: next } });
        sw.classList.toggle('on', res.on);
        const row = sw.closest('.li');
        row.querySelector('.led').className = `led ${res.on ? 'on' : 'off'}`;
        row.querySelector('.s').textContent = res.on ? 'شغّال — شغّلته من التطبيق' : 'واقف — وقّفته من التطبيق';
        buzz(12);
        toast(res.on ? 'شغّلته' : 'وقّفته', { action: { label: 'تراجع', run: async () => { await api(`/bots/${sw.dataset.bot}`, { method: 'POST', body: { on: !res.on } }); render(); } } });
      } catch { toast('ما زبط', { kind: 'bad' }); } finally { sw.classList.remove('busy'); }
    }));
  } catch {
    view.innerHTML = empty('ما قدرت أجيب حالة البوتات', 'i-refresh');
  }
}

// ---------------------------------------------------------------- jobs
async function renderJobs(view) {
  view.innerHTML = `<div id="jlist">${sk(3)}</div>`;
  try {
    const out = await api('/jobs');
    state.jobs = out;
    paintHeader();
    const box = $('#jlist');
    if (!out.jobs.length) { box.innerHTML = empty('ما في وظائف منشورة', 'i-brief'); return; }
    box.innerHTML = `<div class="feed">${out.jobs.map((j) => `
      <div class="swipe" data-jid="${esc(j.id)}">
        <div class="acts"><button class="del" data-del><svg class="ic"><use href="#i-trash"/></svg>حذف</button></div>
        <article class="card">
          <div class="top"><span class="dot ${j.deadline ? 'warn' : 'ok'}"></span>${esc(when(j.at))}</div>
          <h3>${esc(j.title)}</h3>
          <div class="meta">${j.place ? `<span>${esc(j.place)}</span>` : ''}${j.deadline ? `<span class="chip warn">آخر موعد ${esc(j.deadline)}</span>` : ''}</div>
        </article>
      </div>`).join('')}</div>`;
    $$('.swipe', box).forEach((el) => {
      const card = el.querySelector('.card');
      const job = out.jobs.find((x) => x.id === el.dataset.jid);
      let sx = 0, dx = 0, lock = null, base = 0;
      el.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; lock = null; base = card.dataset.open === '1' ? -66 : 0; card.style.transition = 'none'; }, { passive: true });
      el.addEventListener('touchmove', (e) => {
        const mx = e.touches[0].clientX - sx;
        if (lock === null) { if (Math.abs(mx) < 8) return; lock = 'x'; }
        dx = Math.max(-72, Math.min(0, base + mx));
        card.style.transform = `translateX(${dx}px)`;
      }, { passive: true });
      el.addEventListener('touchend', () => {
        card.style.transition = '';
        const open = dx < -34;
        card.style.transform = open ? 'translateX(-66px)' : '';
        card.dataset.open = open ? '1' : '';
      });
      el.querySelector('[data-del]').addEventListener('click', () => {
        card.style.transform = ''; card.dataset.open = '';
        confirmSheet({
          title: 'حذف الوظيفة؟',
          note: `«${job.title}» بتشال من قسم الوظائف عالموقع. بتقدر ترجّعها بزر «تراجع» بعد الحذف.`,
          confirmLabel: 'احذف',
          onConfirm: async () => {
            await api(`/jobs/${job.id}`, { method: 'DELETE' });
            toast('انحذفت', { action: { label: 'تراجع', run: async () => {
              try { await api('/jobs', { method: 'POST', body: { title: job.title, text: job.text || job.title, placeId: job.placeId ? Number(job.placeId) : undefined, deadline: job.deadline || '' } }); toast('رجعت'); render(); }
              catch { toast('ما رجعت — أضفها من جديد', { kind: 'bad' }); }
            } } });
            render();
          },
        });
      });
    });
  } catch {
    $('#jlist').innerHTML = empty('ما قدرت أجيب الوظائف', 'i-refresh');
  }
}

async function openJobSheet() {
  const box = openSheet(`
    <h2>وظيفة جديدة</h2>
    <p class="sub">بتنشر بقسم الوظائف والخدمات عالموقع</p>
    <span class="lbl">العنوان</span>
    <input class="inp" id="jt" maxlength="120" placeholder="مطلوب محاسب — دمشق" />
    <span class="lbl">النص</span>
    <textarea class="ta" id="jx" maxlength="1200" placeholder="تفاصيل الوظيفة، الشروط، وطريقة التقديم…"></textarea>
    <span class="lbl">المكان</span>
    <input class="inp" id="jp" placeholder="اكتب اسم المدينة" autocomplete="off" />
    <div id="jres"></div>
    <span class="lbl">آخر موعد للتقديم <span class="dim" style="font-weight:400">— اختياري</span></span>
    <input class="inp" id="jd" type="date" />
    <div class="sheet-actions"><button class="btn primary" id="jsave">انشر الوظيفة</button></div>
    <p class="err" id="jerr"></p>
  `);
  let placeId = null;
  const jp = box.querySelector('#jp'), jres = box.querySelector('#jres');
  let timer;
  jp.addEventListener('input', () => {
    clearTimeout(timer);
    const q = jp.value.trim();
    if (q.length < 2) { jres.innerHTML = ''; return; }
    timer = setTimeout(async () => {
      try {
        const res = await api(`/places?q=${encodeURIComponent(q)}`);
        const places = res.places.filter((p) => p.kind === 'place');
        jres.innerHTML = places.length
          ? `<div class="results">${places.map((p) => `<button data-pid="${p.id}"><span>${esc(p.name)}</span><span class="g">${esc(p.govName || '')}</span></button>`).join('')}</div>`
          : '<p class="dim" style="font-size:12.5px;margin:10px 2px">ما لقيت مكان</p>';
        $$('[data-pid]', jres).forEach((b) => b.addEventListener('click', () => {
          placeId = b.dataset.pid;
          jres.innerHTML = `<div class="picked"><svg class="ic" style="width:17px;height:17px"><use href="#i-check"/></svg> ${esc(b.querySelector('span').textContent)}</div>`;
          jp.value = b.querySelector('span').textContent;
        }));
      } catch { jres.innerHTML = ''; }
    }, 260);
  });
  box.querySelector('#jsave').addEventListener('click', async (e) => {
    const b = e.currentTarget, err = box.querySelector('#jerr');
    const title = box.querySelector('#jt').value.trim();
    const text = box.querySelector('#jx').value.trim();
    err.textContent = '';
    if (!title) return (err.textContent = 'اكتب العنوان');
    if (text.length < 10) return (err.textContent = 'النص قصير');
    if (!placeId) return (err.textContent = 'اختر المكان');
    b.disabled = true; b.textContent = 'عم ينشر…';
    try {
      await api('/jobs', { method: 'POST', body: { title, text, placeId: Number(placeId), deadline: box.querySelector('#jd').value } });
      toast('اننشرت الوظيفة'); buzz(14); closeSheet(); render();
    } catch (e2) { err.textContent = e2.message || 'ما زبط'; b.disabled = false; b.textContent = 'انشر الوظيفة'; }
  });
}

// ---------------------------------------------------------------- pull to refresh
let pullStart = null;
$('#view').addEventListener('touchstart', (e) => { pullStart = window.scrollY <= 0 ? e.touches[0].clientY : null; }, { passive: true });
$('#view').addEventListener('touchmove', (e) => {
  if (pullStart == null) return;
  const d = e.touches[0].clientY - pullStart;
  if (d > 8 && window.scrollY <= 0) { $('#hdr').classList.add('condensed'); }
}, { passive: true });
$('#view').addEventListener('touchend', async (e) => {
  if (pullStart == null) return;
  const d = (e.changedTouches[0]?.clientY || 0) - pullStart;
  pullStart = null;
  if (d > 90 && window.scrollY <= 0) { buzz(8); await refreshAll(true); }
});

// ---------------------------------------------------------------- boot
async function refreshAll(keepScroll = false) {
  const y = window.scrollY;
  try { state.home = await api('/home'); } catch { /* keep old */ }
  try { const p = await api('/pending'); state.pending = p.pending; paintBadge(p.count); } catch { /* keep */ }
  await render();
  if (keepScroll) window.scrollTo({ top: y });
}

async function boot() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  if (!state.token) return showLogin();
  try {
    state.home = await api('/home');
    $('#app').hidden = false;
    $('#login').hidden = true;
    try { const p = await api('/pending'); state.pending = p.pending; paintBadge(p.count); } catch { /* ignore */ }
    render();
  } catch (e) {
    if (e.message !== 'unauthorized') showLogin('ما قدرت أوصل للسيرفر');
  }
}

applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
boot();
