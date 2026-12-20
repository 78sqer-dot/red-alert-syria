// Owner order 2026-12-20: the published daily summary (post 2282) says 29 alerts but its governorate column
// lists 10 governorates summing 28 — the quake entry carried a governorate code with no name, so it fell out of
// the column silently. Re-render the same card from the fixed code and swap only the photo; the caption stays
// exactly as published. The day is pinned, so the fix cannot pick up a later day's numbers.
import { store } from './store.js';
import { config } from './config.js';
import { collectStats, renderStatsPng } from './stats-image.js';
import { dailyCaption } from './bot.js';
import { InputFile, InputMediaBuilder, InlineKeyboard } from 'grammy';

const MARKER = 'card-fix-2282';
const POST_ID = 2282;
const DAY = Date.parse('2026-12-20T20:01:00Z'); // 23:01 Damascus, the minute the card went out

export async function fixCard2282Once(api, { now = Date.now() } = {}) {
  const maint = (store.state.maint ||= {});
  if (maint[MARKER]) return { skipped: true, at: maint[MARKER].at };
  if (store._backupWritesPaused) return { state: 'waiting-backup' };
  const st = collectStats('today', DAY);
  const govSum = st.byGov.reduce((a, g) => a + g.n, 0) + (st.unassignedGov || 0);
  const typeSum = Object.values(st.byType).reduce((a, n) => a + n, 0);
  const diag = { at: now, from: st.from, to: st.to, total: st.total, govSum, typeSum, unassigned: st.unassignedGov || 0, govRows: st.byGov.length };
  maint[MARKER + '-last'] = diag; // diagnostics only; never blocks a retry
  // Only touch the card when the re-render really is the 29-alert day with one alert outside Syria.
  if (st.total !== 29 || govSum !== 29 || typeSum !== 29 || st.unassignedGov !== 1) {
    return { state: 'not-this-card', ...diag };
  }
  const png = renderStatsPng(st, 'ar');
  const kb = new InlineKeyboard();
  kb.url('🗺 الخريطة الحية', `${(config.publicUrl || 'https://red-alert-syria-3lls.onrender.com').replace(/\/$/, '')}/ar/`);
  if (config.reportBotUsername) kb.url('📝 أرسل بلاغاً', `https://t.me/${config.reportBotUsername}?start=report`);
  try {
    await api.editMessageMedia(config.channel, POST_ID, InputMediaBuilder.photo(
      new InputFile(png, 'red-alert-syria-2026-12-20.png'),
      { caption: dailyCaption(st), parse_mode: 'HTML' },
    ), { reply_markup: kb });
  } catch (e) {
    // Telegram replaces the photo in one step, so a failed edit leaves the published image untouched.
    return { state: 'edit-failed', error: e?.description || e?.message || 'failed', ...diag };
  }
  const out = { ...diag, state: 'done' };
  maint[MARKER] = out;
  try { store.persist({ backupSoon: false }); } catch { /* the next save carries it */ }
  if (store.backup) { try { await store.flushBackup(true); } catch { /* marker still persists on the next save */ } }
  return out;
}
