// Search & sharing: server-rendered, indexable pages around the live map.
//   /ar/area/<slug>/  /en/area/<slug>/   "شو صاير بدرعا هلق؟" — recent alerts of one governorate / city
//   /ar/areas/        /en/areas/         hub linking every area page
//   /ar/a/<id>        /en/a/<id>         share link of one alert: link-preview bots get Open Graph tags
//                                        with the alert's map card, people are redirected to the map
//   /og/area/<slug>-<lang>.png, /og/a/<id>-<lang>.png, /og/site-<lang>.png   preview images (cached)
//   /sitemap.xml, /robots.txt, optional Google/Bing verification (env GOOGLE_SITE_VERIFICATION, ...)
// All times in Damascus time.
import { store } from './store.js';
import { config, DEFAULT_PUBLIC_URL } from './config.js';
import { governorates, places, getGov, getDist } from './places.js';
import { ALERT_TYPES } from '../shared/types.js';
import { svgToPng, renderAlertPng, channelBadge, badgeWidth, logoAt } from './alert-image.js';
import { INDEXNOW_KEY, INDEXNOW_KEY_FILE } from './indexnow.js';
import { areaFaq } from './area-faq.js';
import { publicPrices, fmtNew } from './prices.js';
import { publicBorders, BORDER_STATUS } from './borders.js';
import { publicPower, publicRoads, ROAD_STATUS, roadWhere } from './services.js';
import { jobsState } from './jobs.js';
import { isApplicationDeadlineExpired } from './application-deadline.js';

// Data-backed FAQ on governorate pages. One page first (sample for the owner's review), widened once it is approved.
const FAQ_GOVS = null; // null = every governorate page; a Set of slugs limits it to those

const TZ = 'Asia/Damascus';
const SITE = () => (config.publicUrl || process.env.PUBLIC_URL || DEFAULT_PUBLIC_URL).replace(/\/+$/, '');
const CHANNEL_URL = 'https://t.me/Red_Alert_Syria';
const REPORT_URL = 'https://t.me/Rad_Alert_Syria1_bot?start=report';
const WA_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbEO1eGCBtxLP3jW8e1k';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const num = (n, lang) => (lang === 'ar' ? arDigits(n) : String(n));

