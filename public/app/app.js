// Control app — client. Talks only to /api/app/* with a session token.
const $ = (s, r = document) => r.querySelector(s);
const TOKEN_KEY = 'ras.control.token';
const THEME_KEY = 'ras.control.theme';

const state = {
  token: localStorage.getItem(TOKEN_KEY) || '',
  tab: 'news',
  newsMode: 'published',
  news: [],
  pending: [],
  types: [],
  publishing: null,
  stats: null,
  bots: null,
  jobs: null,
  home: null,
  q: '',
};

const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function hm(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Damascus', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
}
function when(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Damascus', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Damascus', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const yest = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Damascus', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() - 86400000));
  if (p === today) return `اليوم ${hm(iso)}`;
  if (p === yest) return `أمس ${hm(iso)}`;
  const [, m, day] = p.split('-');
  return `${Number(day)} ${MONTHS[Number(m) - 1]} ${hm(iso)}`;
}
function toast(msg, kind = '') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = 'toast'; }, 2600);
}
function buzz(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* ignore */ } }

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/app${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(state.token ? { authorization: `Bearer ${state.token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { logout(); throw new Error('unauthorized'); }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok) {
    const e = new Error(data?.message || data?.error || `HTTP ${res.status}`);
    e.code = data?.error || String(res.status);
    throw e;
  }
  return data;
}

// ---------------------------------------------------------------- theme
function applyTheme(mode) {
  const dark = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('#theme-ico').textContent = dark ? '☀' : '☾';
  localStorage.setItem(THEME_KEY, mode);
}
function cycleTheme() {
  const cur = localStorage.getItem(THEME_KEY) || 'auto';
  applyTheme(cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto');
}

// ---------------------------------------------------------------- auth
function showLogin(msg = '') {
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#login-err').textContent = msg;
  setTimeout(() => $('#pw')?.focus(), 80);
}
function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
  renderTab(state.tab);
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
  btn.disabled = true;
  btn.textContent = '...';
  try {
    const out = await api('/login', { method: 'POST', body: { password: pw } });
    state.token = out.token;
    localStorage.setItem(TOKEN_KEY, out.token);
    $('#pw').value = '';
    buzz();
    await boot();
  } catch (err) {
    const map = {
      bad_password: 'كلمة السر غلط',
      too_many: 'محاولات كتير — جرّب بعد ربع ساعة',
      not_configured: 'التطبيق بعدو غير مهيّأ على السيرفر',
    };
    $('#login-err').textContent = map[err.code] || 'ما قدرت أدخل — جرّب مرة تانية';
  } finally {
    btn.disabled = false;
    btn.textContent = 'دخول';
  }
});

$('#logout-btn').addEventListener('click', () => { if (confirm('تسجيل الخروج؟')) logout(); });
$('#theme-btn').addEventListener('click', cycleTheme);

// ---------------------------------------------------------------- tabs
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  buzz(8);
  state.tab = b.dataset.tab;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === state.tab));
  $('#fab').hidden = !(state.tab === 'news');
  renderTab(state.tab);
});
$('#fab').addEventListener('click', () => openNewsSheet());

// ---------------------------------------------------------------- sheet
function openSheet(html) {
  $('#sheet-body').innerHTML = html;
  const wrap = $('#sheet-wrap');
  wrap.hidden = false;
  requestAnimationFrame(() => wrap.classList.add('open'));
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  const wrap = $('#sheet-wrap');
  wrap.classList.remove('open');
  document.body.style.overflow = '';
  setTimeout(() => { wrap.hidden = true; $('#sheet-body').innerHTML = ''; }, 320);
}
$('#sheet-backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

// ---------------------------------------------------------------- render
function skeletons(n = 5) {
  return Array.from({ length: n }, () => '<div class="sk sk-row"></div>').join('');
}

async function renderTab(tab) {
  const view = $('#view');
  if (tab === 'news') return renderNews(view);
  if (tab === 'publish') return renderPublish(view);
  if (tab === 'stats') return renderStats(view);
  if (tab === 'bots') return renderBots(view);
  if (tab === 'jobs') return renderJobs(view);
}

async function renderNews(view) {
  view.innerHTML = `
    <div class="seg">
      <button data-mode="published" class="${state.newsMode === 'published' ? 'on' : ''}">المنشور</button>
      <button data-mode="pending" class="${state.newsMode === 'pending' ? 'on' : ''}">المعلّق ${state.pending.length ? `<span class="n">${state.pending.length}</span>` : ''}</button>
    </div>
    ${state.newsMode === 'published' ? `
      <div class="search"><svg class="ic"><use href="#i-search"/></svg><input id="news-q" placeholder="دوّر بخبر" value="${esc(state.q)}" /></div>
      <div id="news-list">${skeletons(5)}</div>
    ` : '<div id="pending-list">' + skeletons(3) + '</div>'}
  `;
  view.querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    state.newsMode = b.dataset.mode;
    buzz(8);
    renderNews(view);
  });
  if (state.newsMode === 'published') {
    const q = $('#news-q');
    let t;
    q.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { state.q = q.value.trim(); loadNews(); }, 260);
    });
    await loadNews();
  } else {
    await loadPending();
  }
}

async function loadNews() {
  const box = $('#news-list');
  if (!box) return;
  try {
    const out = await api(`/news${state.q ? `?q=${encodeURIComponent(state.q)}` : ''}`);
    state.news = out.news;
    box.innerHTML = out.news.length ? out.news.map(newsRow).join('') : emptyBox('ما في أخبار بالآخر ٧٢ ساعة');
    box.querySelectorAll('[data-id]').forEach((el) => el.addEventListener('click', () => openNewsActions(el.dataset.id)));
  } catch {
    box.innerHTML = emptyBox('ما قدرت أجيب الأخبار');
  }
}

function newsRow(n) {
  const status = n.onChannel
    ? `<span class="chip ok">على القناة</span>`
    : n.channelStatus === 'failed' ? `<span class="chip red">فشل النشر</span>` : `<span class="chip warn">بلا قناة</span>`;
  return `
    <article class="row" data-id="${esc(n.id)}">
      <div class="lead">
        <div class="t">${esc(n.title)}</div>
        <div class="m">
          <span class="chip">${esc(n.typeAr)}</span>
          ${n.place ? `<span>${esc(n.place)}</span>` : ''}
          <span>${esc(when(n.at))}</span>
          ${status}
        </div>
      </div>
      <div class="go"><svg class="ic"><use href="#i-eye"/></svg></div>
    </article>`;
}

function emptyBox(text) {
  return `<div class="empty"><div class="big">·</div><div>${esc(text)}</div></div>`;
}

function openNewsActions(id) {
  const n = state.news.find((x) => x.id === id);
  if (!n) return;
  buzz();
  openSheet(`
    <h3>${esc(n.title)}</h3>
    <p class="sub">${esc(n.typeAr)}${n.place ? ` · ${esc(n.place)}` : ''} · ${esc(when(n.at))}</p>
    ${n.description ? `<div class="card tight" style="box-shadow:none;background:var(--bg2);border-color:transparent;font-size:13.5px;line-height:1.7">${esc(n.description)}</div>` : ''}
    <div class="actions-col">
      <a class="btn ghost" href="${esc(n.url)}" target="_blank" rel="noopener"><svg class="ic"><use href="#i-link"/></svg> افتح على الخريطة</a>
      <button class="btn ghost" data-act="edit"><svg class="ic"><use href="#i-edit"/></svg> تعديل الخبر</button>
      ${!n.onChannel && n.channelStatus === 'failed' ? `<button class="btn ghost" data-act="repost"><svg class="ic"><use href="#i-refresh"/></svg> أعد النشر على القناة</button>` : ''}
      <button class="btn danger" data-act="delete"><svg class="ic"><use href="#i-trash"/></svg> احذف الخبر من القناة والخريطة</button>
    </div>
  `);
  $('#sheet-body').querySelectorAll('[data-act]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (b.dataset.act === 'edit') return openNewsSheet(n);
      if (b.dataset.act === 'repost') {
        b.disabled = true;
        try {
          await api(`/news/${n.id}/repost`, { method: 'POST' });
          toast('انشر على القناة', 'good');
          closeSheet();
          loadNews();
        } catch (e) { toast(e.message || 'ما زبط', 'bad'); b.disabled = false; }
        return;
      }
      if (b.dataset.act === 'delete') {
        if (!confirm('احذف الخبر من القناة والخريطة؟')) return;
        b.disabled = true;
        try {
          await api(`/news/${n.id}`, { method: 'DELETE' });
          toast('انحذف', 'good');
          buzz(20);
          closeSheet();
          loadNews();
          refreshBadge();
        } catch (e) { toast(e.message || 'ما زبط', 'bad'); b.disabled = false; }
      }
    });
  });
}

async function loadPending() {
  const box = $('#pending-list');
  if (!box) return;
  try {
    const out = await api('/pending');
    state.pending = out.pending;
    paintBadge(out.count);
    box.innerHTML = out.pending.length ? out.pending.map(pendingCard).join('') : emptyBox('ما في خبر معلّق — كلشي منشور');
    box.querySelectorAll('[data-pid]').forEach((card) => {
      const id = card.dataset.pid;
      card.querySelector('[data-approve]')?.addEventListener('click', (e) => decide(id, 'approve', e.target));
      card.querySelector('[data-reject]')?.addEventListener('click', (e) => decide(id, 'reject', e.target));
    });
  } catch {
    box.innerHTML = emptyBox('ما قدرت أجيب المعلّق');
  }
}

function pendingCard(p) {
  return `
    <article class="pcard" data-pid="${esc(p.id)}">
      <div class="head">
        <span class="chip red">${esc(p.typeAr)}</span>
        ${p.where ? `<span class="chip">${esc(p.where)}</span>` : ''}
        ${p.held ? `<span class="chip warn">محجوز للمراجعة</span>` : ''}
        <span class="chip">${esc(when(p.at))}</span>
      </div>
      <div class="body">${esc(p.body || p.headline)}</div>
      ${p.sources?.length ? `<div class="m" style="font-size:11.5px;color:var(--mut);margin-top:6px">المصادر: ${esc(p.sources.join('، '))}</div>` : ''}
      <div class="acts">
        <button class="btn approve" data-approve><svg class="ic"><use href="#i-check"/></svg> انشر</button>
        <button class="btn reject" data-reject><svg class="ic"><use href="#i-close"/></svg> ارفض</button>
      </div>
    </article>`;
}

async function decide(id, action, btn) {
  if (action === 'reject' && !confirm('ترفض الخبر؟ ما بينشر.')) return;
  const card = btn.closest('.pcard');
  card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  btn.textContent = action === 'approve' ? 'عم ينشر…' : '…';
  try {
    const out = await api(`/pending/${id}/${action}`, { method: 'POST' });
    buzz(18);
    if (action === 'approve') toast(out.channel?.status === 'confirmed' ? 'انشر على القناة والخريطة' : 'انحفظ — تأكد من القناة', 'good');
    else toast('انرفض', 'good');
    card.style.transition = 'opacity .25s, transform .25s';
    card.style.opacity = '0';
    card.style.transform = 'scale(.97)';
    setTimeout(() => { loadPending(); }, 220);
    refreshBadge();
  } catch (e) {
    toast(e.message || 'ما زبط', 'bad');
    card.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    loadPending();
  }
}

function paintBadge(n) {
  const b = $('#badge-pending');
  if (!b) return;
  if (n > 0) { b.hidden = false; b.textContent = n > 9 ? '9+' : String(n); } else b.hidden = true;
}
async function refreshBadge() {
  try { const out = await api('/pending'); paintBadge(out.count); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- new / edit news
async function openNewsSheet(existing = null) {
  if (!state.types.length) {
    try { state.types = (await api('/types')).types; } catch { state.types = []; }
  }
  const t = existing?.type || 'breaking';
  openSheet(`
    <h3>${existing ? 'تعديل الخبر' : 'خبر جديد'}</h3>
    <p class="sub">${existing ? 'التعديل بيتغيّر على القناة والخريطة بنفس المنشور' : 'بينشر عالقناة وعلى الخريطة بمنشور واحد'}</p>
    <span class="label">النوع</span>
    <div class="type-grid" id="type-grid">
      ${state.types.map((x) => `<button data-type="${esc(x.key)}" class="${x.key === t ? 'on' : ''}">${esc(x.emoji)} ${esc(x.ar)}</button>`).join('')}
    </div>
    <span class="label">المكان</span>
    <div class="search" style="margin-bottom:0"><svg class="ic"><use href="#i-search"/></svg><input id="place-q" placeholder="اكتب اسم البلدة أو المدينة" autocomplete="off" /></div>
    <div id="place-out"></div>
    <span class="label">العنوان ${existing ? '' : '<span class="muted small">(اختياري — بيكتب لحاله من النوع والمكان)</span>'}</span>
    <div class="field"><input id="news-title" maxlength="160" placeholder="مثال: غارة جوية — كفرنبل" value="${esc(existing?.title || '')}" /></div>
    <span class="label">النص</span>
    <div class="field"><textarea id="news-text" maxlength="900" placeholder="نص الخبر بجملة أو جملتين…">${esc(existing?.description || '')}</textarea></div>
    <div class="grid2" style="margin-top:6px">
      ${existing ? '' : '<button class="btn ghost" id="preview-btn"><svg class="ic"><use href="#i-eye"/></svg> معاينة</button>'}
      <button class="btn primary ${existing ? 'wide' : ''}" id="save-btn">${existing ? 'حفظ التعديل' : 'انشر'}</button>
    </div>
    <div id="sheet-err" class="err"></div>
  `);

  let type = t;
  let placeSel = null;
  const grid = $('#type-grid');
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]');
    if (!b) return;
    type = b.dataset.type;
    grid.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.type === type));
    buzz(6);
  });

  const pq = $('#place-q');
  const out = $('#place-out');
  let timer;
  pq.addEventListener('input', () => {
    clearTimeout(timer);
    const q = pq.value.trim();
    if (q.length < 2) { out.innerHTML = ''; return; }
    timer = setTimeout(async () => {
      try {
        const res = await api(`/places?q=${encodeURIComponent(q)}`);
        out.innerHTML = res.places.length
          ? `<div class="place-list">${res.places.map((p) => `<button data-pid="${p.kind === 'place' ? p.id : ''}" data-gov="${p.kind === 'gov' ? p.code : ''}"><span>${esc(p.name)}</span><span class="g">${esc(p.govName || '')}</span></button>`).join('')}</div>`
          : '<p class="muted small" style="margin:8px 4px">ما لقيت مكان بهالاسم</p>';
        out.querySelectorAll('[data-pid]').forEach((b) => b.addEventListener('click', () => {
          placeSel = b.dataset.pid ? { placeId: b.dataset.pid } : { govCode: b.dataset.gov };
          out.innerHTML = `<div class="picked"><svg class="ic" style="width:18px;height:18px"><use href="#i-check"/></svg> ${esc(b.textContent.trim())}</div>`;
          pq.value = b.querySelector('span').textContent;
          buzz(8);
        }));
      } catch { out.innerHTML = ''; }
    }, 280);
  });

  const err = $('#sheet-err');
  const payload = () => ({
    type,
    ...(placeSel?.placeId ? { placeId: Number(placeSel.placeId) } : {}),
    ...(placeSel?.govCode ? { govCode: placeSel.govCode } : {}),
    title: $('#news-title').value.trim() || undefined,
    text: $('#news-text').value.trim(),
  });

  $('#preview-btn')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const p = payload();
    if (!p.text) return (err.textContent = 'اكتب نص الخبر');
    if (!p.placeId && !p.govCode) return (err.textContent = 'اختر المكان');
    b.disabled = true;
    const old = b.innerHTML;
    b.innerHTML = 'عم يجهّز الصورة…';
    try {
      await api('/news/preview', { method: 'POST', body: p });
      toast('وصلت المعاينة على تيليغرام', 'good');
      buzz();
    } catch (e2) {
      err.textContent = e2.message || 'ما زبطت المعاينة';
    } finally {
      b.disabled = false;
      b.innerHTML = old;
    }
  });

  $('#save-btn').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const p = payload();
    err.textContent = '';
    if (!p.text || p.text.length < 8) return (err.textContent = 'نص الخبر قصير كتير');
    if (!existing && !p.placeId && !p.govCode) return (err.textContent = 'اختر المكان — كل خبر لازم يكون على الخريطة');
    b.disabled = true;
    const old = b.innerHTML;
    b.innerHTML = existing ? 'عم يحفظ…' : 'عم ينشر…';
    try {
      if (existing) {
        await api(`/news/${existing.id}`, { method: 'PATCH', body: p });
        toast('تعدّل الخبر على القناة والخريطة', 'good');
      } else {
        const res = await api('/news', { method: 'POST', body: p });
        toast(res.channel?.status === 'confirmed' ? 'انشر على القناة والخريطة' : 'انحفظ على الخريطة — راجع القناة', 'good');
      }
      buzz(20);
      closeSheet();
      state.newsMode = 'published';
      renderTab('news');
      refreshBadge();
    } catch (e2) {
      err.textContent = e2.message || 'ما زبط — جرّب مرة تانية';
      b.disabled = false;
      b.innerHTML = old;
    }
  });
}

// ---------------------------------------------------------------- publish
async function renderPublish(view) {
  view.innerHTML = `
    <div class="card">
      <div style="display:flex;align-items:center;gap:12px">
        <div style="flex:1">
          <div style="font-weight:700">النشر التلقائي</div>
          <div class="muted small">لمّا يوقف، الرصد بيوقف وبينحجز أي خبر جديد بدل ما ينشر</div>
        </div>
        <button class="sw ${state.publishing?.on ? 'on' : ''}" id="pub-sw" aria-label="النشر التلقائي"></button>
      </div>
    </div>
    <div class="section-title"><h2>نُشر اليوم</h2><span class="muted small" id="pub-count"></span></div>
    <div id="pub-list">${skeletons(4)}</div>
  `;
  $('#pub-sw').addEventListener('click', async (e) => {
    const sw = e.currentTarget;
    const next = !sw.classList.contains('on');
    sw.classList.add('busy');
    try {
      const out = await api('/publishing', { method: 'POST', body: { on: next } });
      sw.classList.toggle('on', out.on);
      state.publishing.on = out.on;
      toast(out.on ? 'النشر التلقائي رجع شغّال' : 'النشر التلقائي موقوف', 'good');
      buzz(16);
    } catch { toast('ما زبط', 'bad'); } finally { sw.classList.remove('busy'); }
  });
  try {
    const out = await api('/publishing');
    state.publishing = out;
    $('#pub-sw').classList.toggle('on', out.on);
    $('#pub-count').textContent = out.count ? `${out.count} منشور` : '';
    const list = $('#pub-list');
    list.innerHTML = out.today.length
      ? out.today.map((x) => `
        <article class="row">
          <div class="lead">
            <div class="t">${esc(x.title || 'خبر محذوف')}</div>
            <div class="m"><span class="chip">${esc(x.typeAr)}</span><span>${esc(hm(x.at))}</span>${x.onChannel ? '<span class="chip ok">على القناة</span>' : '<span class="chip warn">بلا قناة</span>'}</div>
          </div>
        </article>`).join('')
      : emptyBox('ما نُشر شي اليوم بعد');
  } catch {
    $('#pub-list').innerHTML = emptyBox('ما قدرت أجيب سجل اليوم');
  }
}

// ---------------------------------------------------------------- stats
async function renderStats(view) {
  view.innerHTML = skeletons(3) + '<div class="grid2">' + skeletons(2) + '</div>';
  try {
    const s = await api('/stats');
    state.stats = s;
    const max = Math.max(1, ...s.views.days.map((d) => d.n));
    view.innerHTML = `
      <div class="grid2" style="margin-bottom:12px">
        <div class="kpi"><div class="v">${s.followers == null ? '—' : Number(s.followers).toLocaleString('en-US')}</div><div class="l">متابعين القناة</div></div>
        <div class="kpi"><div class="v">${s.views.today.toLocaleString('en-US')}</div><div class="l">زيارات اليوم</div><div class="s">${esc(s.channel)}</div></div>
        <div class="kpi"><div class="v">${s.published.today}</div><div class="l">منشورات اليوم</div></div>
        <div class="kpi"><div class="v">${s.alertsOnMap}</div><div class="l">خبر فعّال عالخريطة</div></div>
      </div>
      <div class="card">
        <div class="section-title" style="margin:0 0 2px"><h2>الزيارات — ٧ أيام</h2><span class="muted small">${s.views.days.reduce((a, b) => a + b.n, 0).toLocaleString('en-US')} زيارة</span></div>
        <div class="bars">
          ${s.views.days.map((d) => `<div class="bar"><div class="fill" style="height:${Math.max(3, Math.round((d.n / max) * 82))}%"></div><div class="cap">${esc(d.date.slice(8))}</div></div>`).join('')}
        </div>
      </div>
      <div class="card">
        <div class="section-title" style="margin:0 0 4px"><h2>أكثر الأخبار قراءة</h2><span class="muted small">آخر ٤٥ يوم</span></div>
        ${s.reads.length ? s.reads.map((r, i) => `
          <div class="rank"><span class="num">${i + 1}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.title)}</span><span class="n">${r.n.toLocaleString('en-US')}</span></div>
        `).join('') : '<p class="muted small" style="margin:10px 4px">ما في قراءات مسجّلة بعد — العدّ بيبلّش من اليوم.</p>'}
      </div>
      <div class="card tight">
        <div class="muted small">إجمالي المنشورات منذ البداية: ${Number(s.published.total).toLocaleString('en-US')} · مشتركي الإشعارات: ${s.pushSubscribers}</div>
      </div>
    `;
  } catch {
    view.innerHTML = emptyBox('ما قدرت أجيب الأرقام');
  }
}

// ---------------------------------------------------------------- bots
async function renderBots(view) {
  view.innerHTML = skeletons(4);
  try {
    const out = await api('/bots');
    state.bots = out;
    view.innerHTML = `
      <div class="card">
        ${out.bots.map((b) => `
          <div class="bot-row">
            <span class="led ${b.on ? 'on' : 'off'}"></span>
            <div style="flex:1;min-width:0">
              <div class="bname">${esc(b.name)}</div>
              <div class="bnote">${b.on ? 'شغّال' : 'واقف'}${b.note ? ` · ${esc(b.note)}` : ''}${b.detail ? ` · ${esc(b.detail)}` : ''}</div>
            </div>
            ${b.switchable ? `<button class="sw ${b.on ? 'on' : ''}" data-bot="${esc(b.key)}" aria-label="${esc(b.name)}"></button>` : `<span class="chip ${b.on ? 'ok' : ''}">${b.on ? 'شغّال' : 'واقف'}</span>`}
          </div>`).join('')}
      </div>
      ${out.telegram ? `
        <div class="card tight">
          <div class="muted small">بوت النشر على تيليغرام: ${out.telegram.lastError ? `⚠️ آخر خطأ ${esc(when(out.telegram.lastErrorAt))}` : '✅ ما في خطأ مسجّل'}</div>
        </div>` : ''}
    `;
    view.querySelectorAll('[data-bot]').forEach((sw) => {
      sw.addEventListener('click', async () => {
        const next = !sw.classList.contains('on');
        sw.classList.add('busy');
        try {
          const res = await api(`/bots/${sw.dataset.bot}`, { method: 'POST', body: { on: next } });
          sw.classList.toggle('on', res.on);
          const row = sw.closest('.bot-row');
          row.querySelector('.led').className = `led ${res.on ? 'on' : 'off'}`;
          row.querySelector('.bnote').textContent = `${res.on ? 'شغّال' : 'واقف'}${res.on ? '' : ' — وقّفته من التطبيق'}`;
          toast(res.on ? 'شغّلته' : 'وقّفته', 'good');
          buzz(14);
        } catch { toast('ما زبط', 'bad'); } finally { sw.classList.remove('busy'); }
      });
    });
  } catch {
    view.innerHTML = emptyBox('ما قدرت أجيب حالة البوتات');
  }
}

// ---------------------------------------------------------------- jobs
async function renderJobs(view) {
  view.innerHTML = `
    <div class="section-title"><h2>الوظائف المنشورة</h2><button class="btn ghost" id="add-job" style="padding:8px 12px;font-size:13px"><svg class="ic" style="width:17px;height:17px"><use href="#i-plus"/></svg> وظيفة</button></div>
    <div id="jobs-list">${skeletons(3)}</div>
  `;
  $('#add-job').addEventListener('click', () => openJobSheet());
  await loadJobs();
}

async function loadJobs() {
  const box = $('#jobs-list');
  if (!box) return;
  try {
    const out = await api('/jobs');
    state.jobs = out;
    box.innerHTML = out.jobs.length ? out.jobs.map((j) => `
      <article class="row">
        <div class="lead">
          <div class="t">${esc(j.title)}</div>
          <div class="m">
            ${j.place ? `<span class="chip">${esc(j.place)}</span>` : ''}
            ${j.deadline ? `<span class="chip warn">آخر موعد ${esc(j.deadline)}</span>` : ''}
            <span>${esc(when(j.at))}</span>
          </div>
        </div>
        <button class="go" data-del="${esc(j.id)}" aria-label="حذف"><svg class="ic"><use href="#i-trash"/></svg></button>
      </article>`).join('') : emptyBox('ما في وظائف منشورة');
    box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('تحذف الوظيفة من الموقع؟')) return;
      b.disabled = true;
      try {
        await api(`/jobs/${b.dataset.del}`, { method: 'DELETE' });
        toast('انحذفت', 'good');
        loadJobs();
      } catch (e) { toast(e.message || 'ما زبط', 'bad'); b.disabled = false; }
    }));
  } catch {
    box.innerHTML = emptyBox('ما قدرت أجيب الوظائف');
  }
}

async function openJobSheet() {
  if (!state.types.length) { try { state.types = (await api('/types')).types; } catch { /* ignore */ } }
  openSheet(`
    <h3>وظيفة جديدة</h3>
    <p class="sub">بتنشر بقسم الوظائف والخدمات على الخريطة</p>
    <span class="label">العنوان</span>
    <div class="field"><input id="job-title" maxlength="120" placeholder="مثال: مطلوب محاسب — دمشق" /></div>
    <span class="label">النص</span>
    <div class="field"><textarea id="job-text" maxlength="1200" placeholder="تفاصيل الوظيفة، الشروط، وطريقة التقديم…"></textarea></div>
    <span class="label">المكان</span>
    <div class="search" style="margin-bottom:0"><svg class="ic"><use href="#i-search"/></svg><input id="job-place-q" placeholder="اكتب اسم المدينة" autocomplete="off" /></div>
    <div id="job-place-out"></div>
    <span class="label">آخر موعد للتقديم <span class="muted small">(اختياري)</span></span>
    <div class="field"><input id="job-deadline" type="date" /></div>
    <button class="btn primary wide" id="job-save">انشر الوظيفة</button>
    <div class="err" id="job-err"></div>
  `);
  let placeId = null;
  const out = $('#job-place-out');
  const pq = $('#job-place-q');
  let timer;
  pq.addEventListener('input', () => {
    clearTimeout(timer);
    const q = pq.value.trim();
    if (q.length < 2) { out.innerHTML = ''; return; }
    timer = setTimeout(async () => {
      try {
        const res = await api(`/places?q=${encodeURIComponent(q)}`);
        out.innerHTML = res.places.length
          ? `<div class="place-list">${res.places.filter((p) => p.kind === 'place').map((p) => `<button data-pid="${p.id}"><span>${esc(p.name)}</span><span class="g">${esc(p.govName || '')}</span></button>`).join('')}</div>`
          : '<p class="muted small" style="margin:8px 4px">ما لقيت مكان</p>';
        out.querySelectorAll('[data-pid]').forEach((b) => b.addEventListener('click', () => {
          placeId = b.dataset.pid;
          out.innerHTML = `<div class="picked"><svg class="ic" style="width:18px;height:18px"><use href="#i-check"/></svg> ${esc(b.textContent.trim())}</div>`;
          pq.value = b.querySelector('span').textContent;
        }));
      } catch { out.innerHTML = ''; }
    }, 280);
  });
  $('#job-save').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const err = $('#job-err');
    const title = $('#job-title').value.trim();
    const text = $('#job-text').value.trim();
    const deadline = $('#job-deadline').value;
    err.textContent = '';
    if (!title) return (err.textContent = 'اكتب العنوان');
    if (text.length < 10) return (err.textContent = 'النص قصير');
    if (!placeId) return (err.textContent = 'اختر المكان');
    b.disabled = true;
    b.textContent = 'عم ينشر…';
    try {
      await api('/jobs', { method: 'POST', body: { title, text, placeId: Number(placeId), deadline } });
      toast('اننشرت الوظيفة', 'good');
      buzz(16);
      closeSheet();
      loadJobs();
    } catch (e2) {
      err.textContent = e2.message || 'ما زبط';
      b.disabled = false;
      b.textContent = 'انشر الوظيفة';
    }
  });
}

// ---------------------------------------------------------------- boot
async function boot() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'auto');
  if (!state.token) return showLogin();
  try {
    const home = await api('/home');
    state.home = home;
    $('#chan').textContent = home.channel || '';
    showApp();
    refreshBadge();
  } catch (e) {
    if (e.message !== 'unauthorized') showLogin('ما قدرت أوصل للسيرفر');
  }
}

applyTheme(localStorage.getItem(THEME_KEY) || 'auto');
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if ((localStorage.getItem(THEME_KEY) || 'auto') === 'auto') applyTheme('auto');
});
boot();
