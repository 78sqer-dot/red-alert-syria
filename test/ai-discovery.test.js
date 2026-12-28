import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// AI discovery (owner order 2026-12-21): the site must be readable and citable by search engines and AI
// assistants — explicit robots permissions, llms.txt, RSS/JSON feeds, sitemap coverage, NewsArticle JSON-LD
// on every alert, ItemList + SearchAction on the map, and the daily-answer pages.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-ai-'));
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'synthetic-not-a-token';
process.env.OWNER_IDS = '8270709633';

const { _test } = await import('../server/seo.js');
const { store } = await import('../server/store.js');
await store.init(null);

const now = Date.now();
store.state.log = [
  { id: 'ai-1', ty: 'explosion', ts: new Date(now - 3600_000).toISOString(), g: '06', ga: 'درعا', ge: 'Daraa', pa: 'كوكب', pe: 'Kawkab' },
  { id: 'ai-2', ty: 'drone', ts: new Date(now - 7200_000).toISOString(), g: '12', ga: 'إدلب', ge: 'Idlib', pa: 'معرة النعمان', pe: 'Maarat al-Numan' },
];
const alert = store.addAlert({
  type: 'explosion', scope: 'place', title: 'انفجار — كوكب', title_en: 'Explosion — Kawkab',
  description: 'انفجار في بلدة كوكب بريف درعا.', description_en: 'An explosion in the town of Kawkab in the Daraa countryside.',
  timestamp: new Date(now - 3600_000).toISOString(),
  location: { latitude: 33.0, longitude: 36.0 },
  place: { name_ar: 'كوكب', name_en: 'Kawkab', district_ar: 'درعا', district_en: 'Daraa', governorate_ar: 'درعا', governorate_en: 'Daraa' },
  is_active: true,
});

