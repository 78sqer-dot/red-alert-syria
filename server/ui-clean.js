// Track private-chat messages for targeted cleanup when the user opens the menu.
// Menu cleanup includes tracked user messages and kept/open bot screens, but never the pinned backup.
// Plain notices without buttons ("✅ done", "⚠️ wrong format") do not count as a new screen, so a
// prompt stays visible while the user retries.
// Kept messages sent with `_keep: true` (pending report cards, relay conversation, the pinned
// backup), and the user's relay messages are retained during ordinary cleanup. Menu cleanup
// explicitly includes these, except for the currently pinned message. Telegram only lets bots delete
// messages younger than 48 h: older bot messages are blanked by editing them instead.
import { AsyncLocalStorage } from 'node:async_hooks';
import { store } from './store.js';

const als = new AsyncLocalStorage();
const MAX_PER_CHAT = 1000;
const DELETE_WINDOW = 47.5 * 3600_000;
const SEND = new Set(['sendMessage', 'sendPhoto', 'sendDocument', 'sendVideo', 'sendAnimation', 'sendVoice',
  'sendAudio', 'sendSticker', 'sendVideoNote', 'sendMediaGroup', 'copyMessage', 'sendLocation', 'sendContact']);
const EDIT = new Set(['editMessageText', 'editMessageCaption', 'editMessageMedia', 'editMessageReplyMarkup']);
const MEDIA = new Set(['sendPhoto', 'sendDocument', 'sendVideo', 'sendAnimation', 'sendVoice', 'sendAudio', 'sendMediaGroup', 'copyMessage']);
let seq = Date.now(); // monotonic order of sends/edits across all chats
const next = () => ++seq;

const privId = (chat) => (typeof chat === 'number' && chat > 0 ? chat : (/^\d+$/.test(String(chat ?? '')) ? Number(chat) : null));
function bucket(role, chat, create = true) {
  const ui = store.state.ui || (store.state.ui = {});
  const k = `${role}:${chat}`;
  if (!ui[k] && create) ui[k] = [];
  return ui[k];
}
let saveT = null;
function save() { // local file now; included in the next Telegram backup (and the one taken on shutdown)
  if (saveT) return;
  saveT = setTimeout(() => { saveT = null; store.persist({ backupSoon: false }); }, 1500);
  if (saveT.unref) saveT.unref();
}
function add(role, chat, item) {
  const list = bucket(role, chat);
  if (list.some((x) => x.id === item.id)) return;
  list.push(item);
  if (list.length > MAX_PER_CHAT) list.splice(0, list.length - MAX_PER_CHAT); // forgotten, never wrong-deleted
  save();
}
function touch(role, chat, id) {
  const list = bucket(role, chat, false);
  const it = list && list.find((x) => x.id === id);
  if (it) { it.s = next(); it.c = 1; save(); }
}
function forget(role, chat, ids) {
  const list = bucket(role, chat, false);
  if (!list) return;
  const set = new Set(ids);
  const before = list.length;
  for (let i = list.length - 1; i >= 0; i--) if (set.has(list[i].id)) list.splice(i, 1);
  if (!list.length) delete store.state.ui[`${role}:${chat}`];
  if (list.length !== before) save();
}
const isScreen = (method, p) => {
  if (MEDIA.has(method)) return true;
  if (method !== 'sendMessage') return false;
  const rm = p?.reply_markup;
  return !!(rm && ((rm.inline_keyboard && rm.inline_keyboard.length) || rm.keyboard));
};
const deleted = (result) => result === true;
const alreadyGone = (error) => /message to delete not found|message not found|message to edit not found|message_id_invalid/i.test(String(error?.description || error?.message || ''));

/** Install on a bot's Api (both bots, and any bot swapped in later). */
export function installTracker(api, role) {
  api.config.use(async (prev, method, payload, signal) => {
    let keep = false;
    if (payload && payload._keep) { keep = true; payload = { ...payload }; delete payload._keep; }
    const res = await prev(method, payload, signal);
    try {
      if (!res || res.ok === false) return res;
      const chat = privId(payload?.chat_id);
      if (chat == null) return res;
      const cur = als.getStore();
      const here = cur && cur.role === role && cur.chat === chat;
      if (SEND.has(method)) {
        const r = res.result;
        const ids = Array.isArray(r) ? r.map((m) => m.message_id) : (r && r.message_id ? [r.message_id] : []);
        const now = Date.now();
        const scr = isScreen(method, payload);
        for (const id of ids) add(role, chat, { id, t: now, s: next(), m: MEDIA.has(method) ? 1 : 0, ...(scr ? { c: 1 } : {}), ...(keep ? { k: keep === true ? 'r' : keep } : {}) });
        if (here && !keep && scr) cur.screen = true;
      } else if (EDIT.has(method) && payload.message_id) {
        touch(role, chat, payload.message_id);
        if (here) cur.screen = true;
      } else if (method === 'deleteMessage') {
        forget(role, chat, [payload.message_id]);
      } else if (method === 'deleteMessages') {
        forget(role, chat, payload.message_ids || []);
      }
    } catch { /* tracking must never break a send */ }
    return res;
  });
}

/** Mark an already-sent message as kept (or no longer kept). */
export function setKeep(role, chat, id, keep = true) {
  const list = bucket(role, chat, false);
  const it = list && list.find((x) => x.id === id);
  if (it) { if (keep) it.k = 1; else delete it.k; save(); }
}

