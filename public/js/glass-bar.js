/* Phone glass icon bar (owner request 19 Dec 2026).
   A thin glassy strip holds the phone top-bar buttons as icons; the chevron opens a glass capsule with the names.
   Same buttons, same targets, same functions as the "more" menu it replaces — nothing added, nothing removed.
   Desktop is untouched: the strip is hidden above 767px and only exists inside the phone layout. */

const ICON = {
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4.5-8 4.5-8-4.5L12 3z"/><path d="M4 12l8 4.5 8-4.5"/><path d="M4 16.5L12 21l8-4.5"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 10-2.6 6M20 5v6h-6"/></svg>',
  lang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.6 2.5 13.4 0 16-2.5-2.6-2.5-13.4 0-16z"/></svg>',
  desktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 16H3z"/><path d="M12 9v4m0 3h.01"/></svg>',
  telegram: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.5 4.3L2.9 11c-.9.3-.9 1.6.1 1.9l4.5 1.3 1.7 5.2c.2.7 1.1.9 1.6.3l2.4-2.6 4.5 3.3c.6.4 1.4.1 1.6-.6l3-14.1c.2-.9-.7-1.6-1.5-1.3zM9.6 14.2l8.1-6.4-6.5 7.2-.3 3z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>',
  tools: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 00-1.7-1L14.5 3h-5l-.4 2.1a7 7 0 00-1.7 1l-2.3-1-2 3.4L5 10a7 7 0 000 2l-2 1.5 2 3.4 2.3-1a7 7 0 001.7 1l.4 2.1h5l.4-2.1a7 7 0 001.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1z"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
};

const isEn = () => (document.documentElement.lang || 'ar').toLowerCase().startsWith('en');

const items = () => (isEn()
  ? [
    { key: 'maptools', icon: ICON.layers, name: 'Map tools', sel: '#mapControlsToggle' },
    { key: 'install', icon: ICON.download, name: 'Install app', sel: '#btnInstallApp' },
    { key: 'refresh', icon: ICON.refresh, name: 'Refresh', sel: '#btnRefresh' },
    { key: 'lang', icon: ICON.lang, name: 'العربية', sel: '#btnLang', val: 'AR' },
    { key: 'desktop', icon: ICON.desktop, name: 'Desktop site', sel: '[data-t="desktopMap"], #desktopMapToggle' },
    { key: 'report', icon: ICON.alert, name: 'Alerts', sel: '#btnReport' },
    { key: 'channel', icon: ICON.telegram, name: 'Channel', sel: '#btnTelegram' },
    { key: 'theme', icon: ICON.moon, name: 'Dark mode', sel: '#btnTheme', theme: true },
    { key: 'tools', icon: ICON.tools, name: 'Settings', sel: '#btnSettings' }
  ]
  : [
    { key: 'maptools', icon: ICON.layers, name: 'أدوات الخريطة', sel: '#mapControlsToggle' },
    { key: 'install', icon: ICON.download, name: 'تنزيل التطبيق', sel: '#btnInstallApp' },
    { key: 'refresh', icon: ICON.refresh, name: 'تحديث', sel: '#btnRefresh' },
    { key: 'lang', icon: ICON.lang, name: 'English', sel: '#btnLang', val: 'EN' },
    { key: 'desktop', icon: ICON.desktop, name: 'سطح المكتب', sel: '[data-t="desktopMap"], #desktopMapToggle' },
    { key: 'report', icon: ICON.alert, name: 'التحذيرات', sel: '#btnReport' },
    { key: 'channel', icon: ICON.telegram, name: 'القناة', sel: '#btnTelegram' },
    { key: 'theme', icon: ICON.moon, name: 'الوضع الليلي', sel: '#btnTheme', theme: true },
    { key: 'tools', icon: ICON.tools, name: 'الأدوات', sel: '#btnSettings' }
  ]);

