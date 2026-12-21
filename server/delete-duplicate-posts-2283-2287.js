// Owner order 2026-12-21 (explicit, relayed by the owner): delete the two
// duplicate channel posts 2283 and 2287 from @Red_Alert_Syria.
//   2283 repeats the Arida crossing news already in 2270 and 2273.
//   2287 rewords the Shahid Ahmad Ftih hospital news already in 2277 and 2280.
// The kept posts (2270, 2273, 2277, 2280) are never touched.
//
// Pattern follows removeDuplicatePostLenient / removePostForce
// (owner-fixes-1201.js): claim in maint and save it to the durable backup
// BEFORE the channel delete, mark the draft duplicate, delete by exact post
// number ("not found" counts as deleted), then remove the alert record (if
// any) so no refresh/retry path touches the deleted post and the duplicate
// story leaves the map — the kept post's own record remains. Deleted text is
// remembered so the same copy cannot return under a new post id.
// Idempotent: a done marker short-circuits; a failed delete stays "claimed"
// and the next boot retries.
import { rememberDeletedContent } from './deleted-content.js';

export const DELETE_2283_2287_KEY = 'owner-delete-duplicates-2283-2287-2026-12-21';
export const DELETE_2283_2287_TARGETS = [
  { post: 2283, keep: [2270, 2273], marker: 'العريضة' },
  { post: 2287, keep: [2277, 2280], marker: 'فتيح' },
];

export async function deleteDuplicatePosts2283And2287Once({ store, api, channel }) {
  const key = DELETE_2283_2287_KEY;
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const durable = async () => { store.persist(); store._backupPending = true; return !!(await store.flushBackup(true)); };
  const m = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), posts: {} });
  const byPost = (n) => (store.state.alerts || []).find((a) => a.channel_message_id === n);
  const draftOf = (n) => Object.values(store.state.news?.drafts || {}).find((d) => d?.postId === n);

  // Claim first: mark drafts duplicate and record which alert records point
  // at the targets, then make the claim durable before any channel delete.
  for (const { post, keep } of DELETE_2283_2287_TARGETS) {
    if (m.posts[post]?.state === 'done') continue;
    const a = byPost(post);
    const d = draftOf(post);
    m.posts[post] = { state: 'claimed', keep, removed: a?.id || null, hadDraft: !!d };
    if (d && d.status !== 'duplicate') {
      d.status = 'duplicate';
      d.duplicateOf = d.duplicateOf || `channel-post-${keep[0]}`;
      d.duplicateMarkedAt ||= Date.now();
      d.undone ||= Date.now();
      d.editorialDuplicateReason = 'owner-ordered-duplicate-removal-2026-12-21';
      d.dayAutoAt = null;
    }
  }
  if (!(await durable())) return { state: 'claim-backup-unverified' };

  for (const { post } of DELETE_2283_2287_TARGETS) {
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
  return { state: (await durable()) ? 'done' : 'final-backup-unverified', posts: [2283, 2287] };
}
