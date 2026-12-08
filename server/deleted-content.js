// Owner order 2026-12-08: an item deleted from the channel must not come back under a new post id, even reformatted
// (bullets, line breaks, a different intro). Deleted texts are kept as word sets and compared by overlap.
const KEY = 'deleted-content';
const MAX = 400;
export function contentTokens(text) {
  const t = String(text || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .toLowerCase();
  return [...new Set(t.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3))];
}
export function similarContent(a, b) {
  if (a.length < 6 || b.length < 6) return false;
  const sb = new Set(b); let inter = 0;
  for (const w of a) if (sb.has(w)) inter++;
  const small = Math.min(a.length, b.length), union = a.length + b.length - inter;
  return inter / union >= 0.6 || inter / small >= 0.8;
}
export function rememberDeletedContent(store, text, post = null) {
  const tokens = contentTokens(text);
  if (tokens.length < 6) return false;
  const m = ((store.state.maint ||= {})[KEY] ||= { list: [] });
  m.list.push({ tokens, post, at: Date.now() });
  if (m.list.length > MAX) m.list.splice(0, m.list.length - MAX);
  return true;
}
export function isDeletedCopy(store, text) {
  const list = store?.state?.maint?.[KEY]?.list;
  if (!list?.length) return false;
  const tokens = contentTokens(text);
  return list.some((e) => similarContent(tokens, e.tokens));
}
