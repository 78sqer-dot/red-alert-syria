// Visual polish only: swaps header emoji for thin outline icons and moves the desktop-view chip into its own strip.
(() => {
  const P = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    btnRefresh: P('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
    btnTelegram: P('<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>'),
    btnReport: P('<path d="M12 3 2.5 20h19z"/><path d="M12 10v5"/><path d="M12 18v.01"/>'),
    btnSettings: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    listFab: P('<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 9h6M9 13h6M9 17h3"/>'),
  };
  ICONS.btnSettingsM = ICONS.btnSettings;
  const MOON = P('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>');
  const SUN = P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
  const swap = (el, svg, cls) => {
    if (!el || el.classList.contains('polish-ic')) return;
    const s = document.createElement('span');
    s.className = 'polish-ic ' + (cls || '');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = svg;
    el.replaceWith(s);
  };
  const run = () => {
    for (const [id, svg] of Object.entries(ICONS)) swap(document.querySelector(`#${id} .header-emoji`), svg);
    swap(document.querySelector('#btnTheme .header-emoji.i-moon'), MOON, 'i-moon');
    swap(document.querySelector('#btnTheme .header-emoji.i-sun'), SUN, 'i-sun');
    const t = document.getElementById('desktopMapToggle');
    if (t && !t.closest('#dmStrip') && !document.documentElement.classList.contains('desktop-map')) {
      let strip = document.getElementById('dmStrip');
      if (!strip) {
        strip = document.createElement('div');
        strip.id = 'dmStrip';
        const top = document.getElementById('topbar');
        if (!top) return;
        top.after(strip);
      }
      strip.append(t);
    }
  };
  const start = () => {
    run();
    const top = document.getElementById('topbar');
    let n = 0;
    const mo = new MutationObserver(() => { run(); });
    if (top) mo.observe(top, { childList: true, subtree: true });
    const iv = setInterval(() => { run(); if (++n > 20) clearInterval(iv); }, 500);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