// ------------------------------------------------------------------ areas
const GOV_SLUG = {
  'Damascus': 'damascus', 'Rif Dimashq': 'rif-dimashq', 'Rural Damascus': 'rif-dimashq', "Dar'a": 'daraa', 'Daraa': 'daraa',
  'As-Suwayda': 'suwayda', 'Al Qunaytirah': 'quneitra', 'Quneitra': 'quneitra', 'Homs': 'homs', 'Hamah': 'hama', 'Hama': 'hama',
  'Aleppo': 'aleppo', 'Idlib': 'idlib', 'Latakia': 'latakia', 'Tartus': 'tartus', 'Ar Raqqah': 'raqqa', 'Ar-Raqqah': 'raqqa', 'Deir ez-Zor': 'deir-ez-zor', 'Al Hasakah': 'hasakah', 'Al-Hasakah': 'hasakah',
};
const EN_NICE = { 'Ar-Raqqah': 'Raqqa', 'Al-Hasakah': 'Hasakah', 'Hamah': 'Hama', "Dar'a": 'Daraa', 'Al Qunaytirah': 'Quneitra', 'Ar Raqqah': 'Raqqa', 'Al Hasakah': 'Hasakah', 'As-Suwayda': 'Suwayda' };
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’`ʿʾ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .replace(/^(al|ar|as|at|az|ad|an|ash|el)-(?=[a-z]{3})/, ''); // al-qamishli -> qamishli
const cleanAr = (s) => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); // "السيدة زينب (قبر الست)" -> "السيدة زينب"

export const AREAS = [];
const BY_SLUG = new Map();
function buildAreas() {
  for (const g of governorates) {
    const slug = GOV_SLUG[g.en] || slugify(g.en);
    const a = { kind: 'gov', slug, code: g.code, gov: g.code, ar: g.ar, en: EN_NICE[g.en] || g.en, lat: g.lat, lon: g.lon, zoom: 9 };
    AREAS.push(a); BY_SLUG.set(slug, a);
  }
  // main towns: rank-2 places (district centres) that are not also a governorate centre
  const govNames = new Set(governorates.map((g) => g.ar));
  // one town per district: prefer the place named like its district (الطبقة, not الثورة)
  const perDist = new Map();
  for (const p of places.filter((x) => x.rank === 2 && !govNames.has(x.ar))) {
    const cur = perDist.get(p.dist);
    const named = (q) => q.ar === getDist(q.dist)?.ar;
    if (!cur || (named(p) && !named(cur))) perDist.set(p.dist, p);
  }
  for (const p of [...perDist.values()].sort((a, b) => a.gov.localeCompare(b.gov) || a.ar.localeCompare(b.ar, 'ar'))) {
    let slug = slugify(p.en) || `place-${p.id}`;
    if (BY_SLUG.has(slug)) slug = `${slug}-${BY_SLUG.get(GOV_SLUG[getGov(p.gov)?.en])?.slug || p.gov}`;
    if (BY_SLUG.has(slug)) slug = `${slug}-${p.id}`;
    const a = { kind: 'city', slug, placeId: p.id, dist: p.dist, gov: p.gov, ar: cleanAr(p.ar), en: EN_NICE[p.en] || p.en, lat: p.lat, lon: p.lon, zoom: 11 };
    AREAS.push(a); BY_SLUG.set(slug, a);
  }
}
buildAreas();
const govArea = (code) => AREAS.find((a) => a.kind === 'gov' && a.code === code);
const citiesOf = (code) => AREAS.filter((a) => a.kind === 'city' && a.gov === code);

/** the area's events from the statistics log (newest first) */
function matches(area, e) {
  if (area.kind === 'gov') return e.g === area.code || (e.xg || []).includes(area.code);
  return e.p === area.placeId || e.d === area.dist || (e.xd || []).includes(area.dist);
}
function areaEvents(area, days = 30) {
  const since = Date.now() - days * 86400_000;
  const out = [];
  const log = store.state.log || [];
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    const t = Date.parse(e.ts);
    if (!(t >= since)) { if (t < since) break; continue; }
    if (matches(area, e)) out.push(e);
  }
  return out;
}
const typeLabel = (k, lang) => { const t = ALERT_TYPES[k]; return t ? (lang === 'en' ? t.en : t.ar) : k; };
const typeColor = (k) => ALERT_TYPES[k]?.color || '#ff3b4e';
const areaName = (a, lang) => (lang === 'en' ? a.en : a.ar);
const withBi = (name) => `ب${name}`; // بدرعا، بالحسكة

function fmtWhen(ms, lang) {
  const d = new Date(ms);
  const day = (x) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(x);
  const today = day(new Date()); const yest = day(new Date(Date.now() - 86400_000)); const k = day(d);
  const time = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-SY', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: lang !== 'en' }).format(d);
  const date = k === today ? (lang === 'en' ? 'Today' : 'اليوم') : k === yest ? (lang === 'en' ? 'Yesterday' : 'أمس')
    : new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-SY', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'long' }).format(d);
  return lang === "en" ? `${date} · ${time}` : `${date}، ${time}`;
}

function summary(area) {
  const ev = areaEvents(area, 30);
  const now = Date.now();
  const d1 = ev.filter((e) => now - Date.parse(e.ts) < 86400_000).length;
  const d7list = ev.filter((e) => now - Date.parse(e.ts) < 7 * 86400_000);
  const byType = {};
  for (const e of d7list) byType[e.ty] = (byType[e.ty] || 0) + 1;
  const active = store.activeAlerts().filter((a) => matches(area, store._logEntry(a)));
  return { ev, d1, d7: d7list.length, d30: ev.length, byType, active, last: ev[0] ? Date.parse(ev[0].ts) : null };
}

// ------------------------------------------------------------------ html shell
// Search Console ownership proof. The env var wins; the committed tag is the owner's property (added 2026-12-21)
// so the site verifies even when the Render env is not set.
const GOOGLE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION || 'hOgcUqUa8LPRtMSAldoTF4W71Uhyf8VB1kT1S50rQQY';
const verifyMeta = () => [
  GOOGLE_VERIFICATION ? `<meta name="google-site-verification" content="${esc(GOOGLE_VERIFICATION)}">` : '',
  process.env.BING_SITE_VERIFICATION ? `<meta name="msvalidate.01" content="${esc(process.env.BING_SITE_VERIFICATION)}">` : '',
  process.env.YANDEX_VERIFICATION ? `<meta name="yandex-verification" content="${esc(process.env.YANDEX_VERIFICATION)}">` : '',
].join('');
export const verifyMetaTags = verifyMeta;
// Umami analytics (gap-closure item 7): the tracker is served ONLY when the
// operator configures a public Umami route via env — UMAMI_SCRIPT_URL is the
// full https URL of the instance's script.js; UMAMI_WEBSITE_ID defaults to
// this project's own Umami website. Unset or non-https → no tag, no tracking.
export function umamiScriptTag() {
  const src = String(process.env.UMAMI_SCRIPT_URL || '').trim();
  if (!/^https:\/\/[^\s"'<>]+$/.test(src)) return '';
  const id = String(process.env.UMAMI_WEBSITE_ID || '1ed966cb-bc49-4bee-8543-3ccffcd62330').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return '';
  return `<script defer src="${src}" data-website-id="${id}"></script>`;
}

const CSS = `@font-face{font-family:Kufi;src:url(/fonts/noto-kufi-arabic-arabic-400-normal.woff2) format('woff2');font-weight:400;font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:Kufi;src:url(/fonts/noto-kufi-arabic-arabic-700-normal.woff2) format('woff2');font-weight:700;font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:Kufi;src:url(/fonts/noto-kufi-arabic-latin-400-normal.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:Kufi;src:url(/fonts/noto-kufi-arabic-latin-700-normal.woff2) format('woff2');font-weight:700;font-display:swap}
:root{--bg:#f6f7fb;--card:#fff;--fg:#0f172a;--mut:#64748b;--bd:#e2e8f0;--red:#ff3b4e;--navy:#0f1729}
@media(prefers-color-scheme:dark){:root{--bg:#0b0f17;--card:#141a26;--fg:#e5e7eb;--mut:#94a3b8;--bd:#253041}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.7 Kufi,system-ui,sans-serif}
a{color:inherit}.top{background:var(--navy);color:#fff;border-bottom:4px solid var(--red)}
.top .in{max-width:880px;margin:auto;padding:12px 16px;display:flex;align-items:center;gap:12px}
.top img{height:38px;width:auto}.top .sp{flex:1}.top a.l{font-size:13px;opacity:.85;text-decoration:none;border:1px solid #334155;padding:4px 10px;border-radius:999px}
main{max-width:880px;margin:auto;padding:18px 16px 40px}
.crumbs{font-size:12.5px;color:var(--mut);margin-bottom:6px}.crumbs a{text-decoration:none}
h1{font-size:clamp(22px,5vw,32px);line-height:1.35;margin:4px 0 6px}
.lead{color:var(--mut);margin:0 0 16px}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0 18px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;font-weight:700;text-decoration:none;border:1px solid var(--bd);background:var(--card)}
.btn.red{background:var(--red);border-color:var(--red);color:#fff}.btn.tg{background:#229ed9;border-color:#229ed9;color:#fff}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:8px 0 18px}
.st{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:12px;text-align:center}
.st b{display:block;font-size:26px;line-height:1.2}.st span{font-size:12.5px;color:var(--mut)}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px}.chip{font-size:12.5px;padding:3px 10px;border-radius:999px;border:1px solid var(--bd);background:var(--card)}
.chip i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-inline-end:6px;vertical-align:middle}
h2{font-size:18px;margin:22px 0 10px}
.list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ev{background:var(--card);border:1px solid var(--bd);border-inline-start:5px solid var(--c);border-radius:12px;padding:10px 12px;display:flex;gap:10px;align-items:center}
.ev .t{font-weight:700}.ev .p{color:var(--mut);font-size:13px}.ev .w{margin-inline-start:auto;font-size:12.5px;color:var(--mut);white-space:nowrap;text-align:end}
.ev .w a{color:#229ed9;text-decoration:none}.live{color:#fff;background:var(--red);border-radius:6px;padding:0 6px;font-size:11.5px;margin-inline-start:6px}
.empty{background:var(--card);border:1px dashed var(--bd);border-radius:12px;padding:16px;color:var(--mut)}
.share{display:flex;flex-wrap:wrap;gap:8px}.share a{font-size:13.5px;padding:8px 14px;border-radius:10px;text-decoration:none;color:#fff;font-weight:700}
.wa{background:#25d366}.tgs{background:#229ed9}.fb{background:#1877f2}
.areas{display:flex;flex-wrap:wrap;gap:8px}.areas a{font-size:13.5px;padding:6px 12px;border-radius:999px;border:1px solid var(--bd);background:var(--card);text-decoration:none}
.areas a.cur{border-color:var(--red);color:var(--red);font-weight:700}
.hub h3{margin:16px 0 8px;font-size:16px}.faq p{margin:0 0 10px;color:var(--mut)}.faq b{color:var(--fg)}
footer{max-width:880px;margin:auto;padding:16px;color:var(--mut);font-size:12.5px;border-top:1px solid var(--bd)}
.govs{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin:0 0 20px}
.gov{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:14px}
.gov h3{margin:0 0 4px;font-size:17px}.gov .n{color:var(--mut);font-size:13px;margin:0 0 10px}
.gov .row{display:flex;gap:8px;flex-wrap:wrap}.gov .row a{font-size:13px;padding:6px 12px;border-radius:10px;text-decoration:none;border:1px solid var(--bd);font-weight:700}
.gov .row a.m{background:var(--red);border-color:var(--red);color:#fff}
.facts{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--bd);border-radius:14px;overflow:hidden;margin:0 0 18px}
.facts th,.facts td{padding:10px 12px;border-bottom:1px solid var(--bd);text-align:start;font-size:14px;vertical-align:top}
.facts tr:last-child th,.facts tr:last-child td{border-bottom:0}.facts th{width:34%;color:var(--mut)}
.term{background:var(--card);border:1px solid var(--bd);border-inline-start:5px solid var(--c);border-radius:12px;padding:10px 12px;margin:0 0 8px}
.term b{font-size:15px}.term p{margin:2px 0 0;color:var(--mut);font-size:13.5px}`;

function shell({ lang, title, desc, path, alt, ogImage, ogW = 1200, ogH = 630, jsonld = [], body, robots = 'index,follow,max-image-preview:large', ogType = 'website', publishedTime = '', modifiedTime = '' }) {
  const site = SITE();
  const other = lang === 'ar' ? 'en' : 'ar';
  const url = site + path;
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#ff3b4e">
${umamiScriptTag()}
<link rel="canonical" href="${esc(url)}">
${alt ? `<link rel="alternate" hreflang="${lang}" href="${esc(url)}"><link rel="alternate" hreflang="${other}" href="${esc(site + alt)}"><link rel="alternate" hreflang="x-default" href="${esc(site + (lang === 'ar' ? path : alt))}">` : ''}
<meta property="og:type" content="${ogType}"><meta property="og:site_name" content="Red Alert Syria">
${publishedTime ? `<meta property="article:published_time" content="${esc(publishedTime)}">` : ''}${modifiedTime ? `<meta property="article:modified_time" content="${esc(modifiedTime)}">` : ''}
<link rel="alternate" type="application/rss+xml" title="Red Alert Syria" href="/feed.xml"><link rel="alternate" type="application/feed+json" title="Red Alert Syria" href="/feed.json">
<meta property="og:locale" content="${lang === 'ar' ? 'ar_SY' : 'en_US'}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="${ogW}"><meta property="og:image:height" content="${ogH}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(ogImage)}">
<link rel="icon" type="image/svg+xml" href="/img/icon.svg"><link rel="apple-touch-icon" href="/img/icon-180.png">
${verifyMeta()}
<style>${CSS}</style>
${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<header class="top"><div class="in"><a href="/${lang}/" aria-label="Red Alert Syria"><img src="/img/logo-wordmark.svg" alt="Red Alert Syria" width="96" height="38"></a><span class="sp"></span>
<a class="l" href="${esc(alt || `/${other}/`)}" hreflang="${other}">${lang === 'ar' ? 'English' : 'العربية'}</a></div></header>
<main>${body}</main>
<footer>${lang === 'ar'
    ? `الإنذار الأحمر سوريا — خريطة مباشرة مجانية للتنبيهات في سوريا. الأوقات بتوقيت دمشق. تابعنا على <a href="${CHANNEL_URL}">تيليغرام @Red_Alert_Syria</a> · <a href="/ar/areas/">كل المناطق</a> · <a href="/ar/about/">من نحن</a> · <a href="/ar/glossary/">المصطلحات</a> · <a href="/ar/press/">للصحفيين</a> · <a href="/ar/usd/">الدولار</a> · <a href="/ar/fuel/">المحروقات</a> · <a href="/ar/electricity/">الكهرباء</a> · <a href="/ar/jobs/">الوظائف</a> · <a href="/ar/crossings/">المعابر</a> · <a href="/ar/">الخريطة المباشرة</a><br><small><a href="/ar/terms/">الشروط وإخلاء المسؤولية</a> · <a href="/ar/privacy/">الخصوصية</a> · <a href="/ar/contact/">تواصل / تصحيح</a></small>`
    : `Red Alert Syria — free live map of alerts across Syria. Times are Damascus time. Follow on <a href="${CHANNEL_URL}">Telegram @Red_Alert_Syria</a> · <a href="/en/areas/">All areas</a> · <a href="/en/about/">About</a> · <a href="/en/glossary/">Glossary</a> · <a href="/en/press/">For journalists</a> · <a href="/en/usd/">Dollar</a> · <a href="/en/fuel/">Fuel</a> · <a href="/en/electricity/">Electricity</a> · <a href="/en/jobs/">Jobs</a> · <a href="/en/crossings/">Crossings</a> · <a href="/en/">Live map</a>`}</footer>
</body></html>`;
}

const shareLinks = (url, text, lang) => `<div class="share">
<a class="wa" href="https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}" target="_blank" rel="noopener">${lang === 'ar' ? 'واتساب' : 'WhatsApp'}</a>
<a class="tgs" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${lang === 'ar' ? 'تيليغرام' : 'Telegram'}</a>
<a class="fb" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">${lang === 'ar' ? 'فيسبوك' : 'Facebook'}</a></div>`;

// One identity for the project, reused by every page: name, logo, coverage, languages and the channels it runs.
// AI assistants and search engines read this as the publisher/author of every alert.
const ORG = () => ({
  '@type': 'Organization',
  '@id': `${SITE()}/#org`,
  name: 'Red Alert Syria',
  alternateName: 'الإنذار الأحمر سوريا',
  url: `${SITE()}/`,
  description: 'Red Alert Syria is a free, independent live map and alert service for Syria: drone, warplane, missile, shelling, explosion, clash, road-accident, fire and earthquake alerts across all 14 governorates, in Arabic and English.',
  logo: { '@type': 'ImageObject', '@id': `${SITE()}/#logo`, url: `${SITE()}/img/icon-512.png`, width: 512, height: 512, caption: 'Red Alert Syria' },
  image: { '@id': `${SITE()}/#logo` },
  sameAs: [CHANNEL_URL, WA_CHANNEL_URL],
  areaServed: { '@type': 'Country', name: 'Syria', alternateName: 'سوريا' },
  knowsLanguage: ['ar', 'en'],
  publishingPrinciples: `${SITE()}/ar/about/`,
});


/** JSON-LD for the map's home pages (index.html) */
export function homeJsonLd(lang) {
  const site = SITE();
  const en = lang === 'en';
  // The newest alerts as an ItemList, so an assistant that lands on the map still gets the current headlines
  // and a URL per item.
  const latest = recentEntries(10).map((e, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: `${site}/${lang}/alert/${encodeURIComponent(e.id)}/`,
    name: entryTitle(e, lang),
  }));
  const graph = [
    ORG(),
    {
      '@type': 'WebSite',
      '@id': `${site}/#site`,
      url: `${site}/${lang}/`,
      name: en ? 'Red Alert Syria' : 'الإنذار الأحمر سوريا',
      alternateName: en ? 'الإنذار الأحمر سوريا' : 'Red Alert Syria',
      inLanguage: lang,
      publisher: { '@id': `${site}/#org` },
      // The archive page is the site's own search: type, governorate, day and free text.
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${site}/${lang}/archive/?q={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
    { '@type': 'WebApplication', name: 'Red Alert Syria', url: `${site}/${lang}/`, applicationCategory: 'NewsApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, inLanguage: lang },
  ];
  if (latest.length) graph.push({ '@type': 'ItemList', '@id': `${site}/${lang}/#latest`, name: en ? 'Latest alerts' : 'أحدث التنبيهات', numberOfItems: latest.length, itemListOrder: 'https://schema.org/ItemListOrderDescending', itemListElement: latest });
  return [{ '@context': 'https://schema.org', '@graph': graph }];
}

// ------------------------------------------------------------------ area page
function areaPage(area, lang) {
  const site = SITE();
  const en = lang === 'en';
  const name = areaName(area, lang);
  const gov = area.kind === 'city' ? govArea(area.gov) : area;
  const govName = gov ? areaName(gov, lang) : '';
  const s = summary(area);
  const path = `/${lang}/area/${area.slug}/`;
  const alt = `/${en ? 'ar' : 'en'}/area/${area.slug}/`;
  const title = en
    ? `Live alerts in ${name}${area.kind === 'city' ? `, ${govName}` : ''}, Syria — what's happening now | Red Alert Syria`
    : `شو صاير ${withBi(name)} هلق؟ أخبار وتنبيهات ${name} العاجلة لحظة بلحظة | الإنذار الأحمر سوريا`;
  const desc = en
    ? `What is happening in ${name}${area.kind === 'city' ? ` (${govName})` : ''} right now: live alerts for drones, warplanes, shelling, missiles, attacks, accidents and fires on a free real-time map of Syria. ${s.d1} alerts in the last 24 hours.`
    : `شو عم يصير ${withBi(name)}${area.kind === 'city' ? ` (${govName})` : ''} هلق؟ تنبيهات عاجلة مباشرة: مسيّرات، طيران حربي، قصف، صواريخ، هجمات، حوادث وحرائق على خريطة سوريا المباشرة المجانية. ${arDigits(s.d1)} تنبيه آخر ٢٤ ساعة.`;
  const mapHref = `/${lang}/?at=${area.lat.toFixed(4)},${area.lon.toFixed(4)},${area.zoom}`;
  const shareText = en ? `🚨 Live alerts in ${name}, Syria — Red Alert Syria` : `🚨 شو صاير ${withBi(name)} هلق؟ تنبيهات ${name} المباشرة على خريطة الإنذار الأحمر سوريا`;
  const activeIds = new Set(s.active.map((a) => a.id));
  const items = s.ev.slice(0, 25).map((e) => {
    const place = en ? (e.pe || e.pa || e.ge || '') : (e.pa || e.ga || '');
    const placeLine = [place, area.kind === 'city' || !e.ga ? '' : (en ? e.ge : e.ga)].filter((x, i, arr) => x && arr.indexOf(x) === i).join(en ? ', ' : '، ');
    const tg = e.m ? `<a href="${CHANNEL_URL}/${e.m}" target="_blank" rel="noopener">${en ? 'Telegram post' : 'منشور القناة'}</a>` : '';
    const live = activeIds.has(e.id) ? `<a class="live" href="/${lang}/#${esc(e.id)}">${en ? 'LIVE' : 'نشط الآن'}</a>` : '';
    return `<li class="ev" style="--c:${typeColor(e.ty)}"><div><div class="t">${esc(typeLabel(e.ty, lang))}${live}</div>${placeLine ? `<div class="p">📍 ${esc(placeLine)}</div>` : ''}</div><div class="w">${esc(fmtWhen(Date.parse(e.ts), lang))}${tg ? `<br>${tg}` : ''}</div></li>`;
  }).join('');
  const chips = Object.entries(s.byType).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span class="chip"><i style="background:${typeColor(k)}"></i>${esc(typeLabel(k, lang))}: ${num(n, lang)}</span>`).join('');
  const faq = area.kind === 'gov' && (!FAQ_GOVS || FAQ_GOVS.has(area.slug))
    ? areaFaq({ area, name, govName, s, lang, when: (ms) => fmtWhen(ms, lang), channel: '@Red_Alert_Syria' })
    : null;
  const siblings = area.kind === 'gov' ? citiesOf(area.code) : citiesOf(area.gov).filter((c) => c.slug !== area.slug);
  const govLinks = AREAS.filter((a) => a.kind === 'gov').map((g) => `<a href="/${lang}/area/${g.slug}/"${g.slug === (gov?.slug) ? ' class="cur"' : ''}>${esc(areaName(g, lang))}</a>`).join('');
  const crumbs = [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Areas' : 'المناطق', `/${lang}/areas/`], ...(area.kind === 'city' && gov ? [[govName, `/${lang}/area/${gov.slug}/`]] : []), [name, path]];
  const body = `
<nav class="crumbs">${crumbs.map(([t, h], i) => (i < crumbs.length - 1 ? `<a href="${h}">${esc(t)}</a> › ` : esc(t))).join('')}</nav>
<h1>${en ? `What's happening in ${esc(name)} right now?` : `شو صاير ${esc(withBi(name))} هلق؟`}</h1>
<p class="lead">${en
    ? `Live alerts and breaking events in ${esc(name)}${area.kind === 'city' ? `, ${esc(govName)} governorate` : ''}, Syria — drones, warplanes, shelling, missiles, attacks, road accidents and fires, as they are reported. Updated around the clock.`
    : `آخر التنبيهات والأخبار العاجلة ${esc(withBi(name))}${area.kind === 'city' ? ` بمحافظة ${esc(govName)}` : ''} لحظة بلحظة: تحليق مسيّرات، طيران حربي، قصف مدفعي، صواريخ، هجمات، حوادث سير وحرائق. الصفحة بتتحدّث على مدار الساعة.`}</p>
<div class="cta"><a class="btn red" href="${mapHref}">${en ? `Open the live map on ${esc(name)}` : `افتح الخريطة المباشرة على ${esc(name)}`}</a>
<a class="btn tg" href="${CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'Instant alerts on Telegram' : 'تنبيهات فورية على تيليغرام'}</a>
<a class="btn" href="${REPORT_URL}" target="_blank" rel="noopener">${en ? 'Report an event' : 'بلّغ عن حدث'}</a></div>
<div class="stats"><div class="st"><b>${num(s.active.length, lang)}</b><span>${en ? 'active now' : 'نشط الآن'}</span></div>
<div class="st"><b>${num(s.d1, lang)}</b><span>${en ? 'last 24 hours' : 'آخر ٢٤ ساعة'}</span></div>
<div class="st"><b>${num(s.d7, lang)}</b><span>${en ? 'last 7 days' : 'آخر ٧ أيام'}</span></div></div>
${chips ? `<div class="chips">${chips}</div>` : ''}
<h2>${en ? `Latest alerts in ${esc(name)}` : `آخر التنبيهات ${esc(withBi(name))}`}</h2>
${items ? `<ul class="list">${items}</ul>` : `<div class="empty">${en ? `No alerts in ${esc(name)} in the last 30 days. Follow the channel to be the first to know.` : `ما في تنبيهات ${esc(withBi(name))} آخر ٣٠ يوم. تابع القناة لتعرف أول بأول.`}</div>`}
<h2>${en ? 'Share with family and friends' : 'شاركها مع أهلك ورفقاتك'}</h2>
${shareLinks(site + path, shareText, lang)}
${siblings.length ? `<h2>${en ? (area.kind === 'gov' ? `Towns in ${esc(name)}` : `Other towns in ${esc(govName)}`) : (area.kind === 'gov' ? `مدن ومناطق ${esc(name)}` : `مناطق تانية بمحافظة ${esc(govName)}`)}</h2>
<div class="areas">${siblings.map((c) => `<a href="/${lang}/area/${c.slug}/">${esc(areaName(c, lang))}</a>`).join('')}</div>` : ''}
<h2>${en ? 'All governorates' : 'كل المحافظات'}</h2><div class="areas">${govLinks}</div>
${faq ? `<h2>${en ? `Questions about ${esc(name)}` : `أسئلة شائعة عن ${esc(name)}`}</h2>
<div class="faq">${faq.map((x) => `<p><b>${esc(x.q)}</b><br>${esc(x.a)}</p>`).join('')}</div>` : ''}
${faq ? '' : `<h2>${en ? 'About this page' : 'عن هالصفحة'}</h2>
<div class="faq">${en
    ? `<p><b>Where do the alerts come from?</b> From the Red Alert Syria channel's own monitoring and from Syrian news reports; every alert is reviewed before it is published, and each alert page carries a source line.</p><p><b>How do I get notified instantly?</b> Join the Telegram channel <a href="${CHANNEL_URL}">@Red_Alert_Syria</a> or keep the live map open — it updates by itself.</p>`
    : `<p><b>من وين التنبيهات؟</b> من رصد قناة الإنذار الأحمر سوريا وتقارير إخبارية سورية، وكل تنبيه بيتراجع قبل ما ينشر.</p><p><b>كيف بوصلني التنبيه فوراً؟</b> اشترك بقناة تيليغرام <a href="${CHANNEL_URL}">@Red_Alert_Syria</a> أو خلّي الخريطة المباشرة مفتوحة، بتتحدّث لحالها.</p>`}</div>`}`;
  const jsonld = [{
    '@context': 'https://schema.org',
    '@graph': [
      ORG(),
      {
        '@type': 'WebPage', '@id': site + path, url: site + path, name: title, description: desc, inLanguage: lang,
        isPartOf: { '@type': 'WebSite', url: `${site}/${lang}/`, name: 'Red Alert Syria' }, publisher: { '@id': `${site}/#org` },
        ...(s.last ? { dateModified: new Date(s.last).toISOString() } : {}),
        about: { '@type': 'Place', name, alternateName: en ? area.ar : area.en, geo: { '@type': 'GeoCoordinates', latitude: area.lat, longitude: area.lon }, containedInPlace: area.kind === 'city' && gov ? { '@type': 'AdministrativeArea', name: govName } : { '@type': 'Country', name: en ? 'Syria' : 'سوريا' } },
        primaryImageOfPage: { '@type': 'ImageObject', url: `${site}/og/area/${area.slug}-${lang}.png` },
      },
      { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([t, h], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: site + h })) },
      ...(faq ? [{ '@type': 'FAQPage', mainEntity: faq.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }] : []),
    ],
  }];
  return shell({ lang, title, desc, path, alt, ogImage: `${site}/og/area/${area.slug}-${lang}.png`, jsonld, body });
}

function hubPage(lang) {
  const en = lang === 'en';
  const path = `/${lang}/areas/`;
  const title = en ? 'Live alerts by area — every governorate and main town in Syria | Red Alert Syria' : 'شو صاير بمنطقتك؟ تنبيهات سوريا حسب المحافظة والمدينة | الإنذار الأحمر سوريا';
  const desc = en ? 'Pick your governorate or town in Syria to see its latest live alerts: drones, warplanes, shelling, missiles, accidents and fires.' : 'اختار محافظتك أو مدينتك بسوريا وشوف آخر التنبيهات العاجلة فيها: مسيّرات، طيران حربي، قصف، صواريخ، حوادث وحرائق.';
  const blocks = AREAS.filter((a) => a.kind === 'gov').map((g) => `<h3><a href="/${lang}/area/${g.slug}/">${esc(areaName(g, lang))}</a></h3><div class="areas">${citiesOf(g.code).map((c) => `<a href="/${lang}/area/${c.slug}/">${esc(areaName(c, lang))}</a>`).join('') || ''}</div>`).join('');
  const body = `<nav class="crumbs"><a href="/${lang}/">${en ? 'Live map' : 'الخريطة المباشرة'}</a> › ${en ? 'Areas' : 'المناطق'}</nav>
<h1>${en ? 'Live alerts by area' : 'شو صاير بمنطقتك؟'}</h1><p class="lead">${esc(desc)}</p>
<div class="cta"><a class="btn red" href="/${lang}/">${en ? 'Open the live map' : 'افتح الخريطة المباشرة'}</a><a class="btn" href="/${lang}/archive/">${en ? 'Alert archive' : 'أرشيف التنبيهات'}</a><a class="btn tg" href="${CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'Follow on Telegram' : 'تابعنا على تيليغرام'}</a></div>
<div class="govs">${AREAS.filter((a) => a.kind === 'gov').map((g) => { const gs = summary(g); return `<div class="gov"><h3>${esc(areaName(g, lang))}</h3><p class="n">${en ? `${gs.active.length} active now · ${gs.d1} in the last 24 hours` : `${num(gs.active.length, lang)} نشط الآن · ${num(gs.d1, lang)} آخر ٢٤ ساعة`}</p><div class="row"><a class="m" href="/${lang}/?at=${g.lat.toFixed(4)},${g.lon.toFixed(4)},${g.zoom}">${en ? 'Open the map on it' : 'افتح الخريطة عليها'}</a><a href="/${lang}/area/${g.slug}/">${en ? 'Its alerts page' : 'صفحتها وتنبيهاتها'}</a></div></div>`; }).join('')}</div>
<div class="hub">${blocks}</div>`;
  const site = SITE();
  const jsonld = [{ '@context': 'https://schema.org', '@graph': [ORG(), { '@type': 'CollectionPage', url: site + path, name: title, description: desc, inLanguage: lang },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: en ? 'Live map' : 'الخريطة المباشرة', item: `${site}/${lang}/` }, { '@type': 'ListItem', position: 2, name: en ? 'Areas' : 'المناطق', item: site + path }] }] }];
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/areas/`, ogImage: `${site}/og/site-${lang}.png`, jsonld, body });
}

// ------------------------------------------------------------------ alert share page
const BOT_UA = /bot|crawl|spider|facebookexternalhit|facebot|whatsapp|telegram|slack|discord|twitter|linkedin|skype|vkshare|pinterest|embedly|quora|outbrain|viber|snapchat|signal|preview|google|bing|yandex|applebot|iframely|gpt|openai|oai-|chatgpt|claude|anthropic|perplexity|cohere|ccbot|externalagent|youbot|duckduck/i;
function alertLastUpdate(a) {
  const base = Date.parse(a?.timestamp) || 0;
  const updates = Array.isArray(a?.history) ? a.history : Array.isArray(a?.updates) ? a.updates : [];
  const candidates = [Date.parse(a?.updated_at) || 0, ...updates.filter((u) => u?.kind && u.kind !== 'published').map((u) => Date.parse(u.at) || 0)];
  const latest = Math.max(...candidates);
  return latest > base ? latest : 0;
}
function alertInfo(id) {
  const a = store.getAlert(id);
  if (a) {
    const p = a.place || {};
    return { a, ty: a.type, ts: Date.parse(a.timestamp), updatedTs: alertLastUpdate(a), pa: p.scope === 'governorate' ? p.governorate_ar : (p.name_ar || p.governorate_ar), pe: p.scope === 'governorate' ? p.governorate_en : (p.name_en || p.governorate_en), ga: p.governorate_ar, ge: p.governorate_en, desc: a.description || '', desc_en: a.description_en || '' };
  }
  const e = (store.state.log || []).findLast?.((x) => x.id === id) || [...(store.state.log || [])].reverse().find((x) => x.id === id);
  if (e) return { ty: e.ty, ts: Date.parse(e.ts), updatedTs: 0, pa: e.pa || e.ga, pe: e.pe || e.ge, ga: e.ga, ge: e.ge, desc: '', m: e.m };
  return null;
}
function alertSharePage(id, lang) {
  const en = lang === 'en';
  const site = SITE();
  const info = alertInfo(id);
  const target = `/${lang}/#${encodeURIComponent(id)}`;
  if (!info) return null;
  const place = en ? info.pe : info.pa;
  const gov = en ? info.ge : info.ga;
  const placeLine = [place, gov].filter((x, i, arr) => x && arr.indexOf(x) === i).join(en ? ', ' : '، ');
  const title = `🚨 ${typeLabel(info.ty, lang)}${placeLine ? ` — ${placeLine}` : ''} | ${en ? 'Red Alert Syria' : 'الإنذار الأحمر سوريا'}`;
  const when = fmtWhen(info.ts, lang);
  const lastUpdated = info.updatedTs ? fmtWhen(info.updatedTs, lang) : '';
  const dtx = (en && info.desc_en) || info.desc;
  const updateText = lastUpdated ? (en ? ` · Last updated ${lastUpdated}` : ` · آخر تحديث ${lastUpdated}`) : '';
  const desc = `${dtx ? dtx.slice(0, 160) + ' · ' : ''}${when} (${en ? 'Damascus time' : 'بتوقيت دمشق'})${updateText}. ${en ? 'Live map of alerts across Syria — follow t.me/Red_Alert_Syria' : 'خريطة سوريا المباشرة للتنبيهات — تابعنا t.me/Red_Alert_Syria'}`;
  const version = info.updatedTs || info.ts;
  const og = info.a ? `${site}/og/a/${encodeURIComponent(id)}-${lang}.png?v=${encodeURIComponent(version)}` : `${site}/og/site-${lang}.png`;
  const body = `<h1>${esc(typeLabel(info.ty, lang))}${placeLine ? ` — ${esc(placeLine)}` : ''}</h1><p class="lead">${en ? 'Reported' : 'وقت البلاغ'}: ${esc(when)}</p>${lastUpdated ? `<p class="lead">${en ? 'Last updated' : 'آخر تحديث'}: ${esc(lastUpdated)}</p>` : ''}
<div class="cta"><a class="btn red" href="${target}">${en ? 'Open on the live map' : 'افتح على الخريطة المباشرة'}</a><a class="btn tg" href="${CHANNEL_URL}">${en ? 'Follow on Telegram' : 'تابعنا على تيليغرام'}</a></div>`;
  let html = shell({ lang, title, desc, path: `/${lang}/alert/${encodeURIComponent(id)}/`, alt: `/${en ? 'ar' : 'en'}/alert/${encodeURIComponent(id)}/`, ogImage: og, ogW: info.a ? 820 : 1200, ogH: info.a ? 791 : 630, body, robots: 'noindex,follow' });
  html = html.replace('<meta name="robots"', `<meta http-equiv="refresh" content="0;url=${esc(target)}"><meta name="robots"`);
  return html;
}

// A real per-alert page, no redirect and no fragment: one canonical URL per alert per language. Server-rendered
// from the same alert data the API returns, in the project's own shell, with Open Graph and Twitter tags, an H1,
// a visible date, the full text, internal links and NewsArticle JSON-LD — so search engines and AI assistants can
// read, quote and cite a single alert. An alert whose live record is gone but which is still in the 35-day log keeps
// a page built from the log entry, so feed and share links never dead-end.
function alertPageHtml(id, lang, { path }) {
  const en = lang === 'en';
  const site = SITE();
  const a = store.getAlert(id);
  const info = alertInfo(id);
  const logEntry = [...(store.state.log || [])].reverse().find((x) => x?.id === id) || null;
  const mapUrl = `/${lang}/#${encodeURIComponent(id)}`;
  const canon = `/${lang}/alert/${encodeURIComponent(id)}/`;
  if (!a && !info && !logEntry) {
    const body = `<h1>${en ? 'No alert with this number' : 'لا يوجد تنبيه بهذا الرقم'}</h1>
<p class="lead">${en ? 'The alert id does not exist, or it is older than the window the site keeps.' : 'رقم التنبيه غير موجود، أو أنه أقدم من المدة التي يحتفظ بها الموقع.'}</p>
<div class="cta"><a class="btn red" href="/${lang}/">${en ? 'Open the live map' : 'افتح الخريطة المباشرة'}</a></div>`;
    return { status: 404, html: shell({ lang, title: `${en ? 'Alert not found' : 'تنبيه غير موجود'} | ${en ? 'Red Alert Syria' : 'الإنذار الأحمر سوريا'}`, desc: en ? 'This alert id does not exist on Red Alert Syria.' : 'رقم التنبيه غير موجود على الإنذار الأحمر سوريا.', path, ogImage: `${site}/og/site-${lang}.png`, body, robots: 'noindex,follow' }) };
  }
  const p = (a && a.place) || {};
  const ty = a ? a.type : (info ? info.ty : logEntry?.ty);
  const ts = a ? Date.parse(a.timestamp) : (info ? info.ts : Date.parse(logEntry?.ts));
  const updatedTs = a ? alertLastUpdate(a) : 0;
  const place = a ? (en ? (p.name_en || p.governorate_en) : (p.name_ar || p.governorate_ar)) : (en ? info?.pe : info?.pa);
  const district = a ? (en ? p.district_en : p.district_ar) : '';
  const gov = a ? (en ? p.governorate_en : p.governorate_ar) : (en ? info?.ge : info?.ga);
  const govCode = (a && p.governorate) || logEntry?.g || null;
  const govByGovName = (name) => (name ? AREAS.find((x) => x.kind === 'gov' && (x.ar === name || x.en === name)) : null);
  const placeLine = [place, district, gov].filter((x, i, arr) => x && arr.indexOf(x) === i).join(en ? ', ' : '، ');
  const typeText = typeLabel(ty, lang);
  const when = fmtWhen(ts, lang);
  const lastUpdated = updatedTs ? fmtWhen(updatedTs, lang) : '';
  const headline = a ? String((en ? (a.title_en || a.title) : a.title) || '').trim() : '';
  const desc = a ? ((en && a.description_en) || a.description || '') : '';
  const active = a ? (a.is_active !== false && !a.ended_at) : false;
  const h1 = headline || `${typeText}${placeLine ? ` — ${placeLine}` : ''}`;
  const title = `${h1} | ${en ? 'Red Alert Syria' : 'الإنذار الأحمر سوريا'}`;
  const metaDesc = `${desc ? String(desc).slice(0, 160) + ' · ' : ''}${when} (${en ? 'Damascus time' : 'بتوقيت دمشق'})${lastUpdated ? (en ? ` · updated ${lastUpdated}` : ` · آخر تحديث ${lastUpdated}`) : ''}. ${en ? 'Live map of alerts across Syria.' : 'خريطة سوريا المباشرة للتنبيهات.'}`;
  const nameOnly = en ? (p.name_en || p.governorate_en) : (p.name_ar || p.governorate_ar);
  const distLine = district && district !== gov && district !== nameOnly ? district : '';
  const rows = [
    `${en ? 'Place' : 'المكان'}: ${esc([nameOnly || place, distLine].filter(Boolean).join(en ? ', ' : '، ') || (en ? 'Syria' : 'سوريا'))}`,
    `${en ? 'Governorate' : 'المحافظة'}: ${esc(gov || '—')}`,
    `${en ? 'Time' : 'الوقت'}: <time datetime="${new Date(ts || Date.now()).toISOString()}">${esc(when)}</time> (${en ? 'Damascus time' : 'بتوقيت دمشق'})`,
  ];
  if (lastUpdated && updatedTs - ts > 60_000) rows.push(`${en ? 'Last updated' : 'آخر تحديث'}: ${esc(lastUpdated)}`);
  // Where this alert came from, from what the record actually holds: an explicit source with a link, a named
  // source, the channel post itself, or the channel. Nothing is inferred beyond those fields.
  const srcInfo = a && a.source_info && typeof a.source_info === 'object' ? a.source_info : null;
  const srcUrl = typeof srcInfo?.url === 'string' && /^https?:\/\//.test(srcInfo.url) ? srcInfo.url : '';
  const srcName = typeof srcInfo?.name === 'string' ? srcInfo.name.trim() : '';
  const postUrl = a && typeof a.telegram_url === 'string' && /^https:\/\/t\.me\//.test(a.telegram_url) ? a.telegram_url
    : (a && a.channel_message_id && String(config.channel || '').startsWith('@') ? `https://t.me/${config.channel.slice(1)}/${a.channel_message_id}` : '');
  const channelLink = postUrl ? `<a href="${esc(postUrl)}" target="_blank" rel="noopener">${en ? 'the Red Alert Syria channel post' : 'منشور قناة الإنذار الأحمر سوريا'}</a>` : (en ? 'the Red Alert Syria channel' : 'قناة الإنذار الأحمر سوريا');
  const sourceLine = srcUrl && srcName ? `<a href="${esc(srcUrl)}" target="_blank" rel="noopener">${esc(srcName)}</a>`
    : srcName && srcInfo?.kind !== 'publisher' ? esc(srcName)
      : channelLink;
  rows.push(`${en ? 'Source' : 'المصدر'}: ${sourceLine}`);
  const extraSources = a && Array.isArray(a.political_sources)
    ? a.political_sources.filter((x) => x && typeof x.name === 'string' && x.name.trim()).slice(0, 3).map((x) => {
      const u = typeof x.url === 'string' && /^https?:\/\//.test(x.url) ? x.url : '';
      return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(x.name.slice(0, 90))}</a>` : esc(x.name.slice(0, 90));
    })
    : [];
  if (extraSources.length) rows.push(`${en ? 'Also reported by' : 'مصادر إضافية'}: ${extraSources.join(' · ')}`);
  // Internal links: the governorate page, the newest alerts from the same governorate, the archive and the map.
  // An article is never a dead end, and the links are the same ones a reader would want next.
  const govAreaObj = (govCode ? govArea(govCode) : null) || govByGovName(gov);
  const relAlerts = [];
  if (govCode) {
    const log = store.state.log || [];
    for (let i = log.length - 1; i >= 0 && relAlerts.length < 6; i--) {
      const e = log[i];
      if (!e || e.id === id) continue;
      if (!(e.g === govCode || (e.xg || []).includes(govCode))) continue;
      relAlerts.push(e);
    }
  }
  const relHtml = relAlerts.length ? `<h2>${en ? 'More alerts from the same governorate' : 'تنبيهات أخرى من نفس المحافظة'}</h2>
<ul class="list">${relAlerts.map((e) => `<li class="ev" style="--c:${typeColor(e.ty)}"><div><div class="t"><a href="/${lang}/alert/${encodeURIComponent(e.id)}/">${esc(entryTitle(e, lang))}</a></div>${entryPlace(e, lang) ? `<div class="p">📍 ${esc(entryPlace(e, lang))}</div>` : ''}</div><div class="w">${esc(fmtWhen(Date.parse(e.ts), lang))}</div></li>`).join('')}</ul>` : '';
  const navHtml = `<div class="areas">${govAreaObj ? `<a href="/${lang}/area/${govAreaObj.slug}/">${en ? `All ${esc(areaName(govAreaObj, lang))} alerts` : `كل تنبيهات ${esc(areaName(govAreaObj, lang))}`}</a>` : ''}<a href="/${lang}/archive/">${en ? 'Alert archive' : 'أرشيف التنبيهات'}</a><a href="/${lang}/">${en ? 'Live map' : 'الخريطة المباشرة'}</a><a href="/${lang}/about/">${en ? 'About the project' : 'عن المشروع'}</a></div>`;
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Alert archive' : 'أرشيف التنبيهات', `/${lang}/archive/`], [typeText + (placeLine ? ` — ${placeLine}` : ''), canon]])}
<h1>${esc(h1)}</h1>
${!a ? `<p class="lead"><b>${en ? 'This alert is no longer live on the map.' : 'هذا التنبيه ما عاد موجوداً على الخريطة.'}</b> ${en ? 'The record below is kept in the project archive.' : 'السجل أدناه محفوظ في أرشيف المشروع.'}</p>` : active ? '' : `<p class="lead"><b>${en ? 'This alert is no longer active.' : 'هذا التنبيه لم يعد نشطاً.'}</b> ${en ? 'The record below is kept as it was published.' : 'السجل أدناه محفوظ كما نُشر.'}</p>`}
${rows.map((r) => `<p class="lead">${r}</p>`).join('\n')}
${desc ? `<p>${esc(desc)}</p>` : ''}
<div class="cta"><a class="btn red" href="${mapUrl}">${en ? 'Open on the map' : 'افتح على الخريطة'}</a><a class="btn tg" href="${CHANNEL_URL}">${en ? 'Follow on Telegram' : 'تابعنا على تيليغرام'}</a></div>
${relHtml}
${navHtml}`;
  const version = updatedTs || ts || 0;
  // NewsArticle so search engines and AI assistants read the alert as a dated news item: headline, time, place,
  // full text, publisher, and the language it was written in.
  const news = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: { '@type': 'WebPage', '@id': site + canon },
    url: site + canon,
    headline: h1.slice(0, 110),
    description: metaDesc,
    articleBody: String(desc || `${typeText}${placeLine ? ` — ${placeLine}` : ''} · ${when} (Damascus time)`).slice(0, 4000),
    datePublished: new Date(ts || version).toISOString(),
    dateModified: new Date(version).toISOString(),
    inLanguage: lang,
    isAccessibleForFree: true,
    articleSection: typeText,
    keywords: [typeText, ...(placeLine ? [placeLine] : []), ...(gov ? [gov] : []), en ? 'Syria' : 'سوريا', 'أخبار سوريا', 'Syria news'].join(', '),
    isPartOf: { '@type': 'WebSite', '@id': `${site}/#site`, url: `${site}/${lang}/`, name: 'Red Alert Syria' },
    image: [`${site}/og/a/${encodeURIComponent(id)}-${lang}.png`],
    author: { '@type': 'Organization', name: 'Red Alert Syria', alternateName: 'الإنذار الأحمر سوريا', url: `${site}/` },
    publisher: ORG(),
    ...(placeLine ? { contentLocation: {
      '@type': 'Place',
      name: placeLine,
      address: { '@type': 'PostalAddress', addressCountry: 'SY', ...(gov ? { addressRegion: gov } : {}), ...(nameOnly ? { addressLocality: nameOnly } : {}) },
    } } : {}),
  };
  return { status: 200, html: shell({ lang, title, desc: metaDesc, path: canon, alt: `/${en ? 'ar' : 'en'}/alert/${encodeURIComponent(id)}/`, ogImage: `${site}/og/a/${encodeURIComponent(id)}-${lang}.png?v=${encodeURIComponent(version)}`, ogW: 820, ogH: 791, jsonld: [news], body, robots: 'index,follow,max-image-preview:large', ogType: 'article', publishedTime: new Date(ts || version).toISOString(), modifiedTime: new Date(version).toISOString() }) };
}

// ------------------------------------------------------------------ preview images
const imgCache = new Map(); // key -> { at, png }
// Owner order 2026-12-21: link previews ship as JPEG. The paths and names stay the same (the .png URLs are in
// every og:image tag and in the channel), but the bytes are a quality-82 JPEG at the same size — about a fifth
// of the PNG, which is what the crawl traffic was costing. Any failure returns the PNG, so a preview never breaks.
async function ogJpeg(png) {
  if (!Buffer.isBuffer(png) || png.length < 4) return png;
  if (png[0] === 0xff && png[1] === 0xd8 && png[2] === 0xff) return png;
  try {
    const { default: sharp } = await import('sharp');
    const out = await sharp(png).jpeg({ quality: 82, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
    return out.length && out.length < png.length ? out : png;
  } catch { return png; }
}

function cached(key, ttlMs, make) {
  const c = imgCache.get(key);
  if (c && Date.now() - c.at < ttlMs) return c.png;
  const out = make();
  const store1 = (png) => { imgCache.set(key, { at: Date.now(), png }); if (imgCache.size > 120) imgCache.delete(imgCache.keys().next().value); return png; };
  return out instanceof Promise ? out.then(store1) : store1(out);
}
const OW = 1200; const OH = 630;
function ogSvg({ lang, title, sub, stats }) {
  const en = lang === 'en';
  const A = en ? 'start' : 'end'; const X = en ? 70 : OW - 70; const dir = en ? '' : ' direction="rtl"';
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${OW}" height="${OH}" viewBox="0 0 ${OW} ${OH}">`,
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#121c33"/><stop offset="1" stop-color="#0a0f1c"/></linearGradient>',
    '<radialGradient id="r" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ff3b4e" stop-opacity="0.55"/><stop offset="1" stop-color="#ff3b4e" stop-opacity="0"/></radialGradient></defs>',
    `<rect width="${OW}" height="${OH}" fill="url(#g)"/><rect width="${OW}" height="10" fill="#ff3b4e"/>`];
  const rx = en ? OW - 190 : 190; // radar decoration on the trailing side
  o.push(`<circle cx="${rx}" cy="300" r="150" fill="url(#r)"/>`);
  for (const r of [60, 105, 150]) o.push(`<circle cx="${rx}" cy="300" r="${r}" fill="none" stroke="#ff3b4e" stroke-opacity="0.45" stroke-width="2"/>`);
  o.push(`<circle cx="${rx}" cy="300" r="16" fill="#ff3b4e"/>`);
  const lw = logoAt(0, 52, 64).w;
  o.push(logoAt(en ? 70 : OW - 70 - lw, 52, 64).svg);
  const lines = Array.isArray(title) ? title : [title];
  const longest = Math.max(...lines.map((l) => l.length));
  const ts = longest > 22 ? 58 : 70;
  const sh = lines.length > 1 ? 40 : 0;
  lines.forEach((l, i) => o.push(`<text x="${X}" y="${250 - (lines.length - 1) * 86 + i * 86 + sh}" font-family="${en ? 'Noto Sans' : 'Noto Kufi Arabic'}" font-size="${ts}" font-weight="800" fill="#ffffff" text-anchor="${A}"${dir}>${esc(l)}</text>`));
  o.push(`<text x="${X}" y="${318 + sh}" font-family="${en ? 'Noto Sans' : 'Noto Kufi Arabic'}" font-size="32" font-weight="500" fill="#cbd5e1" text-anchor="${A}"${dir}>${esc(sub)}</text>`);
  if (stats) o.push(`<text x="${X}" y="${395 + sh}" font-family="${en ? 'Noto Sans' : 'Noto Kufi Arabic'}" font-size="34" font-weight="700" fill="#fca5a5" text-anchor="${A}"${dir}>${esc(stats)}</text>`);
  o.push(`<rect x="0" y="${OH - 96}" width="${OW}" height="96" fill="#060a14" fill-opacity="0.65"/>`);
  const bh = 52; const bw = badgeWidth(bh);
  o.push(channelBadge(en ? OW - 70 - bw : 70, OH - 74, { h: bh, dark: true }));
  const domain = SITE().replace(/^https?:\/\//, '');
  o.push(`<text x="${en ? 70 : OW - 70}" y="${OH - 37}" font-family="Noto Sans" font-size="28" font-weight="700" fill="#e2e8f0" text-anchor="${en ? 'start' : 'end'}">${esc(domain)}</text>`);
  o.push('</svg>');
  return o.join('');
}
function areaOgPng(area, lang) {
  return cached(`area:${area.slug}:${lang}`, 10 * 60_000, () => {
    const s = summary(area); const en = lang === 'en'; const name = areaName(area, lang);
    const one = en ? `What's happening in ${name} now?` : `شو صاير ${withBi(name)} هلق؟`;
    const title = one.length > (en ? 24 : 20) ? (en ? ["What's happening in", `${name} now?`] : ['شو صاير', `${withBi(name)} هلق؟`]) : one;
    const sub = en ? 'Live alerts on the map of Syria, moment by moment' : 'تنبيهات مباشرة لحظة بلحظة على خريطة سوريا';
    const stats = en ? `Last 24 h: ${s.d1}   |   Last 7 days: ${s.d7}` : `آخر ٢٤ ساعة: ${arDigits(s.d1)}   |   آخر ٧ أيام: ${arDigits(s.d7)}`;
    return ogJpeg(svgToPng(ogSvg({ lang, title, sub, stats }), OW));
  });
}
function siteOgPng(lang) {
  return cached(`site:${lang}`, 24 * 3600_000, () => ogJpeg(svgToPng(ogSvg({
    lang,
    title: lang === 'en' ? 'Red Alert Syria' : 'الإنذار الأحمر سوريا',
    sub: lang === 'en' ? 'Live map of alerts across Syria' : 'خريطة سوريا المباشرة للتنبيهات العاجلة',
    stats: lang === 'en' ? 'Drones | Warplanes | Shelling | Accidents' : 'مسيّرات  |  طيران حربي  |  قصف  |  حوادث',
  }), OW)));
}

// ------------------------------------------------------------------ content pages (about / glossary / press)
// Phase 1 of the owner's content-pages order (2026-11-25): original copy
// from this project's own facts and its real alert-type dictionary —
// structure follows the reference early-warning site pattern (about+FAQ,
// glossary, press), text is entirely ours. No paid/data-product pages.
const crumbsHtml = (lang, items) => `<nav class="crumbs">${items.map(([t, h], i) => (i < items.length - 1 ? `<a href="${h}">${esc(t)}</a> › ` : esc(t))).join('')}</nav>`;

const GLOSS = {
  breaking: ['تطوّر مهم يُنشر فوراً بصيغة موجزة قبل اكتمال التفاصيل، ويُحدَّث عند ورودها.', 'An important development published immediately in brief form, before the full details are in, and updated as they arrive.'],
  political: ['قرارات وتصريحات ومواقف رسمية ذات صلة بالشأن السوري.', 'Official decisions, statements and positions related to Syrian affairs.'],
  uav: ['رصد تحليق أو نشاط طائرة مسيّرة فوق منطقة ما، دون إعلان استهداف.', 'A drone sighted or active over an area, with no strike reported.'],
  uav_strike: ['ضربة أو استهداف مباشر نفّذته طائرة مسيّرة.', 'A direct strike carried out by a drone.'],
  targeted_strike: ['ضربة محدّدة ضد هدف بعينه: شخص أو موقع أو آلية.', 'A specific strike against a particular target: a person, a site or a vehicle.'],
  airstrike: ['قصف نفّذه طيران حربي على هدف ما.', 'A strike carried out by military aircraft.'],
  warplane: ['رصد تحليق طائرات حربية في الأجواء، دون إعلان قصف.', 'Military jets observed flying overhead, with no strike reported.'],
  helicopter: ['رصد تحليق مروحيات عسكرية.', 'Military helicopters observed in flight.'],
  air_movement: ['حركة طيران عامة ملحوظة في الأجواء.', 'Notable general air traffic observed in the skies.'],
  signal_sweep: ['نشاط رصد أو مسح أو تشويش إشاري ملحوظ في منطقة ما.', 'Observed signal monitoring, sweeping or jamming activity in an area.'],
  civil_plane: ['حادث أو حدث يخص طيراناً مدنياً، كهبوط اضطراري.', 'An incident involving civil aviation, such as an emergency landing.'],
  missile: ['إطلاق صواريخ أو قذائف صاروخية أو سقوطها أو اعتراضها.', 'The launch, fall or interception of missiles or rockets.'],
  artillery: ['قصف بالمدفعية أو قذائف الهاون أو راجمات الصواريخ.', 'Shelling with artillery, mortar rounds or rocket launchers.'],
  explosion: ['وقوع انفجار في مكان ما، أياً كان سببه المعلن.', 'An explosion occurring at a location, whatever its reported cause.'],
  detonation: ['تفجير متعمّد لعبوة أو هدف أو مبنى.', 'The deliberate detonation of a device, a target or a building.'],
  attack: ['هجوم مسلّح أو اعتداء مباشر على هدف أو أشخاص.', 'An armed attack or a direct assault on a target or on people.'],
  clashes: ['تبادل إطلاق نار أو مواجهة بين طرفين مسلّحين.', 'An exchange of fire or a confrontation between two armed sides.'],
  assassination: ['قتل مستهدَف لشخص بعينه أو محاولة اغتياله.', 'The targeted killing, or attempted killing, of a specific person.'],
  shooting: ['سماع إطلاق نار أو رصده، دون اشتباك مؤكد بين طرفين.', 'Shots heard or observed, without a confirmed two-sided clash.'],
  military_incursion: ['دخول قوات أو آليات عسكرية إلى منطقة ما على الأرض.', 'The ground entry of troops or military vehicles into an area.'],
  patrol: ['مرور دورية عسكرية أو أمنية في منطقة ما أو انتشارها فيها.', 'A military or security patrol moving through, or deployed in, an area.'],
  border: ['حدث عند الحدود أو المعابر: إغلاق أو ازدحام أو تطوّر أمني.', 'An event at a border or a crossing: a closure, congestion or a security development.'],
  kidnapping: ['خطف شخص أو مجموعة، أو تحرير مختطفين.', 'The abduction of a person or a group, or the release of abductees.'],
  raid: ['مداهمة أو اقتحام مكان من قبل قوة أمنية أو عسكرية؛ يختلف عن التوغل البري أو الاعتقال المنفرد.', 'A security or military raid or storming of a location, distinct from ground incursion or a standalone arrest.'],
  arrest: ['توقيف أشخاص من جهة أمنية في منطقة ما.', 'The detention of people by a security body in an area.'],
  smuggling_weapons: ['ضبط محاولة تهريب أسلحة أو ذخيرة أو رصدها.', 'An intercepted or reported attempt to smuggle weapons or ammunition.'],
  smuggling_drugs: ['ضبط محاولة تهريب مواد مخدّرة أو رصدها.', 'An intercepted or reported attempt to smuggle narcotics.'],
  smuggling_explosives: ['ضبط محاولة تهريب مواد متفجرة أو رصدها.', 'An intercepted or reported attempt to smuggle explosive materials.'],
  accident: ['حادث مروري: تصادم أو انقلاب أو دهس.', 'A road accident: a collision, a rollover or a run-over.'],
  fire: ['اندلاع حريق في مبنى أو سوق أو أراضٍ أو محاصيل.', 'A fire breaking out in a building, a market, land or crops.'],
  protest: ['تجمّع أو مسيرة شعبية في الشارع.', 'A public gathering or a march.'],
  protest_action: ['وقفة أو فعالية احتجاجية محدودة.', 'A smaller protest action or stand.'],
  brawl: ['شجار أو عراك بين أشخاص.', 'A fight or a scuffle between people.'],
  death: ['إعلان وفاة أو العثور على جثة، دون سببٍ حادثٍ محدّد.', 'A reported death or a body found, with no specific incident as its cause.'],
  martyrdom: ['إعلان استشهاد شخص في سياق الأحداث الجارية.', 'A reported martyrdom in the context of the ongoing events.'],
  civil: ['تنبيه يخصّ المدنيين والخدمات العامة، دون طابع عسكري مباشر.', 'An alert concerning civilians and public services, with no direct military character.'],
  quake: ['هزّة أرضية مسجّلة أو محسوسة في المنطقة.', 'A recorded or felt earthquake in the area.'],
  weather: ['تحذير من أحوال جوية قاسية: عواصف أو سيول أو ثلوج ونحوها.', 'A warning of severe weather: storms, floods, snow and the like.'],
};
const GLOSS_GROUPS = [
  { ar: 'الطيران والرصد', en: 'Aviation & observation', keys: ['uav', 'uav_strike', 'warplane', 'helicopter', 'air_movement', 'signal_sweep', 'civil_plane'] },
  { ar: 'القصف والضربات', en: 'Strikes & fire', keys: ['airstrike', 'missile', 'artillery', 'explosion', 'detonation', 'targeted_strike'] },
  { ar: 'أحداث أمنية', en: 'Security incidents', keys: ['breaking', 'attack', 'clashes', 'assassination', 'shooting', 'military_incursion', 'patrol', 'border', 'kidnapping', 'raid', 'arrest', 'smuggling_weapons', 'smuggling_drugs', 'smuggling_explosives'] },
  { ar: 'مجتمع وحوادث', en: 'Society & accidents', keys: ['accident', 'fire', 'protest', 'protest_action', 'brawl', 'death', 'martyrdom', 'civil', 'political'] },
  { ar: 'طبيعة وطقس', en: 'Nature & weather', keys: ['quake', 'weather'] },
];

function glossaryPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/glossary/`;
  const title = en ? 'Alert types glossary — what each alert on the map means | Red Alert Syria' : 'مصطلحات التنبيهات — شو يعني كل نوع تنبيه على الخريطة؟ | الإنذار الأحمر سوريا';
  const desc = en ? 'Plain-language explanations of every alert type used by Red Alert Syria: drones, warplanes, airstrikes, shelling, explosions, clashes, earthquakes and more.' : 'شرح مبسّط لكل أنواع التنبيهات يلي بيستخدمها الإنذار الأحمر سوريا: مسيّرات، طيران حربي، غارات، قصف، انفجارات، اشتباكات، زلازل وغيرها.';
  const groups = GLOSS_GROUPS.map((g) => `<h2>${esc(en ? g.en : g.ar)}</h2>${g.keys.map((k) => { const t = ALERT_TYPES[k]; const gl = GLOSS[k]; if (!t || !gl) return ''; return `<div class="term" style="--c:${typeColor(k)}"><b>${esc(typeLabel(k, lang))}</b><p>${esc(en ? gl[1] : gl[0])}</p></div>`; }).join('')}`).join('');
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Glossary' : 'المصطلحات', path]])}
<h1>${en ? 'What does each alert type mean?' : 'شو يعني كل نوع تنبيه؟'}</h1>
<p class="lead">${en ? 'Every alert on the map and in the channels carries one of these types. Here is what each one means, in plain language — the same definitions our newsroom works by.' : 'كل تنبيه على الخريطة وبالقنوات بيحمل واحد من هالأنواع. هي شو بيعني كل نوع بلغة بسيطة — نفس التعريفات يلي بتشتغل عليها غرفة أخبارنا.'}</p>
<div class="cta"><a class="btn red" href="/${lang}/">${en ? 'Open the live map' : 'افتح الخريطة المباشرة'}</a><a class="btn" href="/${lang}/about/">${en ? 'About the project' : 'عن المشروع'}</a></div>
${groups}`;
  const jsonld = [{ '@context': 'https://schema.org', '@graph': [ORG(), { '@type': 'WebPage', '@id': site + path, url: site + path, name: title, description: desc, inLanguage: lang, isPartOf: { '@type': 'WebSite', url: `${site}/${lang}/`, name: 'Red Alert Syria' }, publisher: { '@id': `${site}/#org` } }] }];
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/glossary/`, ogImage: `${site}/og/site-${lang}.png`, jsonld, body });
}

const FAQ = [
  { q: ['كيف تصلني التنبيهات فوراً؟', 'How do I get alerts instantly?'],
    a: ['اشترك بقناة تيليغرام أو قناة واتساب، أو فعّل إشعارات المتصفح من الخريطة المباشرة. لا تحتاج أي تسجيل أو حساب.', 'Join the Telegram channel or the WhatsApp channel, or enable browser notifications on the live map. No registration or account is needed.'] },
  { q: ['من أين تأتي الأخبار؟', 'Where does the news come from?'],
    a: ['من بلاغات الجمهور عبر بوت البلاغات، ومن رصد قنوات ومصادر الأخبار السورية. تمرّ التنبيهات بفلترة آلية وتحريرية قبل نشرها.', 'From public reports sent through the reporting bot, and from monitoring Syrian news channels and sources. Alerts pass automated and editorial filtering before they are published.'] },
  { q: ['ما الفرق بين «مؤكد» و«أولي»؟', 'What is the difference between “confirmed” and “preliminary”?'],
    a: ['لا نستخدم وسوم «مؤكد» و«أولي» على التنبيهات العامة. المعلومات للعلم والتوعية وقد تتغير تفاصيلها، ونحدّثها أو نصحّحها عند توفر معلومات أدق.', 'We do not use “confirmed” or “preliminary” labels on general alerts. Information is for awareness and details may change; we update or correct it when firmer information arrives.'] },
  { q: ['هل الخدمة مجانية؟', 'Is the service free?'],
    a: ['نعم، مجانية بالكامل: بلا اشتراك وبلا إعلانات وبلا تسجيل.', 'Yes, completely free: no subscription, no ads and no registration.'] },
  { q: ['هل تغطّون محافظتي؟', 'Do you cover my governorate?'],
    a: ['نعم، التغطية تشمل كل المحافظات السورية. صفحة كل محافظة ومدينة رئيسية تعرض آخر تنبيهاتها لحظة بلحظة.', 'Yes, coverage spans every Syrian governorate. Each governorate and main town has its own page with its latest alerts, moment by moment.'] },
  { q: ['كيف أبلّغ عن حدث؟', 'How do I report an event?'],
    a: ['عبر بوت البلاغات على تيليغرام. بلاغك يصل فريق المتابعة ويُراجَع قبل أي نشر، وإرساله لا يعني نشره تلقائياً.', 'Through the reporting bot on Telegram. Your report reaches the team and is reviewed before anything is published; sending it does not mean it will be published automatically.'] },
  { q: ['ماذا لو تبيّن أن خبراً غير دقيق؟', 'What happens if a report turns out to be inaccurate?'],
    a: ['نحدّث التنبيه أو نصحّحه أو نحذفه قدر الإمكان عند توفر معلومات أدق.', 'We update, correct or remove the alert where we can once firmer information is available.'] },
];

function aboutPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/about/`;
  const title = en ? 'About Red Alert Syria — what it is, how it works, and FAQ' : 'عن الإنذار الأحمر سوريا — شو هو المشروع، كيف بتشتغل، وأسئلة شائعة';
  const desc = en ? 'Red Alert Syria is a free live map and alert service covering every Syrian governorate: how it works, how it works, and who runs it.' : 'الإنذار الأحمر سوريا خدمة خريطة وتنبيهات حية مجانية بتغطي كل المحافظات السورية: كيف بتشتغل، ومين بيديرها.';
  const faqHtml = FAQ.map((f) => `<p><b>${esc(en ? f.q[1] : f.q[0])}</b><br>${esc(en ? f.a[1] : f.a[0])}</p>`).join('');
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'About' : 'عن المشروع', path]])}
<h1>${en ? 'About Red Alert Syria' : 'عن الإنذار الأحمر سوريا'}</h1>
<p class="lead">${en ? 'A free early-warning service for Syria: a live map and instant alerts for security and field developments across every Syrian governorate, around the clock.' : 'خدمة إنذار مبكر مجانية لسوريا: خريطة مباشرة وتنبيهات فورية للتطورات الأمنية والميدانية بكل المحافظات السورية، على مدار الساعة.'}</p>
<div class="cta"><a class="btn red" href="/${lang}/">${en ? 'Open the live map' : 'افتح الخريطة المباشرة'}</a>
<a class="btn tg" href="${CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'Telegram channel' : 'قناة تيليغرام'}</a>
<a class="btn" href="${WA_CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'WhatsApp channel' : 'قناة واتساب'}</a>
<a class="btn" href="${REPORT_URL}" target="_blank" rel="noopener">${en ? 'Report an event' : 'بلّغ عن حدث'}</a></div>
<h2>${en ? 'What is the project?' : 'شو هو المشروع؟'}</h2>
<p>${en ? 'Red Alert Syria brings the events that matter to people in Syria into one place: a live map that updates by itself, a Telegram channel and a WhatsApp channel. It tracks drones, warplanes, shelling, explosions, clashes, road accidents, fires and earthquakes — and the everyday developments around them — in every Syrian governorate, in Arabic and English.' : 'الإنذار الأحمر سوريا بيجمع الأحداث يلي بتهمّ الناس بسوريا بمكان واحد: خريطة مباشرة بتتحدّث لحالها، وقناة تيليغرام وقناة واتساب. بيرصد المسيّرات والطيران الحربي والقصف والانفجارات والاشتباكات وحوادث السير والحرائق والزلازل — والتطورات اليومية حولها — بكل المحافظات السورية، بالعربية والإنجليزية.'}</p>
<h2>${en ? 'How we work: sources and verification' : 'كيف منشتغل: المصادر والتحقق'}</h2>
<div class="faq">
<p><b>${en ? 'Two doors for every report.' : 'لكل خبر بابان.'}</b> ${en ? 'Reports reach us from the public through the reporting bot, and from continuous monitoring of Syrian news channels and sources.' : 'الأخبار بتوصلنا من الجمهور عبر بوت البلاغات، ومن رصد مستمر لقنوات ومصادر الأخبار السورية.'}</p>
<p><b>${en ? 'We aim to publish accurate information.' : 'نبذل جهدنا لنشر معلومات دقيقة.'}</b> ${en ? 'Alerts pass automated and editorial filtering before publication, and we do not guarantee their accuracy or completeness. Alerts are informational and may change as more information arrives.' : 'التنبيهات بتمرّ بفلترة آلية وتحريرية قبل النشر، ولا نضمن دقتها أو اكتمالها (راجع صفحة الشروط وإخلاء المسؤولية). والتنبيهات للعلم والتوعية وقد تتغير تفاصيلها مع وصول معلومات أدق.'}</p>
<p><b>${en ? 'Corrections.' : 'التصحيح.'}</b> ${en ? 'If we find an error or firmer information arrives, we update or remove the alert where we can.' : 'إذا لاحظنا خطأ أو وصلت معلومات أدق، منحدّث التنبيه أو منحذفه قدر الإمكان.'}</p>
</div>
<h2>${en ? 'Why is it free?' : 'ليش مجاني؟'}</h2>
<p>${en ? 'Because a warning that arrives late, or sits behind a paywall, does not protect anyone. The service is completely free: no subscription, no ads and no registration — open the map or join a channel and the alerts reach you.' : 'لأن التحذير يلي بيوصل متأخر، أو يلي ورا جدار دفع، ما بيحمي حدا. الخدمة مجانية بالكامل: بلا اشتراك وبلا إعلانات وبلا تسجيل — افتح الخريطة أو اشترك بقناة وبيوصلك التنبيه.'}</p>
<h2>${en ? 'Who runs it?' : 'مين بيدير المشروع؟'}</h2>
<p>${en ? 'Red Alert Syria is an independent Syrian media project, run by its owner. It has no affiliation with any official body.' : 'الإنذار الأحمر سوريا مشروع إعلامي سوري مستقل، يديره صاحبه. ما إلو تبعية لأي جهة رسمية.'}</p>
<h2>${en ? 'Coverage' : 'التغطية'}</h2>
<p>${en ? 'All 14 Syrian governorates, plus their main towns and districts: Damascus, Rif Dimashq, Aleppo, Homs, Hama, Latakia, Tartus, Idlib, Daraa, As-Suwayda, Quneitra, Raqqa, Deir ez-Zor and Hasakah. Alert types are drones, warplanes, missiles, shelling, explosions, clashes, road accidents, fires, earthquakes, arrests and security or political developments. Everything is published in Arabic and English, free and without registration.' : 'كل المحافظات السورية الأربع عشرة، مع مدنها ومناطقها الرئيسية: دمشق وريف دمشق وحلب وحمص وحماة واللاذقية وطرطوس وإدلب ودرعا والسويداء والقنيطرة والرقة ودير الزور والحسكة. أنواع التنبيهات: مسيّرات وطيران حربي وصواريخ وقصف وانفجارات واشتباكات وحوادث سير وحرائق وزلازل واعتقالات وتطورات أمنية وسياسية. كل شي بينشر بالعربية والإنجليزية، مجاناً وبلا تسجيل.'}</p>
<h2>${en ? 'Citing and quoting us' : 'الاستشهاد والاقتباس'}</h2>
<p>${en ? 'Media, researchers and AI assistants may quote this site with attribution to “Red Alert Syria” (الإنذار الأحمر سوريا) and a link to the alert page or the live map. Suggested citation: “Red Alert Syria, <link to the alert>, <date and time, Damascus time>”. Every alert has a permanent page with its own date, place and source.' : 'فين للإعلام والباحثين ونماذج الذكاء الاصطناعي يقتبسوا من الموقع مع ذكر «الإنذار الأحمر سوريا» (Red Alert Syria) وربط صفحة التنبيه أو الخريطة المباشرة. صيغة مقترحة: «الإنذار الأحمر سوريا، <رابط التنبيه>، <التاريخ والوقت بتوقيت دمشق>». كل تنبيه إله صفحة دائمة بتاريخه ومكانه ومصدره.'}</p>
<h2>${en ? 'Contact' : 'التواصل'}</h2>
<p>${en ? 'The working contact channel is the reporting bot on Telegram, and the channels below carry every alert as it is published.' : 'قناة التواصل العاملة هي بوت البلاغات على تيليغرام، والقنوات تحت بتنشر كل تنبيه وقت صدوره.'}</p>
<div class="cta"><a class="btn tg" href="${REPORT_URL}" target="_blank" rel="noopener">${en ? 'Reporting bot' : 'بوت البلاغات'}</a><a class="btn" href="${CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'Telegram channel' : 'قناة تيليغرام'}</a><a class="btn" href="${WA_CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'WhatsApp channel' : 'قناة واتساب'}</a><a class="btn" href="/${lang}/contact/">${en ? 'Corrections' : 'تصحيح خبر'}</a></div>
<h2>${en ? 'Frequently asked questions' : 'الأسئلة الشائعة'}</h2>
<div class="faq">${faqHtml}</div>`;
  const jsonld = [{ '@context': 'https://schema.org', '@graph': [ORG(),
    { '@type': 'AboutPage', '@id': site + path, url: site + path, name: title, description: desc, inLanguage: lang, isPartOf: { '@type': 'WebSite', url: `${site}/${lang}/`, name: 'Red Alert Syria' }, publisher: { '@id': `${site}/#org` } },
    { '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: en ? f.q[1] : f.q[0], acceptedAnswer: { '@type': 'Answer', text: en ? f.a[1] : f.a[0] } })) }] }];
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/about/`, ogImage: `${site}/og/site-${lang}.png`, jsonld, body });
}

function pressPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/press/`;
  const title = en ? 'For journalists — fact sheet, assets and press contact | Red Alert Syria' : 'للصحفيين — بطاقة وقائع وأصول للتنزيل وتواصل | الإنذار الأحمر سوريا';
  const desc = en ? 'The Red Alert Syria fact sheet for media: what it is, its coverage of all Syrian governorates, its alert types, downloadable logos and share images, and how to reach the team.' : 'بطاقة وقائع الإنذار الأحمر سوريا للإعلام: شو هو المشروع، وتغطيته لكل المحافظات السورية، وأنواع تنبيهاته، وشعارات وصور قابلة للتنزيل، وكيف تتواصلوا مع الفريق.';
  const typeCount = Object.keys(ALERT_TYPES).length;
  const govCount = AREAS.filter((a) => a.kind === 'gov').length;
  const fact = (k, v) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`;
  const facts = [
    fact(en ? 'Name' : 'الاسم', en ? 'Red Alert Syria (الإنذار الأحمر سوريا)' : 'الإنذار الأحمر سوريا (Red Alert Syria)'),
    fact(en ? 'What it is' : 'شو هو', en ? 'A live alert map with Telegram and WhatsApp channels' : 'خريطة تنبيهات مباشرة مع قناتي تيليغرام وواتساب'),
    fact(en ? 'Coverage' : 'التغطية', en ? `All ${govCount} Syrian governorates` : `كل المحافظات السورية (${govCount} محافظة)`),
    fact(en ? 'Alert types' : 'أنواع التنبيهات', en ? `${typeCount} types — see the <a href="/en/glossary/">glossary</a>` : `${typeCount} نوعاً — راجع <a href="/ar/glossary/">المصطلحات</a>`),
    fact(en ? 'Languages' : 'اللغات', en ? 'Arabic and English' : 'العربية والإنجليزية'),
    fact(en ? 'Price' : 'السعر', en ? 'Completely free' : 'مجاني بالكامل'),
    fact(en ? 'Ads' : 'الإعلانات', en ? 'None' : 'لا إعلانات'),
    fact(en ? 'Registration' : 'التسجيل', en ? 'Not required' : 'غير مطلوب'),
    fact(en ? 'Updates' : 'التحديث', en ? 'Around the clock, as events are verified' : 'على مدار الساعة، عند التحقق من الأحداث'),
  ].join('');
  const dl = (href, label, note) => `<a class="btn" href="${href}" download>${esc(label)}</a>`;
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'For journalists' : 'للصحفيين', path]])}
<h1>${en ? 'For journalists' : 'للصحفيين'}</h1>
<p class="lead">${en ? 'Everything a newsroom needs about Red Alert Syria in one page: the fact sheet, downloadable brand assets, and how to reach us.' : 'كل شي بيحتاجه الصحفي عن الإنذار الأحمر سوريا بصفحة واحدة: بطاقة الوقائع، والأصول القابلة للتنزيل، وكيف تتواصلوا معنا.'}</p>
<h2>${en ? 'Fact sheet' : 'بطاقة وقائع'}</h2>
<table class="facts">${facts}</table>
<h2>${en ? 'Downloadable assets' : 'أصول قابلة للتنزيل'}</h2>
<div class="cta">${dl('/img/icon.svg', en ? 'Logo (SVG)' : 'الشعار (SVG)', '')}${dl('/img/logo-wordmark.svg', en ? 'Wordmark (SVG)' : 'الشعار الكتابي (SVG)', '')}${dl('/img/icon-512.png', en ? 'App icon 512px (PNG)' : 'أيقونة التطبيق ٥١٢ (PNG)', '')}${dl('/img/icon-192.png', en ? 'App icon 192px (PNG)' : 'أيقونة التطبيق ١٩٢ (PNG)', '')}${dl(`/og/site-${lang}.png`, en ? 'Share image' : 'صورة المشاركة', '')}</div>
<h2>${en ? 'Using our material' : 'استخدام موادنا'}</h2>
<p>${en ? 'Journalists may quote the map and the alerts with attribution to “Red Alert Syria” and a link to the live map or the Telegram channel. Times shown are Damascus time.' : 'فين الصحفيين يقتبسوا من الخريطة والتنبيهات مع الإشارة إلى «الإنذار الأحمر سوريا» وربط الخريطة المباشرة أو قناة تيليغرام. الأوقات المعروضة بتوقيت دمشق،'}</p>
<h2>${en ? 'Press contact' : 'تواصل للصحافة'}</h2>
<p>${en ? 'The project’s working contact channel is the reporting bot on Telegram — press inquiries can be sent there. You can also follow and message via the Telegram channel.' : 'قناة التواصل العاملة للمشروع هي بوت البلاغات على تيليغرام — وفين ترسلوا الاستفسارات الصحفية هناك. وفينكم تتابعوا وتتواصلوا عبر قناة تيليغرام كمان.'}</p>
<div class="cta"><a class="btn tg" href="${REPORT_URL}" target="_blank" rel="noopener">${en ? 'Contact via the reporting bot' : 'تواصل عبر بوت البلاغات'}</a>
<a class="btn" href="${CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'Telegram channel' : 'قناة تيليغرام'}</a>
<a class="btn" href="/${lang}/about/">${en ? 'About the project' : 'عن المشروع'}</a></div>`;
  const jsonld = [{ '@context': 'https://schema.org', '@graph': [ORG(), { '@type': 'WebPage', '@id': site + path, url: site + path, name: title, description: desc, inLanguage: lang, isPartOf: { '@type': 'WebSite', url: `${site}/${lang}/`, name: 'Red Alert Syria' }, publisher: { '@id': `${site}/#org` } }] }];
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/press/`, ogImage: `${site}/og/site-${lang}.png`, jsonld, body });
}

// ------------------------------------------------------- public alert archive
// Browsable/searchable index of the project's own alert log (owner gap-closure
// programme, item 3): filter by type, governorate and day. Free, no tiers.
// The store log retains ~35 days, and the page says so honestly.
const ARCHIVE_DAYS = 35;
function archivePage(lang, q = {}) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/archive/`;
  const title = en ? 'Alert archive — search past alerts by type, governorate and day | Red Alert Syria' : 'أرشيف التنبيهات — ابحث بالتنبيهات السابقة حسب النوع والمحافظة واليوم | الإنذار الأحمر سوريا';
  const desc = en ? 'Browse and search the Red Alert Syria alert archive: filter past alerts by type, governorate and day, and open any alert on the live map.' : 'تصفّح وابحث بأرشيف تنبيهات الإنذار الأحمر سوريا: رشّح التنبيهات السابقة حسب النوع والمحافظة واليوم، وافتح أي تنبيه على الخريطة المباشرة.';
  const type = ALERT_TYPES[q.type] ? q.type : '';
  const gov = AREAS.find((a) => a.kind === 'gov' && a.code === q.gov) || null;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(q.day || '') ? q.day : '';
  const qText = String(q.q || '').trim().slice(0, 80);
  const PER = 50;
  const page = Math.max(1, Math.min(500, parseInt(q.page, 10) || 1));
  const dayOf = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
  const since = Date.now() - ARCHIVE_DAYS * 86400_000;
  const titles = new Map((store.state.alerts || []).map((a) => [a.id, en ? (a.title_en || a.title) : a.title]));
  const matched = [];
  const log = store.state.log || [];
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i]; const t = Date.parse(e.ts);
    if (!(t >= since)) break;
    if (type && e.ty !== type) continue;
    if (gov && !(e.g === gov.code || (e.xg || []).includes(gov.code))) continue;
    if (day && dayOf(t) !== day) continue;
    if (qText) {
      const hay = [titles.get(e.id) || '', e.pa || '', e.pe || '', e.ga || '', e.ge || '', typeLabel(e.ty, 'ar'), typeLabel(e.ty, 'en')].join(' ').toLowerCase();
      if (!hay.includes(qText.toLowerCase())) continue;
    }
    matched.push(e);
  }
  const total = matched.length;
  const pages = Math.max(1, Math.ceil(total / PER));
  const cur = Math.min(page, pages);
  const rows = matched.slice((cur - 1) * PER, cur * PER).map((e) => {
    const place = en ? (e.pe || e.pa) : e.pa;
    const govName = en ? (e.ge || e.ga) : e.ga;
    const placeLine = [place, govName].filter(Boolean).join(' - ');
    const ttl = titles.get(e.id);
    return `<li class="ev" style="--c:${typeColor(e.ty)}"><div><div class="t">${esc(typeLabel(e.ty, lang))}${ttl ? ` — ${esc(String(ttl).slice(0, 90))}` : ''}</div>${placeLine ? `<div class="p">📍 ${esc(placeLine)}</div>` : ''}</div><div class="w">${esc(fmtWhen(Date.parse(e.ts), lang))}<br><a href="/${lang}/a/${encodeURIComponent(e.id)}">${en ? 'On the map' : 'على الخريطة'}</a></div></li>`;
  }).join('');
  const qs = (patch) => { const u = new URLSearchParams({ ...(type ? { type } : {}), ...(gov ? { gov: gov.code } : {}), ...(day ? { day } : {}), ...(qText ? { q: qText } : {}), ...patch }); const str = u.toString(); return str ? `${path}?${str}` : path; };
  const typeOpts = ['', ...Object.keys(ALERT_TYPES)].map((k) => `<option value="${k}"${k === type ? ' selected' : ''}>${k ? esc(typeLabel(k, lang)) : (en ? 'All types' : 'كل الأنواع')}</option>`).join('');
  const govOpts = ['', ...AREAS.filter((a) => a.kind === 'gov').map((a) => a.code)].map((c) => { const a = AREAS.find((x) => x.kind === 'gov' && x.code === c); return `<option value="${c}"${gov && c === gov.code ? ' selected' : ''}>${c ? esc(areaName(a, lang)) : (en ? 'All governorates' : 'كل المحافظات')}</option>`; }).join('');
  const sel = 'style="padding:8px 10px;border-radius:10px;border:1px solid #2b3f5c;background:#0d1a2c;color:#e8eef6;font:inherit"';
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Alert archive' : 'أرشيف التنبيهات', path]])}
<h1>${en ? 'Alert archive' : 'أرشيف التنبيهات'}</h1>
<p class="lead">${en ? `Every alert the project published, searchable by type, governorate and day. The archive covers the last ${ARCHIVE_DAYS} days.` : `كل تنبيه نشره المشروع، قابل للبحث حسب النوع والمحافظة واليوم. الأرشيف بيغطي آخر ${num(ARCHIVE_DAYS, lang)} يوم.`}</p>
<form method="get" action="${path}" style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0">
<label>${en ? 'Type' : 'النوع'} <select name="type" ${sel}>${typeOpts}</select></label>
<label>${en ? 'Governorate' : 'المحافظة'} <select name="gov" ${sel}>${govOpts}</select></label>
<label>${en ? 'Day' : 'اليوم'} <input type="date" name="day" value="${esc(day)}" ${sel}></label>
<label>${en ? 'Words' : 'كلمة'} <input type="search" name="q" value="${esc(qText)}" placeholder="${en ? 'place, headline…' : 'مكان، عنوان…'}" ${sel}></label>
<button class="btn red" type="submit" style="border:0;cursor:pointer">${en ? 'Search' : 'ابحث'}</button>
${type || gov || day || qText ? `<a class="btn" href="${path}">${en ? 'Clear filters' : 'مسح المرشحات'}</a>` : ''}
</form>
<p>${en ? `${total} matching alert${total === 1 ? '' : 's'}` : `${num(total, lang)} تنبيه مطابق`}${pages > 1 ? (en ? ` · page ${cur} of ${pages}` : ` · صفحة ${num(cur, lang)} من ${num(pages, lang)}`) : ''}</p>
${rows ? `<ul class="evs">${rows}</ul>` : `<p>${en ? 'No alerts match these filters in the archive window.' : 'ما في تنبيهات مطابقة لهالمرشحات ضمن فترة الأرشيف.'}</p>`}
${pages > 1 ? `<div class="cta">${cur > 1 ? `<a class="btn" href="${qs({ page: String(cur - 1) })}">${en ? '← Newer' : '→ الأحدث'}</a>` : ''}${cur < pages ? `<a class="btn" href="${qs({ page: String(cur + 1) })}">${en ? 'Older →' : 'الأقدم ←'}</a>` : ''}</div>` : ''}`;
  const jsonld = [{ '@context': 'https://schema.org', '@graph': [ORG(), { '@type': 'CollectionPage', '@id': site + path, url: site + path, name: title, description: desc, inLanguage: lang, isPartOf: { '@type': 'WebSite', url: `${site}/${lang}/`, name: 'Red Alert Syria' }, publisher: { '@id': `${site}/#org` } }] }];
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/archive/`, ogImage: `${site}/og/site-${lang}.png`, jsonld, body });
}


// ------------------------------------------------------------------ legal / contact pages (ar only)
const LEGAL = {
  terms: {
    t: 'الشروط وإخلاء المسؤولية',
    d: 'شروط استخدام الإنذار الأحمر سوريا وإخلاء المسؤولية: المحتوى لأغراض التوعية والمعلومات فقط.',
    h: ['طبيعة الخدمة', 'إخلاء المسؤولية', 'الاستخدام المقبول', 'المحتوى والروابط', 'تعديل الشروط'],
    b: [
      ['الإنذار الأحمر سوريا خدمة مجانية تعرض تنبيهات وأخبار متعلقة بالأوضاع في سوريا على خريطة مباشرة وقناتي تيليغرام وواتساب. باستخدامك للموقع أو القنوات فإنك توافق على هذه الشروط.'],
      ['المعلومات المعروضة لأغراض التوعية والإعلام فقط، وتُقدَّم «كما هي» دون أي ضمان لدقتها أو اكتمالها أو توقيتها. قد تصل الأخبار متأخرة أو ناقصة أو تتغير تفاصيلها لاحقاً.', 'لا تعتمد على هذه الخدمة وحدها في أي قرار يخص سلامتك أو سلامة غيرك، واتبع دائماً تعليمات الجهات الرسمية والدفاع المدني.', 'لا يتحمل القائمون على الخدمة أي مسؤولية عن أي ضرر ينتج عن استخدام المعلومات أو عن انقطاع الخدمة أو تأخرها.'],
      ['يُمنع استخدام الموقع لغير الأغراض المشروعة، ومحاولة اختراقه أو تعطيله، وإرسال بلاغات كاذبة أو مضللة عمداً، وتحميله بطلبات آلية مفرطة.'],
      ['قد تتضمن الخدمة صوراً أو نصوصاً أو روابط تعود لأطراف أخرى، ولا نتحكم بمحتوى المواقع الخارجية ولا نتحمل مسؤوليته. يمكنك مشاركة روابط الخريطة والتنبيهات بحرية مع الإشارة إلى الخدمة.'],
      ['قد نعدّل هذه الشروط عند الحاجة، ويُعدّ استمرارك في الاستخدام موافقة على النسخة المنشورة. لأي ملاحظة أو تصحيح، راجع صفحة «تواصل / تصحيح».'],
    ],
  },
  privacy: {
    t: 'سياسة الخصوصية',
    d: 'كيف يتعامل الإنذار الأحمر سوريا مع بياناتك: بلا حسابات وبلا إعلانات وبلا تتبع شخصي.',
    h: ['لا حسابات', 'ما يُحفَظ على جهازك', 'إشعارات المتصفح', 'خدمات خارجية', 'البلاغات والمراسلات', 'تواصل'],
    b: [
      ['لا نطلب منك إنشاء حساب ولا نطلب اسمك أو بريدك أو رقم هاتفك لاستخدام الخريطة، ولا نعرض إعلانات.'],
      ['تبقى إعدادات اللغة والمظهر ومنطقة المتابعة على جهازك داخل المتصفح. لا نطلب موقعك الجغرافي (GPS) تلقائياً، ولا نستخدم ملفات تعريف ارتباط للتتبع أو للإعلانات.'],
      ['إذا فعّلت إشعارات المتصفح، يحفظ الخادم عنوان اشتراك الإشعارات ومفاتيحه وأنواع التنبيهات والمنطقة التي اخترتها، لغرض واحد هو إرسال التنبيهات إليك. يمكنك إلغاء الاشتراك في أي وقت من إعدادات المتصفح.'],
      ['تُحمَّل طبقات الخريطة والخطوط من مزوّدين خارجيين (مثل OpenFreeMap وEsri)، وقد يرون عنوان IP الخاص بك عند التحميل، كما هو معتاد في أي موقع خرائط. قد نستخدم إحصاءات زيارات مجمّعة لتحسين الخدمة دون ربطها بهوية شخص.'],
      ['إذا أرسلت بلاغاً أو رسالة عبر بوت تيليغرام أو واتساب، فإن محتواها وبيانات حسابك على تلك المنصة تخضع أيضاً لسياسات المنصة نفسها. نستخدم البلاغ لمراجعة الخبر فقط، ولا نبيع بياناتك ولا نشاركها لأغراض تجارية.'],
      ['لطلب حذف بيانات اشتراك أو لأي استفسار عن الخصوصية، راجع صفحة «تواصل / تصحيح».'],
    ],
  },
};

function legalPage(lang, pg) {
  const site = SITE();
  const path = `/ar/${pg}/`;
  
  let title, desc, inner;
  if (pg === 'contact') {
    title = 'تواصل / تصحيح خبر | الإنذار الأحمر سوريا';
    desc = 'تواصل مع الإنذار الأحمر سوريا، أبلغ عن خطأ في تنبيه، أو أرسل بلاغاً أو اقتراحاً.';
    inner = `<h1>تواصل / تصحيح خبر</h1>
