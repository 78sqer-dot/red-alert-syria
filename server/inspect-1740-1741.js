import { store } from './store.js';

// One-off read-only inspection (owner request 2026-12-13): print the stored record for two court
// items so the location and the source text can be compared without opening a shell. It only reads
// the pinned snapshot through the existing backup adapter and logs a compact line; it changes nothing,
// uploads nothing and touches no item.
export async function logItems1740And1741() {
  if (!store.backup?.load) return { state: 'no-backup-adapter' };
  const json = await store.backup.load();
  if (!json) return { state: 'no-snapshot' };
  const state = JSON.parse(json);
  const alerts = Array.isArray(state.alerts) ? state.alerts : [];
  const wanted = alerts.filter((a) => a.channel_message_id === 1740 || a.channel_message_id === 1741);
  const drafts = Object.values(state.news?.drafts || {}).filter((d) => d && (d.postId === 1740 || d.postId === 1741));
  const army = Object.values(state.army?.published || {}).filter((x) => x?.channelPost?.messageId === 1740 || x?.channelPost?.messageId === 1741);
  const logHits = (Array.isArray(state.log) ? state.log : []).filter((e) => e && (e.post === 1740 || e.post === 1741 || e.m === 1740 || e.m === 1741));
  const textHits = [];
  const walk = (value, path) => {
    if (textHits.length > 12) return;
    if (typeof value === 'string') { if (/\b174[01]\b/.test(value)) textHits.push(path); return; }
    if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}[${i}]`));
    if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
  };
  walk(state, 'state');
  return {
    state: 'ok',
    alerts: alerts.length,
    found: wanted.length,
    draftHits: drafts.map((d) => ({ id: d.id, postId: d.postId, status: d.status, title: d.title || d.headline || null, alertId: d.alertId || null })),
    armyHits: army.map((x) => ({ id: x.id, post: x.channelPost?.messageId, title: x.title || null })),
    logHits: logHits.length,
    textHits,
    keys: Object.keys(state),
    items: wanted.map((a) => ({
      id: a.id,
      post: a.channel_message_id,
      type: a.type,
      title: a.title,
      scope: a.scope || null,
      place: a.place || null,
      location: a.location || null,
      areas: a.areas || null,
      description: a.description || null,
      source_info: a.source_info || null,
      verification: a.verification || null,
      timestamp: a.timestamp || null,
    })),
  };
}
