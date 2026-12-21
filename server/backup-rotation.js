// Rotating-backup pruning (owner order 2026-12-21, «بوت تنظيف»): the owner
// chat keeps only the newest KEEP unpinned ras-rotating-copy-*.bin files.
// The pinned red-alert-syria-backup.rasb is never a rotation candidate and
// is never deleted or unpinned here.
//
// Leak fixed: a failed delete used to drop the id from the list anyway, so
// that copy could never be pruned again and the files accumulated. Now an id
// leaves the list only when Telegram confirms the delete, or says the
// message is already gone; any other failure keeps the id so the next
// snapshot retries it.
export const ROTATING_KEEP = 7;

export function sanitizeRotatingIds(ids, protectedId = null) {
  const out = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    const n = Number(id);
    if (Number.isInteger(n) && n > 0 && n !== protectedId && !out.includes(n)) out.push(n);
  }
  return out;
}

export async function pruneRotatingIds(ids, { keep = ROTATING_KEEP, protectedId = null, deleteMessage } = {}) {
  const list = sanitizeRotatingIds(ids, protectedId);
  const excess = list.slice(0, Math.max(0, list.length - keep));
  const kept = list.slice(excess.length);
  const pruned = [];
  for (const id of excess) {
    try {
      await deleteMessage(id);
      pruned.push(id);
    } catch (e) {
      if (/message to delete not found|message_id_invalid/i.test(String(e?.description || e?.message || ''))) {
        pruned.push(id); // already gone: the copy no longer exists
      } else {
        kept.unshift(id); // transient failure: retry on the next snapshot, never lose the id
      }
    }
  }
  return { ids: kept, pruned };
}