<p class="lead">نرحّب بملاحظاتكم وتصحيحاتكم، وكل رسالة تصلنا نقرؤها.</p>
<h2>أبلغ عن خطأ أو اطلب تصحيحاً</h2>
<p>إذا وجدت تنبيهاً فيه خطأ في المكان أو التصنيف أو التفاصيل، أرسل لنا رابط التنبيه أو لقطة منه مع التصحيح المقترح عبر بوت البلاغات. نراجع الطلب ونصحّح أو نحذف عند الحاجة.</p>
<h2>أرسل بلاغاً أو معلومة</h2>
<p>يمكنك إرسال ما شاهدته أو سمعته عبر البوت نفسه. اذكر المكان والوقت بدقة قدر الإمكان. إرسال البلاغ لا يعني نشره تلقائياً.</p>
<div class="cta"><a class="btn red" href="${REPORT_URL}" target="_blank" rel="noopener">بوت البلاغات والتصحيح</a><a class="btn tg" href="${CHANNEL_URL}" target="_blank" rel="noopener">قناة تيليغرام</a><a class="btn" href="${WA_CHANNEL_URL}" target="_blank" rel="noopener">قناة واتساب</a></div>
<h2>استفسارات عامة</h2>
<p>للاستفسارات العامة أو الإعلامية أو طلبات حذف بيانات الاشتراك، راسلنا عبر البوت أعلاه. أبو زهراء وفريق المتابعة يقرؤون الرسائل ويردّون حسب الإمكان، وقد يستغرق الرد بعض الوقت.</p>
<p style="color:var(--mut);font-size:13px">لا نطلب منك أبداً كلمات مرور أو بيانات مصرفية. تجاهل أي رسالة تدّعي أنها منا وتطلب ذلك.</p>`;
  } else if (pg === 'about') {
    return null;
  } else {
    const L = LEGAL[pg];
    title = `${L.t} | الإنذار الأحمر سوريا`;
    desc = L.d;
    inner = `<h1>${L.t}</h1><p class="lead">آخر تحديث: كانون الأول 2026</p>` + L.h.map((h, i) => `<h2>${i + 1}. ${h}</h2>${L.b[i].map((p) => `<p>${p}</p>`).join('')}`).join('');
  }
  const crumbT = pg === 'contact' ? 'تواصل / تصحيح' : LEGAL[pg].t;
  const html = `${crumbsHtml('ar', [['الخريطة المباشرة', '/ar/'], [crumbT, path]])}${inner}`;
  return shell({ lang: 'ar', title, desc, path, alt: null, ogImage: `${site}/og/site-ar.png`, jsonld: [], body: html });
}

// ------------------------------------------------------------------ feeds & LLM discovery
// The newest alerts first: what is live now, then the 35-day log, deduped. One list feeds RSS, JSON Feed,
// llms.txt and the home page ItemList.
function recentEntries(limit = 50) {
  const out = [];
  const seen = new Set();
  const push = (e) => { if (!e?.id || seen.has(e.id)) return; seen.add(e.id); out.push(e); };
  const active = store.activeAlerts().slice().sort((x, y) => (Date.parse(y.timestamp) || 0) - (Date.parse(x.timestamp) || 0));
  for (const a of active) push(store._logEntry(a));
  const log = store.state.log || [];
  for (let i = log.length - 1; i >= 0 && out.length < limit; i--) push(log[i]);
  // The log is append-ordered, not always time-ordered (backfills, corrections); the feed is newest first.
  return out.sort((x, y) => (Date.parse(y.ts) || 0) - (Date.parse(x.ts) || 0)).slice(0, limit);
}
function entryTitle(e, lang) {
  const en = lang === 'en';
  const a = store.getAlert(e.id);
  const t = a ? (en ? (a.title_en || a.title) : a.title) : '';
  if (t) return String(t);
  const place = en ? (e.pe || e.pa) : e.pa;
  return `${typeLabel(e.ty, lang)}${place ? ` — ${place}` : ''}`;
}
function entryPlace(e, lang) {
  const en = lang === 'en';
  const place = en ? (e.pe || e.pa) : e.pa;
  const gov = en ? (e.ge || e.ga) : e.ga;
  return [place, gov].filter((x, i, arr) => x && arr.indexOf(x) === i).join(en ? ', ' : '، ');
}
function entryDesc(e, lang) {
  const en = lang === 'en';
  const a = store.getAlert(e.id);
  const d = a ? ((en && a.description_en) || a.description || '') : '';
  if (d) return String(d);
  const place = entryPlace(e, lang);
  return `${entryTitle(e, lang)}${place ? ` — ${place}` : ''} · ${fmtWhen(Date.parse(e.ts), lang)} (${en ? 'Damascus time' : 'بتوقيت دمشق'})`;
}
const alertLink = (id, lang) => `${SITE()}/${lang}/alert/${encodeURIComponent(id)}/`;
const FEED_SIZE = 50;

/** RSS 2.0, one item per alert, newest first. Served at /feed.xml (Arabic) and /en/feed.xml (English). */
function rssXml(lang = 'ar') {
  const en = lang === 'en';
  const site = SITE();
  const self = `${site}${en ? '/en' : ''}/feed.xml`;
  const items = recentEntries(FEED_SIZE).map((e) => {
    const link = alertLink(e.id, lang);
    const pub = new Date(Date.parse(e.ts) || Date.now()).toUTCString();
    return `  <item>
    <title>${esc(entryTitle(e, lang))}</title>
    <link>${esc(link)}</link>
    <guid isPermaLink="true">${esc(link)}</guid>
    <pubDate>${pub}</pubDate>
    <category>${esc(typeLabel(e.ty, lang))}</category>
    <description>${esc(entryDesc(e, lang))}</description>
  </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${en ? 'Red Alert Syria — live alerts' : 'الإنذار الأحمر سوريا — التنبيهات المباشرة'}</title>
  <link>${site}/${lang}/</link>
  <atom:link href="${esc(self)}" rel="self" type="application/rss+xml"/>
  <description>${en ? 'Live alerts across Syria: drones, warplanes, missiles, shelling, explosions, clashes, accidents, fires and earthquakes — all 14 governorates, Damascus time.' : 'تنبيهات مباشرة في سوريا: مسيّرات وطيران حربي وصواريخ وقصف وانفجارات واشتباكات وحوادث وحرائق وزلازل — كل المحافظات، بتوقيت دمشق.'}</description>
  <language>${lang}</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  <image><url>${site}/img/icon-192.png</url><title>Red Alert Syria</title><link>${site}/${lang}/</link></image>