test('robots.txt allows every search engine and AI crawler the owner listed, and points at the sitemap', () => {
  const txt = _test.robotsTxt();
  for (const ua of ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-Web', 'PerplexityBot', 'Google-Extended', 'Bingbot', 'CCBot', 'Googlebot', 'Applebot-Extended', 'meta-externalagent', 'cohere-ai', 'YouBot', 'DuckDuckBot']) {
    assert.ok(new RegExp(`User-agent: ${ua}\\nAllow: /`).test(txt), `${ua} is allowed explicitly`);
  }
  assert.ok(txt.includes('Sitemap: https://'), 'the sitemap is declared');
  assert.ok(txt.includes('/llms.txt'), 'llms.txt is advertised');
  assert.ok(!/Disallow: \/api\//.test(txt), 'owner order 2026-12-21: crawlers may read the whole public site, API included');
  assert.ok(/Disallow: \/app/.test(txt), 'only the private control app stays out');
});

test('llms.txt is a valid short map of the project: title, summary, key pages, feeds, citation', () => {
  const txt = _test.llmsTxt();
  assert.ok(txt.startsWith('# Red Alert Syria'), 'starts with the H1 title');
  assert.ok(txt.includes('\n> '), 'has the blockquote summary');
  assert.ok(txt.includes('/ar/'), 'links the Arabic map');
  assert.ok(txt.includes('/en/'), 'links the English map');
  assert.ok(txt.includes('/ar/archive/'), 'links the archive');
  assert.ok(txt.includes('/ar/about/'), 'links the about page');
  assert.ok(txt.includes('/feed.xml') && txt.includes('/feed.json'), 'links the feeds');
  assert.ok(txt.includes('/sitemap.xml'), 'links the sitemap');
  assert.ok(txt.includes('/ar/alert/'), 'shows per-alert page URLs');
  assert.ok(txt.includes('/ar/usd/') && txt.includes('/ar/fuel/'), 'points at the daily-answer pages');
  assert.ok(/cite|استشهد/i.test(txt), 'carries the citation policy');
  assert.ok(txt.includes('ai-1'), 'lists the newest alerts');
});

test('RSS and JSON feeds carry the newest alerts, newest first, with a working link each', () => {
  const xml = _test.rssXml('ar');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<rss version="2.0"'));
  assert.ok(xml.includes('/ar/alert/ai-1/'), 'the newest alert is in the feed');
  assert.ok(xml.includes('<pubDate>'), 'items are dated');
  assert.ok(xml.indexOf('/ar/alert/ai-1/') < xml.indexOf('/ar/alert/ai-2/'), 'newest first');
  const feed = JSON.parse(_test.jsonFeed('ar'));
  assert.equal(feed.version, 'https://jsonfeed.org/version/1.1');
  assert.ok(feed.items.length >= 2);
  assert.ok(feed.items[0].url.includes('/ar/alert/'), 'the newest item links its alert page');
  assert.ok(feed.items[0].date_published, 'items carry a published date');
  assert.ok(feed.items.some((i) => i.url.includes('/ar/alert/ai-1/')), 'log entries are in the feed too');
  const en = JSON.parse(_test.jsonFeed('en'));
  assert.ok(en.items[0].url.includes('/en/alert/'), 'the English feed links English pages');
});

test('the sitemap carries the alert pages and every daily-answer page', () => {
  const xml = _test.sitemapXml();
  assert.ok(xml.includes('/ar/alert/ai-1/'), 'alert page in the sitemap');
  assert.ok(xml.includes('/en/alert/ai-1/'), 'English alert page in the sitemap');
  for (const pg of ['usd', 'fuel', 'electricity', 'jobs', 'crossings']) {
    assert.ok(xml.includes(`/ar/${pg}/`), `/ar/${pg}/ in the sitemap`);
    assert.ok(xml.includes(`/en/${pg}/`), `/en/${pg}/ in the sitemap`);
  }
  assert.ok(xml.trim().endsWith('</urlset>'), 'well-formed urlset');
});

test('an alert page is a real article: H1, visible date, full text, canonical, hreflang and NewsArticle JSON-LD', () => {
  const { status, html } = _test.alertPageHtml(alert.id, 'ar', { path: `/ar/alert/${alert.id}/` });
  assert.equal(status, 200);
  assert.ok(/<h1>[^<]+<\/h1>/.test(html), 'has an H1');
  assert.ok(html.includes('<time datetime='), 'the date is visible and machine-readable');
  assert.ok(html.includes('انفجار في بلدة كوكب'), 'the full text is on the page');
  assert.ok(html.includes(`<link rel="canonical" href="https://`), 'canonical');
  assert.ok(html.includes('hreflang="en"'), 'hreflang to English');
  assert.ok(html.includes('/ar/#'), 'internal link to the map item');
  assert.ok(html.includes('/ar/about/'), 'internal link to the about page');
  assert.ok(html.includes('/ar/archive/'), 'internal link to the archive');
  assert.ok(html.includes('application/rss+xml'), 'feed autodiscovery link');
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const graph = ld.flatMap((x) => x['@graph'] || [x]);
  const news = graph.find((x) => x['@type'] === 'NewsArticle');
  assert.ok(news, 'NewsArticle JSON-LD');
  assert.equal(news.headline, 'انفجار — كوكب');
  assert.ok(news.datePublished && news.dateModified, 'both dates');
  assert.ok(news.articleBody.includes('كوكب'), 'articleBody carries the text');
  assert.equal(news.publisher.name, 'Red Alert Syria');
  assert.ok(news.publisher.logo.url.endsWith('/img/icon-512.png'), 'publisher logo');
  assert.ok(news.mainEntityOfPage['@id'].endsWith(`/ar/alert/${alert.id}/`));
  assert.ok(news.image[0].endsWith(`-ar.png`), 'image');
  assert.equal(news.inLanguage, 'ar');
});

test('the map home carries Organization, WebSite with SearchAction and an ItemList of the newest alerts', () => {
  const graph = _test.homeJsonLd('ar')[0]['@graph'];
  const org = graph.find((x) => x['@type'] === 'Organization');
  assert.ok(org && org.logo && org.sameAs.length >= 2, 'identity with logo and channels');
  const site = graph.find((x) => x['@type'] === 'WebSite');
  assert.ok(site.potentialAction.target.urlTemplate.includes('/ar/archive/?q={search_term_string}'), 'SearchAction points at the real archive search');
  const list = graph.find((x) => x['@type'] === 'ItemList');
  assert.ok(list && list.itemListElement.length >= 1, 'ItemList of the latest alerts');
  assert.ok(list.itemListElement[0].url.includes('/ar/alert/'), 'ItemList entries link the alert pages');
});

test('every daily-answer page has an H1, a direct answer first, an update line and FAQ JSON-LD', () => {
  for (const [name, render] of [['usd', _test.usdPage], ['fuel', _test.fuelPage], ['electricity', _test.electricityPage], ['jobs', _test.jobsPage], ['crossings', _test.crossingsPage]]) {
    for (const lang of ['ar', 'en']) {
      const html = render(lang);
      assert.ok(/<h1>[^<]+<\/h1>/.test(html), `${name}/${lang}: H1`);
      assert.ok(html.indexOf('class="lead"><b>') > -1, `${name}/${lang}: direct answer in the first line`);
      assert.ok(/آخر تحديث|Last updated|No verified update time|ما في وقت تحديث/.test(html), `${name}/${lang}: update line`);
      assert.ok(html.includes('application/ld+json'), `${name}/${lang}: JSON-LD`);
      assert.ok(html.includes(`/${lang}/`), `${name}/${lang}: internal links`);
      assert.ok(html.includes('FAQPage'), `${name}/${lang}: FAQ JSON-LD`);
    }
  }
});

test('the map pages carry one page-level h1 (Bing flagged it missing, 28 Dec 2026)', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const h1s = html.match(/<h1\b/g) || [];
  assert.equal(h1s.length, 1, 'exactly one h1 in the map shell');
  assert.ok(/<h1[^>]*>\{\{TITLE\}\}<\/h1>/.test(html), 'the h1 is filled per language at render time (renderIndex replaces {{TITLE}})');
});

test('the sitemap lists only the last two days of alerts (owner decision, 28 Dec 2026)', () => {
  const old = { id: 'ai-old', ty: 'drone', ts: new Date(now - 5 * 86400_000).toISOString(), g: '06', ga: 'درعا', ge: 'Daraa', pa: 'كوكب', pe: 'Kawkab' };
  store.state.log.push(old);
  try {
    const xml = _test.sitemapXml();
    assert.ok(!xml.includes('/ar/alert/ai-old/'), 'an alert older than two days stays out of the sitemap');
    assert.ok(!xml.includes('/en/alert/ai-old/'), 'and out of the English half too');
    assert.ok(xml.includes('/ar/alert/ai-1/'), 'the newest alerts are still listed');
  } finally {
    store.state.log = store.state.log.filter((e) => e.id !== 'ai-old');
  }
});
