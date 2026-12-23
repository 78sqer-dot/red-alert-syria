// Owner order 2026-12-23 («بوت تنظيف»): delete duplicate channel post 2336
// from @Red_Alert_Syria. It repeats the Tayba (Deir ez-Zor) rockets removal
// already in 2333, with no new number, decision or time. The kept post 2333
// is never touched. Same one-shot pattern as delete-duplicate-posts-2283-2287:
// claim in maint and save it durably BEFORE the channel delete, mark the
// draft duplicate, delete by exact post number ("not found" counts as
// deleted), remove the alert record, remember the deleted text so the same
// copy cannot return. Idempotent; a failed delete retries on the next boot.
import { rememberDeletedContent } from './deleted-content.js';

export const DELETE_2336_KEY = 'owner-delete-duplicate-2336-2026-12-23';
export const DELETE_2336_TARGET = { post: 2336, keep: [2333], marker: 'جامعة دمشق' };

export async function deleteDuplicatePost2336Once({ store, api, channel }) {
  const key = DELETE_2336_KEY;
  const { post, keep } = DELETE_2336_TARGET;
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const durable = async () => { store.persist(); store._backupPending = true; return !!(await store.flushBackup(true)); };
  const m = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), posts: {} });
  const byPost = (n) => (store.state.alerts || []).find((a) => a.channel_message_id === n);
  const draftOf = (n) => Object.values(store.state.news?.drafts || {}).find((d) => d?.postId === n);

  if (m.posts[post]?.state !== 'done') {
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

  if (m.posts[post]?.state !== 'done') {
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
  return { state: (await durable()) ? 'done' : 'final-backup-unverified', posts: [post] };
}