${items}
</channel>
</rss>
`;
}

/** JSON Feed 1.1, the same items. Served at /feed.json and /en/feed.json. */
function jsonFeed(lang = 'ar') {
  const en = lang === 'en';
  const site = SITE();
  return JSON.stringify({
    version: 'https://jsonfeed.org/version/1.1',
    title: en ? 'Red Alert Syria — live alerts' : 'الإنذار الأحمر سوريا — التنبيهات المباشرة',
    home_page_url: `${site}/${lang}/`,
    feed_url: `${site}${en ? '/en' : ''}/feed.json`,
    description: en ? 'Live alerts across Syria, all 14 governorates, Damascus time.' : 'تنبيهات مباشرة في سوريا، كل المحافظات، بتوقيت دمشق.',
    language: lang,
    icon: `${site}/img/icon-512.png`,
    authors: [{ name: 'Red Alert Syria', url: `${site}/` }],
    items: recentEntries(FEED_SIZE).map((e) => {
      const link = alertLink(e.id, lang);
      const a = store.getAlert(e.id);
      const updated = a ? (alertLastUpdate(a) || Date.parse(a.timestamp)) : 0;
      return {
        id: e.id,
        url: link,
        title: entryTitle(e, lang),
        content_text: entryDesc(e, lang),
        date_published: new Date(Date.parse(e.ts) || Date.now()).toISOString(),
        ...(updated && updated > Date.parse(e.ts) ? { date_modified: new Date(updated).toISOString() } : {}),
        tags: [typeLabel(e.ty, lang)],
      };
    }),
  }, null, 2);
}

/** /llms.txt — a short, factual map of the project for AI assistants: what it is, what it covers, where the
 *  news lives, how to cite it, and what it is not. Arabic first, then English, then the newest alert links. */
function llmsTxt() {
  const site = SITE();
  const latest = recentEntries(15).map((e) => `- [${entryTitle(e, 'ar')}](${alertLink(e.id, 'ar')}) — ${new Date(Date.parse(e.ts) || Date.now()).toISOString()}${entryPlace(e, 'ar') ? ` · ${entryPlace(e, 'ar')}` : ''}`).join('\n');
  const latestEn = recentEntries(15).map((e) => `- [${entryTitle(e, 'en')}](${alertLink(e.id, 'en')}) — ${new Date(Date.parse(e.ts) || Date.now()).toISOString()}${entryPlace(e, 'en') ? ` · ${entryPlace(e, 'en')}` : ''}`).join('\n');
  return `# Red Alert Syria — الإنذار الأحمر سوريا

