// IndexNow: the site tells the search engines which pages changed, without a Search Console account. The key is
// public by design — it only proves we control the host.
//   GET /<key>.txt  → the key itself (served by mountSeo)
//   POST { host, key, keyLocation, urlList } to the shared endpoint and to Yandex's
// Two endpoints because they fail independently: on 2026-12-15 api.indexnow.org answered 403 for this host (it
// verifies the key by fetching it, and a ping sent while the service was restarting marked the host unverified)
// while yandex.com/indexnow accepted the same key and answered 202. Pings are best effort and never block anything.
import { config, DEFAULT_PUBLIC_URL } from './config.js';

export const INDEXNOW_KEY = 'a7c41f9e2b6d48c3ras3lls2026';
export const INDEXNOW_KEY_FILE = `${INDEXNOW_KEY}.txt`;
const ENDPOINTS = ['https://api.indexnow.org/indexnow', 'https://yandex.com/indexnow'];

export const siteUrl = () => (config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, '');

export async function pingIndexNow(paths) {
  const site = siteUrl();
  const urls = [...new Set((paths || []).map((p) => `${site}${p.startsWith('/') ? p : `/${p}`}`))].slice(0, 500);
  if (!urls.length) return [];
  const body = JSON.stringify({ host: site.replace(/^https?:\/\//, ''), key: INDEXNOW_KEY, keyLocation: `${site}/${INDEXNOW_KEY_FILE}`, urlList: urls });
  const results = [];
  for (const endpoint of ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body,
        signal: AbortSignal.timeout(8000),
      });
      results.push(`${new URL(endpoint).host}=${res.status}`);
    } catch (e) {
      results.push(`${new URL(endpoint).host}=err(${e.name})`);
    }
  }
  console.log(`[indexnow] ${urls.length} url(s): ${results.join(' ')}`);
  return results;
}

/** the pages of one alert, in both languages */
export const alertPaths = (id) => [`/ar/alert/${encodeURIComponent(id)}/`, `/en/alert/${encodeURIComponent(id)}/`];
