/* Phone top bar: three preview variants behind a URL flag so nothing changes until one is chosen.
   Owner request 19 Dec 2026: on phones the top bar collapses to a single button; the current buttons
   (download, refresh, EN, desktop, alerts, channel, dark mode, tools) live inside its menu.
   Usage: /ar/?mbv=1  (1 = dots button + logo/live/clock visible, 2 = one button holding everything,
   3 = small capsule button under the logo with a very thin bar). No flag = current bar, unchanged. */

const ICON = {
  dots: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 10-2.6 6M20 5v6h-6"/></svg>',
  lang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.6 2.5 13.4 0 16-2.5-2.6-2.5-13.4 0-16z"/></svg>',
  desktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 16H3z"/><path d="M12 9v4m0 3h.01"/></svg>',
  telegram: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.5 4.3L2.9 11c-.9.3-.9 1.6.1 1.9l4.5 1.3 1.7 5.2c.2.7 1.1.9 1.6.3l2.4-2.6 4.5 3.3c.6.4 1.4.1 1.6-.6l3-14.1c.2-.9-.7-1.6-1.5-1.3zM9.6 14.2l8.1-6.4-6.5 7.2-.3 3z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4.5-8 4.5-8-4.5L12 3z"/><path d="M4 12l8 4.5 8-4.5"/><path d="M4 16.5L12 21l8-4.5"/></svg>',
  tools: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 00-1.7-1L14.5 3h-5l-.4 2.1a7 7 0 00-1.7 1l-2.3-1-2 3.4L5 10a7 7 0 000 2l-2 1.5 2 3.4 2.3-1a7 7 0 001.7 1l.4 2.1h5l.4-2.1a7 7 0 001.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1z"/></svg>'
};

// Variant 1 is the one the owner picked (19 Dec 2026): a single "more" button at the end of the phone bar,
// with the logo, the live status and the clock still visible. The other variants were previews only.
start('1');

function start(variant) {
  const bar = document.getElementById('topbar');
  if (!bar) return;
  document.documentElement.dataset.mbv = variant;

  // A live clock, so the bar can show the time next to the live status.
  const clock = document.createElement('span');
  clock.className = 'mb-clock';
  clock.setAttribute('aria-hidden', 'true');
  const tick = () => {
    const d = new Date();
    clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  tick(); setInterval(tick, 20_000);


  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mb-btn';
  btn.id = 'mbBtn';
  btn.setAttribute('aria-haspopup', 'true');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', variant === '1' ? 'المزيد' : 'القائمة');
  btn.innerHTML = variant === '1' ? ICON.dots : ICON.menu;

  const menu = document.createElement('div');
  menu.className = 'mb-menu';
  menu.id = 'mbMenu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = [
    row('maptools', ICON.layers, 'أدوات الخريطة', '#mapControlsToggle'),
    row('install', ICON.download, 'تنزيل التطبيق', '#btnInstallApp'),
    row('refresh', ICON.refresh, 'تحديث', '#btnRefresh'),
    row('lang', ICON.lang, 'English', '#btnLang', 'EN'),
    row('desktop', ICON.desktop, 'سطح المكتب', '[data-t="desktopMap"], #desktopMapToggle'),
    { sep: true },
    row('report', ICON.alert, 'التحذيرات', '#btnReport'),
    row('channel', ICON.telegram, 'القناة', '#btnTelegram'),
    row('theme', ICON.moon, 'الوضع الليلي', '#btnTheme'),
    row('tools', ICON.tools, 'الأدوات', '#btnSettings')
  ].map((r) => (r.sep ? '<div class="mb-sep"></div>' : r)).join('');

  // Variant placement.
  const status = document.getElementById('status');
  const brand = bar.querySelector('.brand');
  if (variant === '1') {
    // dots at the far end; logo + live + clock stay in the bar
    // Owner 19 Dec 2026: the clock and the live state share one small capsule instead of two boxes.
    if (status) status.appendChild(clock); else bar.insertBefore(clock, bar.querySelector('.spacer'));
    bar.appendChild(btn);
  } else if (variant === '2') {
    // one button holds everything, including live + clock
    bar.appendChild(btn);
    if (status) { status.dataset.mbInline = '0'; }
    clock.dataset.mbInline = '0';
    const head = document.createElement('div');
    head.className = 'mb-head';
    head.innerHTML = '<span class="mb-dot"></span><span>مباشر</span><span class="mb-sep-dot">·</span>';
    head.appendChild(clock);
    menu.insertBefore(head, menu.firstChild);
  } else {
    // small capsule under the logo, very thin bar
    const capsule = document.createElement('div');
    capsule.className = 'mb-capsule';
    capsule.appendChild(btn);
    capsule.appendChild(clock);
    bar.appendChild(capsule);
  }
  document.body.appendChild(menu);

  const close = () => { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = menu.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  menu.addEventListener('click', (e) => {
    const r = e.target.closest('.mb-row');
    if (!r) return;
    const sel = r.dataset.target;
    const el = sel ? document.querySelector(sel) : null;
    close();
    if (el) el.click();
  });
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) && e.target !== btn) close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });


}

function row(key, icon, label, target, val) {
  return `<button type="button" class="mb-row" data-key="${key}" data-target="${target}" role="menuitem">`
    + `<span class="mb-ico">${icon}</span><span class="mb-lbl">${label}</span>`
    + (val ? `<span class="mb-val">${val}</span>` : '') + '<span class="mb-sp"></span></button>';
}