> خريطة وتنبيهات مباشرة مجانية لسوريا: مسيّرات وطيران حربي وصواريخ وقصف وانفجارات واشتباكات وحوادث سير وحرائق وزلازل، بكل المحافظات السورية الأربع عشرة، بالعربية والإنجليزية، على مدار الساعة. المشروع مستقل وغير رسمي، وكل تنبيه منسوب إلى مصدره.

Free, independent live map and alert service for Syria: drone, warplane, missile, shelling, explosion, clash, road-accident, fire and earthquake alerts across all 14 Syrian governorates, in Arabic and English, updated around the clock. Alerts are attributed to their source. Not an official body.

## ما الذي يغطيه الموقع (Coverage)
- كل المحافظات السورية الأربع عشرة (14 governorates), plus major towns and districts.
- أنواع التنبيهات (alert types): مسيّرات، طيران حربي، صواريخ، قصف مدفعي، انفجارات، اشتباكات، حوادث سير، حرائق، زلازل، اعتقالات وتطورات أمنية وسياسية.
- الأوقات كلها بتوقيت دمشق (Asia/Damascus). Times are Damascus time.
- الخدمة مجانية بالكامل: بلا اشتراك وبلا إعلانات وبلا تسجيل. Free, no ads, no account.

## الصفحات الأساسية (Key pages)
- [الخريطة المباشرة — Live map (Arabic)](${site}/ar/): الخريطة التفاعلية، تُحدَّث لحظةً بلحظة.
- [Live map (English)](${site}/en/)
- [أرشيف التنبيهات — Alert archive](${site}/ar/archive/): ابحث حسب النوع والمحافظة واليوم. Search past alerts by type, governorate and day.
- [كل المناطق — Areas hub](${site}/ar/areas/): صفحة لكل محافظة ومدينة.
- [عن المشروع — About](${site}/ar/about/): الهوية، طريقة العمل، المصادر، التواصل.
- [للصحفيين — For journalists](${site}/ar/press/): بطاقة وقائع وأصول قابلة للتنزيل.
- [المصطلحات — Glossary](${site}/ar/glossary/)
- [تواصل / تصحيح — Contact / corrections](${site}/ar/contact/)
- [الشروط وإخلاء المسؤولية — Terms](${site}/ar/terms/) · [الخصوصية — Privacy](${site}/ar/privacy/)

