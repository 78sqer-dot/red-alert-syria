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
  return {
    state: 'ok',
    alerts: alerts.length,
    found: wanted.length,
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
