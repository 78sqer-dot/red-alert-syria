// IndexNow (Bing, Yandex and the other engines that share the endpoint): the site tells them which pages changed,
// without a Search Console account. The key is public by design — it is only proof that we control the host.
//   GET /<key>.txt  → the key itself (served by mountSeo)
//   POST https://api.indexnow.org/indexnow { host, key, keyLocation, urlList }
// Pings are best effort: a failure is logged and never blocks publishing or boot.
import { config, DEFAULT_PUBLIC_URL } from './config.js';

export const INDEXNOW_KEY = 'a7c41f9e2b6d48c3ras3lls2026';
export const INDEXNOW_KEY_FILE = `${INDEXNOW_KEY}.txt`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';

export const siteUrl = () => (config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, '');

export async function pingIndexNow(paths) {
  try {
    const site = siteUrl();
    const urls = [...new Set((paths || []).map((p) => `${site}${p.startsWith('/') ? p : `/${p}`}`))].slice(0, 500);
    if (!urls.length) return 0;
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: site.replace(/^https?:\/\//, ''), key: INDEXNOW_KEY, keyLocation: `${site}/${INDEXNOW_KEY_FILE}`, urlList: urls }),
      signal: AbortSignal.timeout(8000),
    });
    console.log(`[indexnow] ${res.status} · ${urls.length} url(s)`);
    return res.status;
  } catch (e) {
    console.warn('[indexnow] ping failed:', e.message);
    return 0;
  }
}

/** the pages of one alert, in both languages */
export const alertPaths = (id) => [`/ar/alert/${encodeURIComponent(id)}/`, `/en/alert/${encodeURIComponent(id)}/`];