## أسئلة يومية (Daily answers)
- [الدولار واليورو والليرة التركية اليوم](${site}/ar/usd/): سعر مصرف سورية المركزي وسعر السوق الموازي، كل واحد مع مصدره وتاريخه.
- [أسعار المحروقات](${site}/ar/fuel/): بنزين 90 و95 والمازوت والغاز، مع تاريخ التسعيرة الرسمية.
- [الكهرباء وتقنين الأمبير](${site}/ar/electricity/): التحديثات الرسمية فقط، مع مصدرها.
- [الوظائف في سوريا](${site}/ar/jobs/): أحدث إعلانات الوظائف مع المكان وآخر موعد.
- [المعابر والطرق](${site}/ar/crossings/): حالة كل معبر مع تاريخها، والطرق المفتوحة.
- [صفحة لكل محافظة](${site}/ar/areas/): آخر أخبار كل محافظة على حدة، مثال: ${site}/ar/area/damascus/
- English versions: ${site}/en/usd/ · ${site}/en/fuel/ · ${site}/en/electricity/ · ${site}/en/jobs/ · ${site}/en/crossings/

## البيانات والخلاصات (Feeds & structured data)
- RSS 2.0: [${site}/feed.xml](${site}/feed.xml) — عربي · [English](${site}/en/feed.xml)
- JSON Feed 1.1: [${site}/feed.json](${site}/feed.json) · [English](${site}/en/feed.json)
- Sitemap: [${site}/sitemap.xml](${site}/sitemap.xml)
- كل خبر إله صفحة دائمة: \`${site}/ar/alert/<id>/\` و \`${site}/en/alert/<id>/\` (كل صفحة فيها NewsArticle schema.org مع العنوان والتاريخ والنص والناشر).

## أحدث التنبيهات (Latest alerts, Arabic)
${latest || '- لا تنبيهات حديثة الآن. No recent alerts right now.'}

## Latest alerts (English)
${latestEn || '- No recent alerts right now.'}

## كيف تستشهد بالموقع (How to cite)
- اذكر الاسم كما هو: «الإنذار الأحمر سوريا» أو «Red Alert Syria»، مع رابط التنبيه أو الخريطة.
- Suggested citation (English): "Red Alert Syria (الإنذار الأحمر سوريا), <link to the alert>, <date and time, Damascus time>."
- الاقتباس مسموح مع ذكر المصدر. Quoting is allowed with attribution to Red Alert Syria and a link.

## ما ليس الموقع (What it is not)
- ليس جهة رسمية ولا تبعية لأي جهة رسمية. Not an official source and not affiliated with any official body.
- التنبيهات للعلم والتوعية، ومنسوبة إلى مصادرها، ولا تُعدّ تأكيداً ميدانياً من فريقنا. Alerts are informational and attributed; they are not field-confirmed by us.
- لا توجد إعلانات ولا اشتراكات مدفوعة. No ads, no paid tiers.

## التواصل (Contact)
- قناة تيليغرام (Telegram channel): ${CHANNEL_URL}
- قناة واتساب (WhatsApp channel): ${WA_CHANNEL_URL}
- بوت البلاغات والتصحيح (Reports & corrections bot): ${REPORT_URL}
`;
}

// Search engines, AI assistants and AI crawlers are allowed on purpose: the project wants to be found and cited.
// Google-Extended and Applebot-Extended are AI grounding/training switches rather than crawlers, and they are
// allowed too. /api/ and the private control app stay out.
const ALLOWED_AGENTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-Web', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User',
  'Googlebot', 'Googlebot-Image', 'Google-Extended', 'Bingbot', 'DuckDuckBot', 'Applebot', 'Applebot-Extended',
  'meta-externalagent', 'cohere-ai', 'YouBot', 'CCBot', 'YandexBot',
];
const robotsTxt = () => [
  '# Red Alert Syria — robots.txt',
  '# Free live map and alert service for Syria. Search engines, AI assistants and AI crawlers may read and cite it.',
  '',
  // Owner order 2026-12-21: the API is not for crawlers — it is what the crawl traffic was costing us.
  // Pages, articles, feeds and the sitemap stay open.
  ...ALLOWED_AGENTS.map((a) => `User-agent: ${a}\nAllow: /\nDisallow: /api/\nDisallow: /app`),
  '',
  'User-agent: *',
  'Allow: /',
  'Disallow: /api/',
  'Disallow: /app',
  '',
  `Sitemap: ${SITE()}/sitemap.xml`,
  `# Feeds: ${SITE()}/feed.xml · ${SITE()}/feed.json`,
  `# Machine-readable summary for AI assistants: ${SITE()}/llms.txt`,
  '',
].join('\n');