function target(sel) {
  for (const s of sel.split(',').map((x) => x.trim())) {
    const el = document.querySelector(s);
    if (el) return el;
  }
  return null;
}

function build() {
  if (document.getElementById('glassBar')) return;
  const app = document.getElementById('app');
  const bar = document.getElementById('topbar');
  if (!app || !bar) return;

  const wrap = document.createElement('div');
  wrap.className = 'gbar-wrap';
  wrap.id = 'glassBar';

  const strip = document.createElement('div');
  strip.className = 'gbar';
  strip.setAttribute('role', 'toolbar');

  const list = items();
  const buttons = new Map();
  list.forEach((it, i) => {
    if (i === 5) strip.appendChild(Object.assign(document.createElement('span'), { className: 'gbar-sep' }));
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gbar-item';
    b.dataset.key = it.key;
    b.setAttribute('aria-label', it.name);
    b.innerHTML = it.icon;
    b.addEventListener('click', () => run(it));
    strip.appendChild(b);
    buttons.set(it.key, b);
  });

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'gbar-toggle';
  toggle.id = 'gbarToggle';
  toggle.setAttribute('aria-label', isEn() ? 'Button names' : 'أسماء الأزرار');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.innerHTML = ICON.chevron;
  strip.appendChild(toggle);

  const panel = document.createElement('div');
  panel.className = 'gpanel';
  panel.id = 'gbarPanel';
  panel.setAttribute('role', 'menu');
  list.forEach((it, i) => {
    const r = document.createElement('button');
    r.type = 'button';
    r.className = 'gpanel-row';
    r.setAttribute('role', 'menuitem');
    r.style.setProperty('--i', String(i));
    r.innerHTML = `${it.icon}<span class="g-lbl">${it.name}</span>${it.val ? `<span class="g-val">${it.val}</span>` : ''}`;
    r.addEventListener('click', () => { close(); run(it); });
    panel.appendChild(r);
  });

  wrap.appendChild(strip);
  wrap.appendChild(panel);
  document.body.appendChild(wrap);

  // Desktop-view mode: give the strip its own row under the ticker so it never floats over the details panel,
  // and park the "عرض الهاتف" toggle at the end of that row.
  if (document.documentElement.classList.contains('desktop-map')) {
    const strip = document.createElement('div');
    strip.className = 'gbar-strip';
    strip.id = 'gbarStrip';
    const anchor = document.querySelector('.mobile-ticker') || bar;
    anchor.after(strip);
    strip.appendChild(wrap);
    let tries = 0;
    const seatToggle = () => {
      const dt = document.getElementById('desktopMapToggle');
      if (dt && !strip.contains(dt)) { strip.appendChild(dt); return; }
      if (++tries < 20) setTimeout(seatToggle, 250);
    };
    seatToggle();
  }

  const place = () => {
    const tick = document.querySelector('.mobile-ticker') || bar;
    const bottom = tick.getBoundingClientRect().bottom;
    if (bottom > 0) wrap.style.top = Math.round(bottom + 6) + 'px';
  };
  place();
  window.addEventListener('resize', place, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(place, 250));

  const close = () => {
    wrap.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  const open = () => {
    wrap.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
  };
  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    wrap.classList.contains('open') ? close() : open();
  });
  document.addEventListener('click', (e) => {
    if (wrap.classList.contains('open') && !wrap.contains(e.target)) close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  function run(it) {
    const el = target(it.sel);
    if (!el) return;
    el.click();
    if (it.theme) setTimeout(sync, 60);
  }

  function sync() {
    const dark = document.documentElement.classList.contains('dark');
    const b = buttons.get('theme');
    if (b) {
      b.innerHTML = dark ? ICON.sun : ICON.moon;
      b.classList.toggle('on', dark);
    }
  }
  sync();
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}

if (window.matchMedia('(max-width: 767px)').matches) build();
else window.matchMedia('(max-width: 767px)').addEventListener('change', (e) => { if (e.matches) build(); }, { once: true });
