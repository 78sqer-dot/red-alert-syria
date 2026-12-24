// Owner order 2026-12-24 («بوت تنظيف»): delete duplicate channel posts
// 2369/2370/2372 (Akram Salloum death sentence repeated, kept complete
// original 2367), 2354 (Maaraya incursion, kept 2351) and 2364 (Manbij
// appointment, kept 2343) from @Red_Alert_Syria. Kept posts never touched.
// Same one-shot pattern as delete-duplicate-posts-2283-2287.
import { rememberDeletedContent } from './deleted-content.js';

export const DELETE_2369_KEY = 'owner-delete-duplicates-2369-2370-2372-2354-2364-2026-12-22';
export const DELETE_2369_TARGETS = [
  { post: 2369, keep: [2367] },
  { post: 2370, keep: [2367] },
  { post: 2372, keep: [2367] },
  { post: 2354, keep: [2351] },
  { post: 2364, keep: [2343] },
];

export async function deleteDuplicatePosts2369Once({ store, api, channel }) {
  const key = DELETE_2369_KEY;
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const durable = async () => { store.persist(); store._backupPending = true; return !!(await store.flushBackup(true)); };
  const m = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), posts: {} });
  const byPost = (n) => (store.state.alerts || []).find((a) => a.channel_message_id === n);
  const draftOf = (n) => Object.values(store.state.news?.drafts || {}).find((d) => d?.postId === n);

  for (const { post, keep } of DELETE_2369_TARGETS) {
    if (m.posts[post]?.state === 'done') continue;
    const a = byPost(post);
    const d = draftOf(post);
    m.posts[post] = { state: 'claimed', keep, removed: a?.id || null, hadDraft: !!d };
    if (d && d.status !== 'duplicate') {
      d.status = 'duplicate';
      d.duplicateOf = d.duplicateOf || `channel-post-${keep[0]}`;
      d.duplicateMarkedAt ||= Date.now();
      d.undone ||= Date.now();
      d.editorialDuplicateReason = 'owner-ordered-duplicate-removal-2026-12-24';
      d.dayAutoAt = null;
    }
  }
  if (!(await durable())) return { state: 'claim-backup-unverified' };

  for (const { post } of DELETE_2369_TARGETS) {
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
  return { state: (await durable()) ? 'done' : 'final-backup-unverified', posts: DELETE_2369_TARGETS.map((t) => t.post) };
}