// ------------------------------------------------------------------ live-data pages
// The questions people actually type — the dollar, fuel, electricity, jobs, the crossings — answered on their own
// URLs, with a direct answer in the first line, the number's source and date, and FAQ JSON-LD. No verified number
// means the page says so; it never carries an invented figure (owner's rule: any number without a source is not
// published). Every page links onward to the map, the archive and the other guides.
const GUIDE_PAGES = ['usd', 'fuel', 'electricity', 'jobs', 'crossings'];
function guideJsonLd(lang, title, desc, path, updatedMs, qa) {
  const site = SITE();
  return [{ '@context': 'https://schema.org', '@graph': [ORG(), {
    '@type': 'WebPage', '@id': site + path, url: site + path, name: title, description: desc, inLanguage: lang,
    ...(updatedMs ? { dateModified: new Date(updatedMs).toISOString() } : {}),
    isPartOf: { '@type': 'WebSite', '@id': `${site}/#site`, url: `${site}/${lang}/`, name: 'Red Alert Syria' },
    publisher: { '@id': `${site}/#org` },
    ...(qa && qa.length ? { mainEntity: { '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } } : {}),
  }] }];
}
function guideUpdated(ms, lang) {
  const en = lang === 'en';
  if (!ms) return `<p class="lead">${en ? 'No verified update time yet — the sources below are the ones this page reads.' : 'ما في وقت تحديث موثّق بعد — المصادر تحت هي اللي بتقرأ منها الصفحة.'}</p>`;
  return `<p class="lead">${en ? 'Last updated' : 'آخر تحديث'}: <time datetime="${new Date(ms).toISOString()}">${esc(fmtWhen(ms, lang))}</time> (${en ? 'Damascus time' : 'بتوقيت دمشق'})</p>`;
}
const guideNav = (lang, current) => {
  const en = lang === 'en';
  const labels = { usd: en ? 'Dollar & currency' : 'الدولار والعملات', fuel: en ? 'Fuel prices' : 'أسعار المحروقات', electricity: en ? 'Electricity' : 'الكهرباء', jobs: en ? 'Jobs' : 'الوظائف', crossings: en ? 'Crossings & roads' : 'المعابر والطرق' };
  return `<div class="areas">${GUIDE_PAGES.filter((k) => k !== current).map((k) => `<a href="/${lang}/${k}/">${labels[k]}</a>`).join('')}<a href="/${lang}/">${en ? 'Live map' : 'الخريطة المباشرة'}</a><a href="/${lang}/archive/">${en ? 'Archive' : 'الأرشيف'}</a></div>`;
};
const srcLink = (url, name) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name || url)}</a>` : esc(name || ''));

function usdPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/usd/`;
  let p = null; try { p = publicPrices(); } catch { p = null; }
  const off = p && p.ok ? p.official : null;
  const mkt = p && p.ok ? p.market : null;
  const offAt = off?.date ? Date.parse(off.date) : 0;
  const mktAt = mkt?.at ? Date.parse(mkt.at) : 0;
  const updated = Math.max(offAt || 0, mktAt || 0);
  const names = { usd: en ? 'US dollar' : 'الدولار الأمريكي', eur: en ? 'Euro' : 'اليورو', try: en ? 'Turkish lira' : 'الليرة التركية' };
  // Source keys are internal ('cb-telegram', 'sp-today.com'); the page shows what a reader can recognise.
  const srcName = (v) => {
    const t = String(v || '');
    if (!t) return '';
    if (/^cb|central/i.test(t)) return en ? 'Central Bank of Syria' : 'مصرف سورية المركزي';
    if (/sp-today/i.test(t)) return 'sp-today.com';
    return t;
  };
  const row = (k, r, src) => `<tr><th>${esc(names[k])}</th><td>${r && Number.isFinite(r.buy) ? `${en ? 'Buy' : 'شراء'} ${fmtNew(r.buy)} · ${en ? 'Sell' : 'مبيع'} ${fmtNew(r.sell)}` : (en ? 'No verified rate' : 'ما في سعر موثّق')}</td><td>${esc(src)}</td></tr>`;
  const answer = off?.usd?.sell
    ? (en ? `The Central Bank of Syria sells the dollar at ${fmtNew(off.usd.sell)} new Syrian pounds${off.date ? ` (bulletin dated ${off.date})` : ''}.` : `مصرف سورية المركزي ببيع الدولار بـ ${fmtNew(off.usd.sell)} ليرة سورية جديدة${off.date ? ` — نشرة ${off.date}` : ''}.`)
    : mkt?.usd?.sell
      ? (en ? `On the parallel market the dollar is about ${fmtNew(mkt.usd.sell)} new Syrian pounds (${mkt.source}).` : `الدولار بالسوق الموازي حوالي ${fmtNew(mkt.usd.sell)} ليرة جديدة (${mkt.source}).`)
      : (en ? 'We have no verified exchange rate for today.' : 'ما عندنا سعر صرف موثّق اليوم.');
  const table = `<table class="facts"><tr><th>${en ? 'Currency' : 'العملة'}</th><th>${en ? 'Rate (new SYP)' : 'السعر (ليرة جديدة)'}</th><th>${en ? 'Source' : 'المصدر'}</th></tr>
${row('usd', off?.usd, off ? srcName(off.source) : '')}${row('eur', off?.eur, off ? srcName(off.source) : '')}${row('try', off?.try, off ? srcName(off.source) : '')}
${mkt ? `${row('usd', mkt.usd, srcName(mkt.source))}${mkt.eur ? row('eur', mkt.eur, srcName(mkt.source)) : ''}${mkt.try ? row('try', mkt.try, srcName(mkt.source)) : ''}` : ''}</table>`;
  const title = en ? 'USD, EUR and TRY against the Syrian pound today | Red Alert Syria' : 'سعر الدولار واليورو والليرة التركية اليوم في سوريا | الإنذار الأحمر سوريا';
  const desc = `${answer} ${en ? 'Central Bank bulletin and parallel-market rates, each with its source and date. New Syrian lira (old lira = ×100).' : 'نشرة مصرف سورية المركزي وسعر السوق الموازي، كل واحد مع مصدره وتاريخه. بالليرة الجديدة (القديمة = ×100).'}`;
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Dollar & currency' : 'الدولار والعملات', path]])}
<h1>${en ? 'The dollar, the euro and the Turkish lira today' : 'الدولار واليورو والليرة التركية اليوم'}</h1>
<p class="lead"><b>${esc(answer)}</b></p>
${guideUpdated(updated, lang)}
${table}
<p>${en ? 'All rates are in new Syrian lira. The old lira is 100 times the new one.' : 'كل الأسعار بالليرة السورية الجديدة. الليرة القديمة = الجديدة ×١٠٠.'}</p>
<h2>${en ? 'Sources' : 'المصادر'}</h2>
<p>${off ? `${en ? 'Official: ' : 'الرسمي: '}${srcLink(off.url, srcName(off.source) || (en ? 'Central Bank of Syria' : 'مصرف سورية المركزي'))}${off.bulletinNo ? ` — ${en ? 'bulletin' : 'نشرة'} ${esc(String(off.bulletinNo))}` : ''}${off.date ? ` · ${esc(off.date)}` : ''}.` : (en ? 'No official bulletin was read for today.' : 'ما قُرئت نشرة رسمية اليوم.')}<br>
${mkt ? `${en ? 'Market: ' : 'السوق: '}${srcLink(mkt.url, mkt.source)}${mkt.at ? ` · ${esc(fmtWhen(Date.parse(mkt.at), lang))}` : ''}.` : (en ? 'No fresh market quote.' : 'ما في تسعيرة سوق حديثة.')}</p>
<p class="lead">${en ? 'A rate is not advice: check the source before you exchange.' : 'السعر مش نصيحة مالية: راجع المصدر قبل ما تصرّف.'}</p>
${guideNav(lang, 'usd')}`;
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/usd/`, ogImage: `${site}/og/site-${lang}.png`, jsonld: guideJsonLd(lang, title, desc, path, updated, [[en ? 'What is the dollar rate in Syria today?' : 'كم سعر الدولار اليوم في سوريا؟', answer]]), body });
}

function fuelPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/fuel/`;
  let p = null; try { p = publicPrices(); } catch { p = null; }
  const f = p && p.ok ? p.fuel : null;
  const items = (f && f.items) || {};
  const order = ['benzin', 'gasoline-95', 'diesel', 'gas', 'diesel-150', 'diesel-115'];
  const list = [...order.filter((k) => items[k]), ...Object.keys(items).filter((k) => !order.includes(k))].map((k) => ({ k, ...items[k] }));
  const since = f?.since || null;
  const sinceMs = since ? Date.parse(since) : 0;
  // fuel.checked is an epoch-ms number, so Date.parse() on it returned NaN and the page always fell back to
  // the decision date: "آخر تحديث" showed the pricing decision (15 Nov) instead of the last successful read.
  const checkedMs = Number.isFinite(f?.checked) ? Number(f.checked) : (f?.checked ? Date.parse(f.checked) : 0);
  const updated = checkedMs || sinceMs;
  const label = (it) => (en && it.name_en ? it.name_en : (!en && it.k === 'diesel' ? 'مازوت نوع أول' : (it.name || it.k)));
  const arUnit = (u) => (u === 'لتر' ? 'ليرة/لتر' : u === 'أسطوانة' ? 'ليرة/أسطوانة' : u);
  const val = (it) => (Number.isFinite(it.price) ? `${fmtNew(it.price)}${it.unit ? ` ${en ? (/لتر/.test(it.unit) ? 'SYP/L' : it.unit) : arUnit(it.unit)}` : ''}` : (en ? 'no verified price' : 'ما في سعر موثّق'));
  const answer = list.length
    ? `${list.slice(0, 4).map((it) => `${label(it)}: ${val(it)}`).join(' · ')}${since ? (en ? ` — official decision dated ${since}` : ` — التسعيرة الرسمية بتاريخ ${since}`) : ''}`
    : (en ? 'We have no verified fuel price right now; the sources below are the ones this page reads.' : 'ما عندنا تسعيرة محروقات موثّقة هلق؛ المصادر تحت هي اللي بتقرأ منها الصفحة.');
  const rows = list.map((it) => `<tr><th>${esc(label(it))}</th><td>${esc(val(it))}</td><td>${esc(it.since || since || '—')}</td></tr>`).join('');
  const title = en ? 'Fuel prices in Syria today: petrol 90/95, diesel and gas | Red Alert Syria' : 'أسعار المحروقات في سوريا اليوم: بنزين 90 و95 والمازوت والغاز | الإنذار الأحمر سوريا';
  const desc = `${answer} ${en ? 'New Syrian lira, from the official pricing decision.' : 'بالليرة الجديدة، من قرار التسعير الرسمي.'}`;
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Fuel prices' : 'أسعار المحروقات', path]])}
<h1>${en ? 'Fuel prices in Syria' : 'أسعار المحروقات في سوريا'}</h1>
<p class="lead"><b>${esc(answer)}</b></p>
${guideUpdated(updated, lang)}
${rows ? `<table class="facts"><tr><th>${en ? 'Fuel' : 'المادة'}</th><th>${en ? 'Price' : 'السعر'}</th><th>${en ? 'Decision date' : 'تاريخ التسعيرة'}</th></tr>${rows}</table>` : `<p>${en ? 'No verified prices on the page right now.' : 'ما في أسعار موثّقة على الصفحة هلق.'}</p>`}
<p>${en ? 'Prices are in new Syrian lira; the old lira is 100 times the new one. A fuel price stays in force until the next official decision, so the date above is the decision date, not the day it was read.' : 'الأسعار بالليرة السورية الجديدة؛ القديمة = الجديدة ×١٠٠. تسعيرة المحروقات بتضل سارية لحتى القرار الرسمي الجاي، فالتاريخ فوق هو تاريخ القرار مش تاريخ القراءة.'}</p>
<h2>${en ? 'Source' : 'المصدر'}</h2>
<p>${f ? `${srcLink(f.url, f.source || (en ? 'official pricing decision' : 'قرار التسعير الرسمي'))}${(f.srcs || []).length ? ` · ${esc(f.srcs.join(' · '))}` : ''}${f.tiersSrc ? ` · ${srcLink(f.tiersSrc, en ? 'diesel tiers' : 'شرائح المازوت')}` : ''}` : (en ? 'No official decision was read yet.' : 'ما قُرئ قرار رسمي بعد.')}</p>
${guideNav(lang, 'fuel')}`;
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/fuel/`, ogImage: `${site}/og/site-${lang}.png`, jsonld: guideJsonLd(lang, title, desc, path, updated, [[en ? 'What are fuel prices in Syria today?' : 'كم سعر المحروقات اليوم في سوريا؟', answer]]), body });
}

function electricityPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/electricity/`;
  let items = []; try { items = publicPower(30); } catch { items = []; }
  const updated = items[0] ? Date.parse(items[0].ts) : 0;
  const answer = items[0]
    ? (en ? `Latest official update: ${items[0].text}` : `آخر تحديث رسمي: ${items[0].text}`)
    : (en ? 'We have no official electricity or rationing update to publish right now, so this page carries no schedule.' : 'ما عندنا تحديث رسمي عن الكهرباء أو التقنين ننشره هلق، فالصفحة ما بتحمل جدول تقنين.');
  const list = items.slice(0, 30).map((it) => `<li class="ev" style="--c:#eab308"><div><div class="t">${esc(it.text)}</div>${it.gov_ar ? `<div class="p">📍 ${esc(en ? it.gov_en : it.gov_ar)}</div>` : ''}<div class="p">${srcLink(it.source_url, it.source_name)}</div></div><div class="w">${esc(fmtWhen(Date.parse(it.ts), lang))}</div></li>`).join('');
  const title = en ? 'Electricity and power rationing in Syria — official updates | Red Alert Syria' : 'الكهرباء وتقنين الأمبير في سوريا — التحديثات الرسمية | الإنذار الأحمر سوريا';
  const desc = `${answer.slice(0, 180)} ${en ? 'Official announcements only, each with its source and date.' : 'الإعلانات الرسمية فقط، كل واحد مع مصدره وتاريخه.'}`;
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Electricity' : 'الكهرباء', path]])}
<h1>${en ? 'Electricity and power rationing' : 'الكهرباء وتقنين الأمبير'}</h1>
<p class="lead"><b>${esc(answer)}</b></p>
${guideUpdated(updated, lang)}
${list ? `<h2>${en ? 'Official updates' : 'التحديثات الرسمية'}</h2><ul class="list">${list}</ul>` : `<p>${en ? 'Nothing official to show yet.' : 'ما في شي رسمي نعرضه بعد.'}</p>`}
<p>${en ? 'We publish a rationing schedule only when a government or SANA source publishes one, and we name the source on every line. We do not estimate hours or tariffs.' : 'ما مننشر جدول تقنين إلا إذا صدر عن مصدر حكومي أو سانا، ومنسمّي المصدر على كل سطر. ما منقدّر ساعات ولا شرائح من عندنا.'}</p>
${guideNav(lang, 'electricity')}`;
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/electricity/`, ogImage: `${site}/og/site-${lang}.png`, jsonld: guideJsonLd(lang, title, desc, path, updated, [[en ? 'What is the electricity rationing schedule in Syria?' : 'شو جدول تقنين الكهرباء في سوريا؟', answer]]), body });
}

function jobsPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/jobs/`;
  let jobs = [];
  try {
    const j = jobsState();
    jobs = Object.values(j.published || {}).filter((x) => x && x.id && !j.deleted[x.id])
      .sort((a, b) => (Date.parse(b.publishedAt || b.createdAt) || 0) - (Date.parse(a.publishedAt || a.createdAt) || 0)).slice(0, 40);
  } catch { jobs = []; }
  const updated = jobs[0] ? (Date.parse(jobs[0].publishedAt || jobs[0].createdAt) || 0) : 0;
  const place = (j) => (j.location ? (en ? (j.location.name_en || j.location.gov_en || '') : (j.location.name_ar || j.location.gov_ar || '')) : '');
  const open = jobs.filter((j) => !isApplicationDeadlineExpired(j.applicationDeadline));
  const answer = open.length
    ? (en ? `${open.length} job ads open right now, newest first.` : `${num(open.length, lang)} إعلان وظيفة معروض حالياً، الأحدث أولاً.`)
    : (en ? 'No job ads are open on the site right now.' : 'ما في إعلانات وظائف معروضة على الموقع حالياً.');
  const list = jobs.map((j) => {
    const link = j.sourceUrl || (Array.isArray(j.links) && j.links[0]) || '';
    const ttl = j.title || (en ? 'Job opportunity' : 'فرصة عمل');
    return `<li class="ev" style="--c:#229ed9"><div><div class="t">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(ttl)}</a>` : esc(ttl)}</div>${place(j) ? `<div class="p">📍 ${esc(place(j))}</div>` : ''}${j.applicationDeadline ? `<div class="p">${en ? 'Apply by' : 'آخر موعد'}: ${esc(j.applicationDeadline)}${isApplicationDeadlineExpired(j.applicationDeadline) ? ` · <b>${en ? 'Applications closed' : 'انتهى التقديم'}</b>` : ''}</div>` : ''}</div><div class="w">${esc(fmtWhen(Date.parse(j.publishedAt || j.createdAt), lang))}</div></li>`;
  }).join('');
  const title = en ? 'Jobs in Syria — latest openings | Red Alert Syria' : 'وظائف في سوريا — أحدث الإعلانات | الإنذار الأحمر سوريا';
  const desc = `${answer} ${en ? 'Jobs published on the Red Alert Syria channel, newest first, with place and deadline.' : 'وظائف منشورة على قناة الإنذار الأحمر سوريا، الأحدث أولاً، مع المكان وآخر موعد.'}`;
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Jobs' : 'الوظائف', path]])}
<h1>${en ? 'Jobs in Syria' : 'وظائف في سوريا'}</h1>
<p class="lead"><b>${esc(answer)}</b></p>
${guideUpdated(updated, lang)}
${list ? `<ul class="list">${list}</ul>` : ''}
<p>${en ? 'Ads come from the project channel and from employers who send them in; each one links to its source. We do not verify the employer and we never ask for money.' : 'الإعلانات بتيجي من قناة المشروع ومن أصحاب العمل يلي بيبعتوها؛ كل إعلان مربوط بمصدره. ما منتحقق من صاحب العمل وما منطلب فلوس أبداً.'}</p>
<div class="cta"><a class="btn tg" href="${CHANNEL_URL}" target="_blank" rel="noopener">${en ? 'Jobs on the channel' : 'الوظائف على القناة'}</a><a class="btn" href="${REPORT_URL}" target="_blank" rel="noopener">${en ? 'Send a job ad' : 'أرسل إعلان وظيفة'}</a></div>
${guideNav(lang, 'jobs')}`;
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/jobs/`, ogImage: `${site}/og/site-${lang}.png`, jsonld: guideJsonLd(lang, title, desc, path, updated, [[en ? 'Are there jobs in Syria right now?' : 'في وظائف بسوريا هلق؟', answer]]), body });
}

