/* Phone glass icon bar (owner request 19 Dec 2026).
   A thin glassy strip holds the phone top-bar buttons as icons; the chevron opens a glass capsule with the names.
   Same buttons, same targets, same functions as the "more" menu it replaces — nothing added, nothing removed.
   Desktop is untouched: the strip is hidden above 767px and only exists inside the phone layout. */

const ICON = {
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M3.6 6.4 9 4.2 15 6.4 20.4 4.2V17.6L15 19.8 9 17.6 3.6 19.8Z"/><path d="M9 4.2V17.6"/><path d="M15 6.4V19.8"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M12 3.4V12.6"/><path d="M8.2 9 12 12.8 15.8 9"/><path d="M4.4 15.4V20.2H19.6V15.4"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M15.70 5.59 A7.4 7.4 0 1 1 9.47 5.05"/><path d="M11.57 4.28 L9.11 8.05 L7.26 2.98Z" fill="currentColor" stroke="none"/></svg>',
  lang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M9.2 4.2H14.8L19.8 9.2V14.8L14.8 19.8H9.2L4.2 14.8V9.2Z"/><path d="M12 4.2c3.5 3 3.5 12.6 0 15.6-3.5-3-3.5-12.6 0-15.6Z"/><path d="M4.2 12h15.6"/></svg>',
  desktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M3.6 4.8H20.4V15H3.6Z"/><path d="M12 15V18.4"/><path d="M7.8 20.2H16.2"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M12 3.2 21 19.6H3Z"/><path d="M12 9.2v4.6" stroke="var(--red-strong, #e11d2e)"/><rect x="11.05" y="15.6" width="1.9" height="1.9" fill="var(--red-strong, #e11d2e)" stroke="none"/></svg>',
  telegram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M21.4 4.2 2.8 11.2 9.9 13.6 12.4 20.6 15.2 14.1Z"/><path d="M9.9 13.6 21.4 4.2"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><circle cx="12" cy="12" r="7.6"/><path d="M12 4.4a7.6 7.6 0 0 1 0 15.2Z" fill="currentColor" stroke="none"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M15.23 13.34 L13.34 15.23 L10.66 15.23 L8.77 13.34 L8.77 10.66 L10.66 8.77 L13.34 8.77 L15.23 10.66Z"/><path d="M18.10 12.00L20.80 12.00 M16.31 16.31L18.22 18.22 M12.00 18.10L12.00 20.80 M7.69 16.31L5.78 18.22 M5.90 12.00L3.20 12.00 M7.69 7.69L5.78 5.78 M12.00 5.90L12.00 3.20 M16.31 7.69L18.22 5.78"/></svg>',
  tools: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M3.6 7.6H12.4"/><path d="M16.8 7.6H20.4"/><rect x="12.4" y="5.4" width="4.4" height="4.4"/><path d="M3.6 16.4H7.8"/><path d="M12.2 16.4H20.4"/><rect x="7.8" y="14.2" width="4.4" height="4.4"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M5.8 9.2 12 15.2 18.2 9.2"/></svg>'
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
