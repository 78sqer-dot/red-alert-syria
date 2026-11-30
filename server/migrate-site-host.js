// One-shot (2026-11-30): the map moved from red-alert-syria-q6k8.onrender.com (Render workspace suspended at the
// 5 GB cap) to red-alert-syria-3lls.onrender.com. Owner order: update the channel description and the pinned
// message. Same-length host swap only: nothing else in the text, entities or buttons changes. Durable, runs once.
export const OLD_HOST = 'red-alert-syria-q6k8.onrender.com';
const KEY = 'site-host-migration-2026-11-30';
const swap = (s, to) => (typeof s === 'string' ? s.split(OLD_HOST).join(to) : s);
export async function migrateSiteHostOnce(api, store, { channel, newHost }) {
  store.state.maint = store.state.maint || {};
  if (store.state.maint[KEY]?.state === 'done') return { state: 'done-before' };
  const res = { description: 'none', pinned: 'none' };
  const chat = await api.getChat(channel);
  if ((chat.description || '').includes(OLD_HOST)) {
    await api.setChatDescription(chat.id, swap(chat.description, newHost));
    res.description = 'updated';
  }
  const p = chat.pinned_message;
  const txt = p?.text ?? p?.caption;
  const urls = JSON.stringify([p?.entities, p?.caption_entities, p?.reply_markup]) || '';
  if (p && ((txt || '').includes(OLD_HOST) || urls.includes(OLD_HOST))) {
    const fix = (v) => JSON.parse(JSON.stringify(v ?? null).split(OLD_HOST).join(newHost));
    const extra = { reply_markup: fix(p.reply_markup) || undefined };
    if (p.text != null) {
      await api.editMessageText(chat.id, p.message_id, swap(p.text, newHost), { ...extra, entities: fix(p.entities) || undefined, link_preview_options: p.link_preview_options });
    } else {
      await api.editMessageCaption(chat.id, p.message_id, { ...extra, caption: swap(p.caption, newHost), caption_entities: fix(p.caption_entities) || undefined });
    }
    res.pinned = 'edited';
  }
  store.state.maint[KEY] = { state: 'done', at: Date.now(), ...res };
  store.persist();
  await store.flushBackup(true);
  return { state: 'done', ...res };
}
