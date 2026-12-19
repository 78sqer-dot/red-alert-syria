// Owner order 2026-12-19 («مسحلي سجل بوتات»): clear the bot messages out of the owner's private chats.
// Only what the send tracker knows can be removed (Telegram has no chat history for bots): every message the
// admin bot and the project bot sent to the owner is deleted inside the 48 h window and blanked beyond it.
// The pinned automatic backup, and nothing else, is protected. Runs once, then keeps a marker.
import { store } from './store.js';
import { wipeChatAll } from './ui-clean.js';

const MARKER = 'ui-wipe-1219';

export async function wipeOwnerBotHistoryOnce({ admin, report, owners = [], now = Date.now() } = {}) {
  const maint = (store.state.maint ||= {});
  if (maint[MARKER]) return { skipped: true, at: maint[MARKER].at };
  if (store._backupWritesPaused) return { state: 'waiting-backup' };
  const out = { at: now, admin: { deleted: 0, blanked: 0, candidates: 0, remaining: 0 }, report: { deleted: 0, blanked: 0, candidates: 0, remaining: 0 } };
  for (const [role, bot] of [['admin', admin], ['report', report]]) {
    if (!bot?.api) continue;
    for (const uid of owners) {
      try {
        const r = await wipeChatAll(bot.api, role, uid);
        const slot = out[role];
        for (const k of ['deleted', 'blanked', 'candidates', 'remaining']) slot[k] += Number(r[k]) || 0;
        if (r.state) slot.state = r.state;
      } catch (e) {
        out[role].error = e?.description || e?.message || 'failed';
      }
    }
  }
  maint[MARKER] = out;
  try { store.persist({ backupSoon: false }); } catch { /* the next save carries it */ }
  if (store.backup) { try { await store.flushBackup(true); } catch { /* marker still persists on the next save */ } }
  return out;
}