async function sweep(api, role, chat, before, softOnly = false, include = () => true, includeKept = false) {
  const list = bucket(role, chat, false);
  if (!list) return 0;
  const old = list.filter((x) => x.s < before && (includeKept || !x.k) && (!softOnly || x.u || !x.c) && include(x));
  if (!old.length) return 0;
  const now = Date.now();
  const fresh = old.filter((x) => now - x.t < DELETE_WINDOW).map((x) => x.id);
  const stale = old.filter((x) => now - x.t >= DELETE_WINDOW);
  const done = new Set();
  for (let i = 0; i < fresh.length; i += 100) {
    const part = fresh.slice(i, i + 100);
    try {
      const result = await api.deleteMessages(chat, part);
      if (deleted(result)) part.forEach((id) => done.add(id));
      else throw new Error('bulk delete not confirmed');
    } catch {
      for (const id of part) {
        try { if (deleted(await api.deleteMessage(chat, id))) done.add(id); }
        catch (e) { if (alreadyGone(e)) done.add(id); }
      }
    }
  }
  for (const x of stale) { // older than 48 h: Telegram refuses deletion — blank it instead
    try { if (deleted(await api.deleteMessage(chat, x.id))) done.add(x.id); }
    catch (e) {
      if (alreadyGone(e)) { done.add(x.id); continue; }
      if (!x.u) {
        try {
          const result = x.m
            ? await api.editMessageCaption(chat, x.id, { caption: '▫️', reply_markup: { inline_keyboard: [] } })
            : await api.editMessageText(chat, x.id, '▫️', { reply_markup: { inline_keyboard: [] } });
          if (result) done.add(x.id);
        } catch (editError) { if (alreadyGone(editError)) done.add(x.id); }
      }
    }
  }
  forget(role, chat, [...done]);
  return done.size;
}

/** Remove all tracked messages in a private chat on menu, including the triggering user command.
 * The currently pinned message (the automatic backup) is always protected.
 */
export async function cleanMenuMessages(api, role, chat, currentMessage = null) {
  const id = privId(chat);
  if (id == null) return 0;
  if (currentMessage?.message_id) {
    const userMessage = currentMessage.from?.is_bot !== true;
    add(role, id, {
      id: currentMessage.message_id,
      t: Number(currentMessage.date) > 0 ? Number(currentMessage.date) * 1000 : Date.now(),
      s: next(),
      ...(userMessage ? { u: 1 } : { c: 1, ...(currentMessage.photo ? { m: 1 } : {}) }),
    });
  }
  if (typeof api?.getChat !== 'function') return 0;
  let pinnedId = null;
  try { pinnedId = Number((await api.getChat(id))?.pinned_message?.message_id) || null; }
  catch { return 0; } // fail closed: never delete screens if we cannot check the pinned message
  return sweep(api, role, id, Infinity, false, (x) => x.id !== pinnedId, true);
}

/** Middleware: wraps every update of a private chat. */
export function cleanChat(role) {
  return async (ctx, nextMw) => {
    const chat = ctx.chat?.type === 'private' ? ctx.chat.id : null;
    if (chat == null) return nextMw();
    const st = { role, chat, start: next(), screen: false };
    try {
      await als.run(st, () => nextMw());
    } finally {
      try {
        // A new screen replaces the previous ones, so a long chat never fills with old menus and cards.
        if (st.screen && ctx.api) await autoCleanScreens(ctx.api, role, chat, st.start);
      } catch (e) { console.warn('[ui] auto-clean failed', e.description || e.message); }
      try {
        const msg = ctx.message;
        // Ordinary navigation is untouched; menu handlers explicitly clean only old bot screens.
        if (msg && !ctx.ras?.keepInput) add(role, chat, { id: msg.message_id, t: (msg.date || 0) * 1000 || Date.now(), s: st.start - 0.5, u: 1 });
      } catch (e) { console.warn('[ui] clean failed', e.description || e.message); }
    }
  };
}

/** Delete everything tracked in a chat right now (e.g. after a hand-over). */
export async function wipeChat(api, role, chat) {
  return sweep(api, role, chat, Infinity);
}
export const _test = { als, bucket };

/** Owner order 2026-12-19 («مسحلي سجل بوتات»): delete everything the tracker knows in this private chat,
 * including cards that were kept for a decision, but never the pinned automatic backup (k === 'b').
 * Messages older than Telegram's 48 h window are blanked by editing instead of deleted. */
export async function wipeChatAll(api, role, chat) {
  const id = privId(chat);
  if (id == null) return { candidates: 0, deleted: 0, blanked: 0 };
  let pinnedId = null;
  try { pinnedId = Number((await api.getChat(id))?.pinned_message?.message_id) || null; }
  catch { return { candidates: 0, deleted: 0, blanked: 0, state: 'chat-unreachable' }; }
  const list = bucket(role, id, false) || [];
  // Bot messages only: the owner's own messages in the chat stay where they are.
  const keepOut = (x) => !x.u && x.id !== pinnedId && x.k !== 'b';
  const eligible = list.filter(keepOut);
  const now = Date.now();
  const staleCount = eligible.filter((x) => now - x.t >= DELETE_WINDOW).length;
  const done = await sweep(api, role, id, Infinity, false, keepOut, true);
  const freshCount = eligible.length - staleCount;
  const deleted = Math.min(freshCount, done);
  return { candidates: eligible.length, deleted, blanked: Math.max(0, done - deleted), remaining: Math.max(0, eligible.length - done) };
}

/** After a new bot screen (menu, card, notice with buttons) the previous screens go, so nothing piles up. */
export async function autoCleanScreens(api, role, chat, before) {
  const id = privId(chat);
  if (id == null) return 0;
  // Earlier bot screens only (menus, cards, notices with buttons). Never the owner's own messages,
  // never a message still kept for a decision, never the pinned backup.
  return sweep(api, role, id, before, false, (x) => Boolean(x.c) && !x.u && x.k !== 'b', false);
}
