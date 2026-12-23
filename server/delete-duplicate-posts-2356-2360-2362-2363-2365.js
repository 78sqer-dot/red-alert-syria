// Owner order 2026-12-23 («بوت تنظيف»): delete duplicate channel posts
// 2360 (army salaries, kept original 2359) and 2356/2362/2363/2365
// (Akram Salloum death sentence repeated, kept latest 2367 which adds new
// sentences) from @Red_Alert_Syria. Kept posts 2359 and 2367 never touched.
// Same one-shot pattern as delete-duplicate-posts-2283-2287.
import { rememberDeletedContent } from './deleted-content.js';

export const DELETE_2356_KEY = 'owner-delete-duplicates-2356-2360-2362-2363-2365-2026-12-22';
export const DELETE_2356_TARGETS = [
  { post: 2360, keep: [2359] },
  { post: 2356, keep: [2367] },
  { post: 2362, keep: [2367] },
  { post: 2363, keep: [2367] },
  { post: 2365, keep: [2367] },
];

export async function deleteDuplicatePosts2356Once({ store, api, channel }) {
  const key = DELETE_2356_KEY;
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const durable = async () => { store.persist(); store._backupPending = true; return !!(await store.flushBackup(true)); };
  const m = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), posts: {} });
  const byPost = (n) => (store.state.alerts || []).find((a) => a.channel_message_id === n);
  const draftOf = (n) => Object.values(store.state.news?.drafts || {}).find((d) => d?.postId === n);

  for (const { post, keep } of DELETE_2356_TARGETS) {
    if (m.posts[post]?.state === 'done') continue;
    const a = byPost(post);
    const d = draftOf(post);
    m.posts[post] = { state: 'claimed', keep, removed: a?.id || null, hadDraft: !!d };
    if (d && d.status !== 'duplicate') {
      d.status = 'duplicate';
      d.duplicateOf = d.duplicateOf || `channel-post-${keep[0]}`;
      d.duplicateMarkedAt ||= Date.now();
      d.undone ||= Date.now();
      d.editorialDuplicateReason = 'owner-ordered-duplicate-removal-2026-12-23';
      d.dayAutoAt = null;
    }
  }
  if (!(await durable())) return { state: 'claim-backup-unverified' };

  for (const { post } of DELETE_2356_TARGETS) {
    if (m.posts[post]?.state === 'done') continue;
    try {
      if ((await api.deleteMessage(channel, post)) !== true) return { state: 'channel-deletion-unverified', post };
    } catch (e) {
      if (!/message to delete not found|message_id_invalid/i.test(String(e?.description || e?.message || ''))) {
        return { state: 'channel-deletion-unverified', post };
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
  m.state = 'done';
  m.doneAt = Date.now();
  return { state: (await durable()) ? 'done' : 'final-backup-unverified', posts: DELETE_2356_TARGETS.map((t) => t.post) };
}