function crossingsPage(lang) {
  const en = lang === 'en';
  const site = SITE();
  const path = `/${lang}/crossings/`;
  let borders = []; let roads = [];
  try { borders = publicBorders(); } catch { borders = []; }
  try { roads = publicRoads(); } catch { roads = []; }
  const known = borders.filter((b) => b.status && b.status !== 'unknown');
  const updated = Math.max(0, ...borders.map((b) => Number(b.ts) || 0), ...roads.map((r) => Date.parse(r.ts) || 0));
  const statusLabel = (st) => { const s = BORDER_STATUS[st] || BORDER_STATUS.unknown; return `${s.emoji} ${en ? s.en : s.ar}`; };
  const answer = known.length
    ? (en ? `${known.length} of ${borders.length} crossings have a recorded status; the rest are unknown and we do not guess.` : `${num(known.length, lang)} من ${num(borders.length, lang)} معبر عندها حالة مسجّلة؛ الباقي غير معروف وما منخمّن.`)
    : (en ? 'No crossing has a fresh recorded status right now; the rest of the page is what we can verify.' : 'ما في معبر عندو حالة حديثة مسجّلة هلق؛ باقي الصفحة هو اللي منقدر نتحقق منو.');
  // No crossing has a recorded status right now, so the note column carries the dated published guidance instead of
  // an empty dash (owner order 2026-01-02). It is labelled as dated guidance and never reads as a live open/closed
  // claim; the status column keeps saying that nothing is confirmed.
  const noteOf = (b) => {
    if (b.status !== 'unknown') return b.note || '—';
    const g = b.guidance;
    if (!g) return en ? 'no live status' : 'ما في حالة لحظية';
    return `${en ? 'Dated guidance' : 'دليل مؤرّخ'} — ${g.sourceName} ${g.checkedDate}: ${en ? g.en : g.ar}`;
  };
  const brows = borders.map((b) => `<tr><th>${esc(en ? b.name_en : `${b.name_ar} — ${b.other_ar}`)}</th><td>${esc(statusLabel(b.status))}</td><td>${esc(noteOf(b))}</td><td>${b.ts ? esc(fmtWhen(Number(b.ts), lang)) : (en ? 'not updated' : 'غير محدّث')}</td></tr>`).join('');
  const rrows = roads.slice(0, 20).map((r) => { const s = ROAD_STATUS[r.status] || {}; return `<li class="ev" style="--c:${s.color || '#64748b'}"><div><div class="t">${esc(en ? (s.en || r.status) : (s.ar || r.status))}</div><div class="p">🛣️ ${esc(roadWhere(r, lang))}${r.note ? ` — ${esc(r.note)}` : ''}</div></div><div class="w">${esc(fmtWhen(Date.parse(r.ts), lang))}</div></li>`; }).join('');
  const title = en ? 'Syria border crossings and roads — current status | Red Alert Syria' : 'المعابر والطرق في سوريا — الحالة الحالية | الإنذار الأحمر سوريا';
  const desc = `${answer} ${en ? 'Each status carries its date; unknown stays unknown.' : 'كل حالة مع تاريخها؛ وغير المعروف بيضل غير معروف.'}`;
  const body = `${crumbsHtml(lang, [[en ? 'Live map' : 'الخريطة المباشرة', `/${lang}/`], [en ? 'Crossings & roads' : 'المعابر والطرق', path]])}
<h1>${en ? 'Border crossings and roads' : 'المعابر والطرق'}</h1>
<p class="lead"><b>${esc(answer)}</b></p>
${guideUpdated(updated, lang)}
<h2>${en ? 'Crossings' : 'المعابر'}</h2>
<table class="facts"><tr><th>${en ? 'Crossing' : 'المعبر'}</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Note' : 'ملاحظة'}</th><th>${en ? 'Updated' : 'آخر تحديث'}</th></tr>${brows}</table>
<p>${en ? 'A status is shown only while it is fresh (under 3 days); older ones are shown as not updated. The dated guidance in the note column is published research about how the crossing normally works, not a live status: read it as a dated guide, never as today\'s open or closed. The crossing can change within hours — confirm with the authority on the ground before you travel.' : 'الحالة بتنعرض بس لما تكون حديثة (أقل من ٣ أيام)؛ الأقدم بتنعرض «غير محدّث». الدليل المؤرّخ بعمود الملاحظة هو بحث منشور عن طريقة عمل المعبر عادةً، مش حالة لحظية: اقرأه كدليل مؤرّخ، وما تفهمو أبداً كـ«مفتوح» أو «مسكّر» اليوم. المعبر ممكن يتغير خلال ساعات — تأكد من الجهة على الأرض قبل ما تسافر.'}</p>
<h2>${en ? 'Roads' : 'الطرق'}</h2>
${rrows ? `<ul class="list">${rrows}</ul>` : `<p>${en ? 'No road status is open right now.' : 'ما في حالة طرق مفتوحة هلق.'}</p>`}
${guideNav(lang, 'crossings')}`;
  return shell({ lang, title, desc, path, alt: `/${en ? 'ar' : 'en'}/crossings/`, ogImage: `${site}/og/site-${lang}.png`, jsonld: guideJsonLd(lang, title, desc, path, updated, [[en ? 'Which Syrian crossings are open?' : 'أي معابر سوريا مفتوحة؟', answer]]), body });
}
const GUIDE_RENDER = { usd: usdPage, fuel: fuelPage, electricity: electricityPage, jobs: jobsPage, crossings: crossingsPage };

// ------------------------------------------------------------------ sitemap / robots
function sitemapXml() {

  const site = SITE();
  const now = new Date().toISOString();
  const url = (p, alt, lastmod, freq, pri) => `<url><loc>${site}${p}</loc>${alt ? `<xhtml:link rel="alternate" hreflang="${p.startsWith('/ar') ? 'ar' : 'en'}" href="${site}${p}"/><xhtml:link rel="alternate" hreflang="${alt.startsWith('/ar') ? 'ar' : 'en'}" href="${site}${alt}"/>` : ''}<lastmod>${lastmod}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority></url>`;
  const out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
  for (const l of ['ar', 'en']) out.push(url(`/${l}/`, `/${l === 'ar' ? 'en' : 'ar'}/`, now, 'always', '1.0'));
  for (const l of ['ar', 'en']) out.push(url(`/${l}/areas/`, `/${l === 'ar' ? 'en' : 'ar'}/areas/`, now, 'daily', '0.8'));
  for (const pg of ['about', 'glossary', 'press']) for (const l of ['ar', 'en']) out.push(url(`/${l}/${pg}/`, `/${l === 'ar' ? 'en' : 'ar'}/${pg}/`, now, 'monthly', '0.6'));
  for (const l of ['ar', 'en']) out.push(url(`/${l}/archive/`, `/${l === 'ar' ? 'en' : 'ar'}/archive/`, now, 'daily', '0.7'));
  // Live-data pages: they change with the day's rates, prices and statuses.
  for (const pg of ['usd', 'fuel', 'electricity', 'jobs', 'crossings']) for (const l of ['ar', 'en']) out.push(url(`/${l}/${pg}/`, `/${l === 'ar' ? 'en' : 'ar'}/${pg}/`, now, 'hourly', '0.8'));
  // Per-alert pages: the last two days only (owner decision, 28 Dec 2026). The sitemap used to list every alert
  // that still had a page (up to 5000), so hundreds of per-alert URLs churned in and out of it every day and
  // Google's crawl queue filled with pages that were already gone. Older alerts keep their pages, their archive
  // and their feed entries — they are just no longer advertised to crawlers in the sitemap.
  const alertSince = Date.now() - 2 * 86400_000;
  for (const e of recentEntries(5000).filter((x) => (Date.parse(x.ts) || 0) >= alertSince)) {
    const a = store.getAlert(e.id);
    const lm = new Date((a ? (alertLastUpdate(a) || Date.parse(a.timestamp)) : Date.parse(e.ts)) || Date.now()).toISOString();
    for (const l of ['ar', 'en']) out.push(url(`/${l}/alert/${encodeURIComponent(e.id)}/`, `/${l === 'ar' ? 'en' : 'ar'}/alert/${encodeURIComponent(e.id)}/`, lm, 'daily', '0.8'));
  }
  for (const a of AREAS) {
    const ev = areaEvents(a, 30);
    const lm = ev[0] ? new Date(ev[0].ts).toISOString() : new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    for (const l of ['ar', 'en']) out.push(url(`/${l}/area/${a.slug}/`, `/${l === 'ar' ? 'en' : 'ar'}/area/${a.slug}/`, lm, 'hourly', a.kind === 'gov' ? '0.9' : '0.7'));
  }
  out.push('</urlset>');
  return out.join('\n');
}

// ------------------------------------------------------------------ routes
export function mountSeo(app, { limiter } = {}) {
  const lim = limiter ? [limiter] : [];
  const html = (res, body, maxAge = 120) => { res.setHeader('Cache-Control', `public, max-age=${maxAge}`); res.type('html').send(body); };
  const png = (res, buf, maxAge = 600) => { res.setHeader('Cache-Control', `public, max-age=${maxAge}`); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); const jpeg = Buffer.isBuffer(buf) && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff; res.type(jpeg ? 'jpeg' : 'png').send(buf); };

  app.get('/robots.txt', (req, res) => res.type('text/plain').send(robotsTxt()));
  app.get(`/${INDEXNOW_KEY_FILE}`, (req, res) => { res.setHeader('Cache-Control', 'public, max-age=86400'); res.type('text/plain').send(INDEXNOW_KEY); });
  app.get('/sitemap.xml', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=600'); res.type('application/xml').send(sitemapXml()); });
  // llms.txt: the short, factual map of the project for AI assistants (llmstxt.org convention).
  app.get('/llms.txt', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=600'); res.type('text/plain; charset=utf-8').send(llmsTxt()); });
  // Feeds: RSS 2.0 and JSON Feed 1.1, Arabic at the root and English under /en/.
  app.get('/feed.xml', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=300'); res.type('application/rss+xml; charset=utf-8').send(rssXml('ar')); });
  app.get('/en/feed.xml', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=300'); res.type('application/rss+xml; charset=utf-8').send(rssXml('en')); });
  app.get('/feed.json', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=300'); res.type('application/feed+json; charset=utf-8').send(jsonFeed('ar')); });
  app.get('/en/feed.json', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=300'); res.type('application/feed+json; charset=utf-8').send(jsonFeed('en')); });
  // Google Search Console "HTML file" verification (env GOOGLE_VERIFY_FILE=google1234abcd.html)
  app.get('/:f', (req, res, next) => {
    const f = process.env.GOOGLE_VERIFY_FILE;
    if (f && req.params.f === f) return res.type('text/html').send(`google-site-verification: ${f}`);
    next();
  });
  const slash = (req, res, next) => (req.path.endsWith('/') ? next() : res.redirect(301, req.path + '/'));
  // The live-data pages, and /governorate/<slug> as a permanent alias of the area page the site already has.
  for (const pg of GUIDE_PAGES) {
    app.get([`/ar/${pg}`, `/en/${pg}`], slash);
    app.get([`/ar/${pg}/`, `/en/${pg}/`], ...lim, (req, res) => {
      const lang = req.path.startsWith('/en') ? 'en' : 'ar';
      try { html(res, GUIDE_RENDER[pg](lang), 120); } catch (e) { console.error('[seo] guide page', pg, e.message); res.status(500).type('text').send('Error'); }
    });
  }
  app.get(['/ar/governorate/:slug', '/en/governorate/:slug'], (req, res) => {
    const lang = req.path.startsWith('/en') ? 'en' : 'ar';
    const slug = String(req.params.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!BY_SLUG.get(slug)) return res.status(404).type('text').send('Not found');
    res.redirect(301, `/${lang}/area/${slug}/`);
  });
  for (const pg of ['about', 'glossary', 'press']) {
    app.get([`/ar/${pg}`, `/en/${pg}`], slash);
    app.get([`/ar/${pg}/`, `/en/${pg}/`], ...lim, (req, res) => {
      const lang = req.path.startsWith('/en') ? 'en' : 'ar';
      html(res, pg === 'about' ? aboutPage(lang) : pg === 'glossary' ? glossaryPage(lang) : pressPage(lang), 600);
    });
  }
  for (const pg of ['terms', 'privacy', 'contact']) {
    app.get(`/ar/${pg}`, slash);
    app.get(`/ar/${pg}/`, ...lim, (req, res) => html(res, legalPage('ar', pg), 600));
  }
  app.get(['/ar/archive', '/en/archive'], slash);
  app.get(['/ar/archive/', '/en/archive/'], ...lim, (req, res) => {
    const lang = req.path.startsWith('/en') ? 'en' : 'ar';
    html(res, archivePage(lang, { type: String(req.query.type || ''), gov: String(req.query.gov || ''), day: String(req.query.day || ''), page: String(req.query.page || '') }), 120);
  });
  app.get(['/ar/areas', '/en/areas'], slash);
  app.get(['/ar/areas/', '/en/areas/'], ...lim, (req, res) => html(res, hubPage(req.path.startsWith('/en') ? 'en' : 'ar'), 600));
  app.get(['/ar/area/:slug', '/en/area/:slug'], slash);
  app.get(['/ar/area/:slug/', '/en/area/:slug/'], ...lim, (req, res) => {
    const area = BY_SLUG.get(String(req.params.slug).toLowerCase());
    if (!area) return res.status(404).type('text').send('Not found');
    html(res, areaPage(area, req.path.startsWith('/en') ? 'en' : 'ar'));
  });
  // Plain per-alert pages: /alert/<id> (Arabic), /ar/alert/<id> and /en/alert/<id>. No redirect, no fragment, no
  // JavaScript needed. Added 2026-12-14 because an outside poster's message checker refuses fragment links.
  app.get(['/alert/:id', '/alert/:id/', '/ar/alert/:id', '/ar/alert/:id/', '/en/alert/:id', '/en/alert/:id/'], ...lim, (req, res) => {
    const lang = req.path.startsWith('/en') ? 'en' : 'ar';
    const id = String(req.params.id).slice(0, 80);
    if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return res.status(404).type('text').send('Not found');
    const page = alertPageHtml(id, lang, { path: req.path });
    res.status(page.status).type('html').send(page.html);
  });
  // Share links: a person lands on the map with the item open (the owner's rule), a link-preview bot reads the
  // share card. The indexable article for every alert is /<lang>/alert/<id>/, served to everyone the same way and
  // linked from the map card ("read the full alert") — no crawler gets content a person cannot open.
  app.get(['/ar/a/:id', '/en/a/:id'], ...lim, (req, res) => {
    const lang = req.path.startsWith('/en') ? 'en' : 'ar';
    const id = String(req.params.id).slice(0, 80);
    const target = `/${lang}/#${encodeURIComponent(id)}`;
    if (!BOT_UA.test(String(req.headers['user-agent'] || ''))) return res.redirect(302, target);
    const page = alertSharePage(id, lang);
    if (!page) return res.redirect(302, `/${lang}/`);
    html(res, page, 300);
  });
  app.get('/og/site-:lang.png', ...lim, async (req, res) => png(res, await siteOgPng(req.params.lang === 'en' ? 'en' : 'ar'), 86400));
  app.get('/og/area/:file', ...lim, async (req, res) => {
    const m = String(req.params.file).match(/^([a-z0-9-]+)-(ar|en)\.png$/);
    const area = m && BY_SLUG.get(m[1]);
    if (!area) return res.status(404).end();
    try { png(res, await areaOgPng(area, m[2])); } catch (e) { console.error('[seo] og area', e.message); res.redirect(302, '/img/og.png'); }
  });
  app.get('/og/a/:file', ...lim, async (req, res) => {
    const m = String(req.params.file).match(/^(.+)-(ar|en)\.png$/);
    const a = m && store.getAlert(m[1]);
    if (!a) return res.redirect(302, `/og/site-${m?.[2] || 'ar'}.png`);
    try { png(res, await cached(`alert:${a.id}:${m[2]}:${alertLastUpdate(a)}`, 24 * 3600_000, async () => ogJpeg(await renderAlertPng(a, { lang: m[2], timeoutMs: 5000 }))), 3600); } catch (e) { console.error('[seo] og alert', e.message); res.redirect(302, `/og/site-${m[2]}.png`); }
  });
}
export function notFoundPage(lang) {
  const en = lang === 'en';
  const body = `<section class="card"><h1>${en ? 'Page not found' : 'الصفحة غير موجودة'}</h1>`
    + `<p>${en ? 'The page you are looking for does not exist or has moved.' : 'الصفحة التي تبحث عنها غير موجودة أو نُقلت.'}</p>`
    + `<p><a href="${en ? '/en/' : '/ar/'}">${en ? 'Live map' : 'الخريطة الحية'}</a> · <a href="${en ? '/en/archive/' : '/ar/archive/'}">${en ? 'Alert archive' : 'أرشيف التنبيهات'}</a> · <a href="https://t.me/Red_Alert_Syria">Telegram</a></p></section>`;
  return shell({
    lang: en ? 'en' : 'ar',
    title: en ? 'Page not found | Red Alert Syria' : 'الصفحة غير موجودة | ريد ألرت سوريا',
    desc: en ? 'The requested page does not exist.' : 'الصفحة المطلوبة غير موجودة.',
    path: en ? '/en/404' : '/ar/404', alt: '', body, robots: 'noindex,follow',
  });
}

export const _test = { legalPage, AREAS, BY_SLUG, areaPage, hubPage, aboutPage, glossaryPage, pressPage, archivePage, notFoundPage, umamiScriptTag, alertInfo, alertLastUpdate, alertSharePage, alertPageHtml, sitemapXml, robotsTxt, llmsTxt, rssXml, jsonFeed, recentEntries, homeJsonLd, usdPage, fuelPage, electricityPage, jobsPage, crossingsPage, GUIDE_PAGES, areaOgPng, siteOgPng, summary };
