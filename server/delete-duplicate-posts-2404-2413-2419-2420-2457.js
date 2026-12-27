// Owner order 2026-12-27 («احذف الستة وخلي الأصول», bot-cleanup): delete
// duplicate channel posts 2404 (kept 2403), 2413 (kept 2390), 2419 (kept
// 2399/2403), 2420 (kept 2406) and 2457 (kept 2448) from @Red_Alert_Syria.
// Post 2395 included by fresh owner decision 2026-12-27 («احذف الستة كلن
// رغم غياب 2392»): recorded original 2392 already gone, 2395 may hold the
// only «عبوة ناسفة قرب حاجز أمني» detail; owner accepted that explicitly.
// Kept posts never touched. Same one-shot pattern as 2369 batch.
import { rememberDeletedContent } from './deleted-content.js';

export const DELETE_2404_KEY = 'owner-delete-duplicates-2395-2404-2413-2419-2420-2457-2026-12-27-retry3';
export const DELETE_2404_TARGETS = [
  { post: 2395, keep: [2393, 2399] },
  { post: 2404, keep: [2403] },
  { post: 2413, keep: [2390] },
  { post: 2419, keep: [2399, 2403] },
  { post: 2420, keep: [2406] },
  { post: 2457, keep: [2448] },
];

export async function deleteDuplicatePosts2404Once({ store, api, channel }) {
  const key = DELETE_2404_KEY;
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const durable = async () => { store.persist(); store._backupPending = true; return !!(await store.flushBackup(true)); };
  const m = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), posts: {} });
  const byPost = (n) => (store.state.alerts || []).find((a) => a.channel_message_id === n);
  const draftOf = (n) => Object.values(store.state.news?.drafts || {}).find((d) => d?.postId === n);

  for (const { post, keep } of DELETE_2404_TARGETS) {
    if (m.posts[post]?.state === 'done') continue;
    const a = byPost(post);
    const d = draftOf(post);
    m.posts[post] = { state: 'claimed', keep, removed: a?.id || null, hadDraft: !!d };
    if (d && d.status !== 'duplicate') {
      d.status = 'duplicate';
      d.duplicateOf = d.duplicateOf || `channel-post-${keep[0]}`;
      d.duplicateMarkedAt ||= Date.now();
      d.undone ||= Date.now();
      d.editorialDuplicateReason = 'owner-ordered-duplicate-removal-2026-12-27';
      d.dayAutoAt = null;
    }
  }
  if (!(await durable())) return { state: 'claim-backup-unverified' };

  // Per-post independence (2026-12-27 diagnosis): one failing target must not
  // block the rest — the first runs left all six standing. Record the exact
  // Telegram error per post and keep going; retries revisit only failures.
  const failures = [];
  for (const { post } of DELETE_2404_TARGETS) {
    if (m.posts[post]?.state === 'done') continue;
    try {
      if ((await api.deleteMessage(channel, post)) !== true) throw new Error('deleteMessage did not return true');
    } catch (e) {
      const err = String(e?.description || e?.message || e);
      if (!/message to delete not found|message_id_invalid/i.test(err)) {
        m.posts[post] = { ...m.posts[post], state: 'failed', error: err.slice(0, 200), failedAt: Date.now() };
        failures.push(post);
        store.persist();
        continue;
      }
    }
    const a = byPost(post);
    if (a) {
      rememberDeletedContent(store, a.meta?.sourceText || a.description, post);
      store.deleteAlert(a.id);
      if (store.state.news) store.state.news.alerts = (store.state.news.alerts || []).filter((x) => x.id !== a.id);
    }
    m.posts[post] = { ...m.posts[post], state: 'done', channelDeletedAt: Date.now(), removed: a?.id || m.posts[post]?.removed || null };
    store.persist();
  }
  if (failures.length) {
    m.state = 'partial';
    const saved = await durable();
    return { state: saved ? 'partial' : 'claim-backup-unverified', failures, errors: Object.fromEntries(failures.map((post) => [post, m.posts[post]?.error || null])) };
  }
  m.state = 'done';
  m.doneAt = Date.now();
  return { state: (await durable()) ? 'done' : 'final-backup-unverified', posts: DELETE_2404_TARGETS.map((t) => t.post) };
}
