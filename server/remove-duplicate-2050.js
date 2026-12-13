import { config } from './config.js';
import { store } from './store.js';

const KEY = 'duplicate-2050-2026-12-13';
const POST = 2050;
const KEPT = 2042;
let busy = false;

// One-off, owner dedup rule: post 2050 (اختطاف — جباتا الخشب) repeats post 2042
// (توغل عسكري — جباتا الخشب) about the same five youths the same night. The richer
// 2042 stays; 2050's post and its map pin come down. Guarded by a durable marker, and
// it refuses unless the stored item really is that kidnapping at Jubbata al Khashab.
export async function removeDuplicate2050Once(api) {
  if (busy) return { state: 'busy' };
  busy = true;
  try {
    if (!store.backup || store._backupWritesPaused || !store._sweepsStarted) return { state: 'not-ready' };
    const done = store.state.maint?.[KEY];
    if (done?.state === 'done') return { state: 'done', skipped: true };
    const alert = (store.state.alerts || []).find((a) => a.channel_message_id === POST) || null;
    const draft = Object.values(store.state.news?.drafts || {}).find((d) => d?.postId === POST) || null;
    const place = `${alert?.title || ''} ${alert?.title_en || ''} ${alert?.place?.name_ar || ''}`;
    const isTheKidnapping = Boolean(alert) && alert.type === 'kidnapping' && /جباتا|Jubbata/i.test(place);
    if (!isTheKidnapping && !draft) return { state: 'revision-conflict', alert: alert?.id || null, draft: draft?.id || null };
    const marker = ((store.state.maint ||= {})[KEY] ||= {
      state: 'claimed', at: new Date().toISOString(), post: POST, duplicateOf: KEPT,
      alert: alert?.id || null, draft: draft?.id || null,
    });
    store.persist();
    if (!(await store.flushBackup(true))) return { state: 'claim-backup-unverified' };
    try {
      await api.deleteMessage(config.channel, POST);
    } catch (e) {
      if (!/message to delete not found/i.test(String(e.description || e.message))) {
        marker.state = 'delete-unverified';
        store.persist();
        return { state: marker.state };
      }
    }
    if (alert && store.getAlert(alert.id)) store.deleteAlert(alert.id);
    if (draft) { draft.status = 'duplicate'; draft.duplicateOf = KEPT; draft.editorialHold = true; draft.editorialHoldReason = `confirmed-duplicate-${POST}`; }
    marker.state = 'done';
    marker.done = new Date().toISOString();
    store.persist();
    return { state: (await store.flushBackup(true)) ? 'done' : 'final-backup-unverified', post: POST, id: alert?.id || null, kept: KEPT };
  } finally {
    busy = false;
  }
}
