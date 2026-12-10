// Army review queue follows the owner's standing rules by itself (owner voice notes 2026-12-05 13:04 and 13:14 Beirut:
// nothing waits in the admin chat; clean items publish, duplicate/doubtful/stale ones are deleted).
// Approving here only publishes to the website army section, exactly like the old button. It never posts to the channel.
import { store } from './store.js';
import { config } from './config.js';
import { ceremonialMarchDrop, scanTextPlaces } from './news-ai.js';
import { mentionedGovernorates, getPlace } from './places.js';
import { ARMY_CATEGORIES, armyState, decideArmyItem, deleteArmyItem, inferArmyCategory, armyItemExpired, armyItemTime, publicArmy } from './army.js';

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
const words = (t) => new Set(norm(t).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter((w) => w.length >= 4));
const jac = (a, b) => { let i = 0; for (const w of a) if (b.has(w)) i++; return i / (a.size + b.size - i || 1); };
const DOUBT_RE = /(السلام عليكم|حياك الله|كلب|خنزير|حرامي|ابن\s*ال?[هح]رام|يلعن|شرموط|عميل|خائن|رسائل المتابعين|شبيح|شبّيح|الشبيحة|مجرم|رفعت بحقه|دعاوي|دعاوى|تورط)/u;
export const DUP_JACCARD = 0.4;

/** Pure decision for one pending item given what is already published/approved. Returns 'approve' or a delete reason. */
export function armyAutoDecision(item, kept, now = Date.now()) {
  const text = String(item?.text || '');
  if (armyItemExpired(item, now)) return { del: 'stale' };
  if (text.length < 30) return { del: 'too-short' };
  if (DOUBT_RE.test(text)) return { del: 'doubtful-wording' };
  const cat = inferArmyCategory(`${item.title || ''}\n${text}`, item.sourceName || '', item.links || []);
  if (!cat) return { del: 'not-army' };
  if (item.category !== cat && !item.categoryOverride) return { del: 'category-doubt' };
  const w = words(text);
  for (const k of kept) if (jac(w, k) >= DUP_JACCARD) return { del: 'duplicate' };
  return { approve: true, w };
}

async function dropCards(item, api) {
  for (const [chat, mid] of item?.cards || []) { try { await api.deleteMessage(chat, mid); } catch { /* already gone */ } }
}

// Channel copy: owner order 2026-12-07 20:42 (army-monitor items also go to the channel). Neutral text only:
// no source names, hashtags, links or handles, and the same duplicate/category/doubt gates already ran.
export const ARMY_CHANNEL_MAX_AGE_MS = 6 * 3600_000;
// Post 2000: a recruitment or volunteering item names its place in the text (a governorate, sometimes a town). Show it as the
// post's place line, like every alert post, whenever the place is known. Only for the recruitment category.
export function armyPlaceLine(item) {
  if (item?.category !== 'recruitment') return '';
  const text = String(item.text || '');
  const govs = mentionedGovernorates(text);
  if (govs.length !== 1) return '';
  const gov = govs[0];
  let place = null;
  try { const id = scanTextPlaces(text, gov.code, 1)[0]; place = id ? getPlace(id) : null; } catch { place = null; }
  return place && place.ar && place.ar !== gov.ar ? `${place.ar} - ${gov.ar}` : gov.ar;
}
// Map button for a post with a known place (the map has no per-place deep link for army items, so it opens the live map).
export function armyChannelMarkup(item) {
  if (!armyPlaceLine(item) || !config.publicUrl) return undefined;
  return { inline_keyboard: [[{ text: '🗺 عرض على الخريطة', url: `${config.publicUrl}/ar/` }]] };
}
export function armyChannelText(item) {
  const cat = ARMY_CATEGORIES[item.category];
  if (!cat || cat.public === false || ['official_links', 'special'].includes(item.category)) return null;
  // post 1920: an Interior-security arrest over the flag typed 'special missions' is crime news, not an army item
  if (/(?:القبض على|تلقي القبض|ألقت القبض|إلقاء القبض|اعتقال|توقيف)/u.test(String(item.text || ''))) return null;
  const src = norm(item.sourceName || '');
  const lines = String(item.text || '').split(/\n+/).map((l) => l.trim()).filter(Boolean)
    .filter((l) => !/^(?:#\S+\s*)+$/u.test(l))
    .filter((l) => !(src.length >= 3 && norm(l).length <= src.length + 12 && norm(l).includes(src)))
    .filter((l) => !/^(?:وزارة الدفاع(?: السورية)?|الجيش العربي السوري|وزارة الداخلية(?: السورية)?|سانا|sana)$/u.test(l.replace(/[:.،\s]+$/u, '')))
    .map((l) => l.replace(/https?:\/\/\S+|(?:t\.me|wa\.me)\/\S+|@[A-Za-z0-9_]{3,}|#\S+/g, '').replace(/[ \t]{2,}/g, ' ').trim())
    .filter(Boolean);
  const body = lines.join('\n\n').trim();
  if (body.length < 30 || body.length > 1500) return null;
  if (DOUBT_RE.test(body) || ceremonialMarchDrop(body)) return null;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const where = armyPlaceLine(item);
  return `🪖 <b>${esc(cat.ar)}</b>\n\n${where ? `📍 <b>${esc(where)}</b>\n\n` : ''}${esc(body)}`;
}
export async function armyChannelPublish(api, item, j, { now = Date.now(), channel = config.channel, flush = () => store.flushBackup(true) } = {}) {
  if (!api || !channel || !item || item.channelPost || item.kind === 'manual') return { skipped: 'n/a' };
  if (now - armyItemTime(item) > ARMY_CHANNEL_MAX_AGE_MS) return { skipped: 'old' };
  const text = armyChannelText(item);
  if (!text) return { skipped: 'text-gate' };
  item.channelPost = { status: 'claimed', at: now };
  store.persist();
  let ok = false;
  try { ok = !!(await flush()); } catch { ok = false; }
  if (!ok) { delete item.channelPost; return { skipped: 'claim-not-durable' }; }
  try {
    const markup = armyChannelMarkup(item);
    const m = await api.sendMessage(channel, text, { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(markup ? { reply_markup: markup } : {}) });
    if (!m?.message_id) throw Error('no message id');
    Object.assign(item.channelPost, { status: 'sent', messageId: m.message_id });
  } catch (e) { Object.assign(item.channelPost, { status: 'uncertain', error: String(e.description || e.message).slice(0, 120) }); }
  store.persist();
  return { posted: item.channelPost.status === 'sent', status: item.channelPost.status };
}


export async function armyAutoResolve(api, { keepIds = null, reviewedIds = null, now = Date.now(), postApi = null } = {}) {
  const j = armyState();
  const out0 = { approved: 0, deleted: 0, reasons: {} };
  // permanent guard: a published item that is no longer army-classifiable (e.g. diplomatic statement typed as salaries) is removed
  for (const x of Object.values(j.published || {})) if (x && x.kind !== 'manual' && !x.categoryOverride && x.category !== 'official_links' && !inferArmyCategory(`${x.title || ''}\n${x.text || ''}`, x.sourceName || '', x.links || [])) { if (deleteArmyItem(x.id, j, null, now).ok) { out0.deleted++; out0.reasons['not-army-published'] = (out0.reasons['not-army-published'] || 0) + 1; } }
  // permanent guard: a published item that now trips the doubt gate (accusations about named people) is removed
  for (const x of Object.values(j.published || {})) if (x && x.kind !== 'manual' && DOUBT_RE.test(String(x.text || ''))) { if (deleteArmyItem(x.id, j, null, now).ok) { out0.deleted++; out0.reasons['doubtful-published'] = (out0.reasons['doubtful-published'] || 0) + 1; } }
  const kept = Object.values(j.published || {}).filter((x) => x && !armyItemExpired(x, now)).map((x) => words(x.text));
  const out = out0;
  const pend = Object.values(j.pending || {}).sort((a, b) => armyItemTime(a) - armyItemTime(b));
  for (const item of pend) {
    if (item.kind === 'manual') continue;
    let d;
    if (keepIds && reviewedIds?.has(item.id)) d = keepIds.has(item.id) ? { approve: true, w: words(item.text) } : { del: 'owner-sweep-duplicate-or-doubtful' };
    else d = armyAutoDecision(item, kept, now);
    if (d.approve) { if (decideArmyItem(item.id, 'approve', j, null, now).ok) { out.approved++; kept.push(d.w); if (postApi && !keepIds) { const r = await armyChannelPublish(postApi, j.published[item.id], j, { now }); out.channel = (out.channel || 0) + (r.posted ? 1 : 0); } } }
    else if (deleteArmyItem(item.id, j, null, now).ok) { out.deleted++; out.reasons[d.del] = (out.reasons[d.del] || 0) + 1; }
    else continue;
    if (api) await dropCards(item, api);
  }
  if (out.approved || out.deleted) { store.persist({ broadcast: true }); store.emit('army', publicArmy(j)); }
  return out;
}

export const BACKLOG_1205_REVIEWED = new Set(['388b8bbfa9c924','a5a71cc2414fb9','6aac2f02a1dbb7','646a16a17db1a9','45802436d487c8','c7d989cfe4d07a','0f410c8d22284c','c5b790b1aa6458','f55f9039b91823','d4e75bc8911442','d0918def70757d','f87e16505227d5','75729be9da3855','30778dd4e12897','5198a93d03c8aa','6b1ee79fb345c1','d7e88d9b878bd5','2a860bf48eebce','e1665b87674c7a','fab73bf6c1c98d','54075617d8cb66','1c642c2bea8109','6252c0dd141acc','47aae4bfbaa3da','1e2ab4cb1ad1ee','e0cf4f72bba005','dd38b14ca235bf','968848de7d1248','3ec02c158ba911','6e073787493a8f','357461737a20ec','629f215f40f79a','3be6ba1b6f22e3','bb81acbf45428a','8ca6724e07709d','6fac15595e25fb','ae417e35fd8f7b','8fb3f840131a3c','3e4fa8eb336a3f','290ab3e1e56189','f3da1659207a49','45ee13bc487af3','a8fac3bd3256c4','f177d3e0f444f4','ddd01a64718fd1','3e3b8df099680f','2dddd8e8c05263','a65c626a398437','0538ef5634fb11','cc3e0eb5657fdc',]);
export const BACKLOG_1205_KEEP = new Set(['54075617d8cb66', '8fb3f840131a3c', '3be6ba1b6f22e3']);
let sweepDone = false;
export async function armyBacklog1205Once(api) {
  if (sweepDone) return { skipped: true };
  sweepDone = true;
  return armyAutoResolve(api, { keepIds: BACKLOG_1205_KEEP, reviewedIds: BACKLOG_1205_REVIEWED });
}

/** Owner order 2026-12-10 (post 2000): add the place line and map button to an already published recruitment post. Once. */
export async function armyChannelPlaceEditOnce(api, post) {
  const key = `army-channel-place-${post}`;
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  if (store.state.maint?.[key]?.state) return { state: store.state.maint[key].state };
  const j = armyState();
  const item = [...Object.values(j.published || {}), ...Object.values(j.pending || {})].find((x) => x?.channelPost?.messageId === post);
  // Fallback (item no longer in the army store): the published text of post 2000 itself, plus only the place it already names.
  const FALLBACK = { 2000: 'سيتم افتتاح مديرية التجنيد في محافظة الحسكة حيث بدأ اليوم إعادة ترميم البناء تمهيداََ لافتتاحه في الأيام القادمة.' };
  if (!item && FALLBACK[post]) {
    const fb = { category: 'recruitment', text: FALLBACK[post] };
    const fbText = `🪖 <b>${ARMY_CATEGORIES.recruitment.ar}</b>\n\n📍 <b>${armyPlaceLine(fb)}</b>\n\n${FALLBACK[post]}`;
    const fbMarkup = armyChannelMarkup(fb);
    (store.state.maint ||= {})[key] = { state: 'claimed', at: Date.now(), post, fallback: true };
    store.persist();
    try {
      await api.editMessageText(config.channel, post, fbText, { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(fbMarkup ? { reply_markup: fbMarkup } : {}) });
      store.state.maint[key].state = 'done';
    } catch (e) { store.state.maint[key].state = /not modified/i.test(String(e.description || e.message)) ? 'done' : 'edit-unverified'; }
    store.persist(); await store.flushBackup(true);
    return { state: store.state.maint[key].state, post, fallback: true };
  }
  const text = item && armyChannelText(item);
  if (!item || !text || !armyPlaceLine(item)) { (store.state.maint ||= {})[`${key}-diag`] = { at: Date.now(), found: !!item, category: item?.category || null, gate: !!text, place: item ? armyPlaceLine(item) : null }; return { state: 'guard-conflict', post, found: !!item }; }
  const markup = armyChannelMarkup(item);
  (store.state.maint ||= {})[key] = { state: 'claimed', at: Date.now(), post };
  store.persist();
  try {
    await api.editMessageText(config.channel, post, text, { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(markup ? { reply_markup: markup } : {}) });
    store.state.maint[key].state = 'done';
  } catch (e) {
    store.state.maint[key].state = /not modified/i.test(String(e.description || e.message)) ? 'done' : 'edit-unverified';
  }
  store.persist();
  await store.flushBackup(true);
  return { state: store.state.maint[key].state, post };
}

/** Owner order 2026-12-07 (post 1920): remove one army channel post and its item. Idempotent through store.state.maint. */
export async function armyChannelDeleteOnce(api, post) {
  const key = `army-channel-delete-${post}`;
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  const j = armyState();
  const item = [...Object.values(j.published || {}), ...Object.values(j.pending || {})].find((x) => x?.channelPost?.messageId === post);
  const m = (store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), post, item: item?.id || null };
  try { await api.deleteMessage(config.channel, post); }
  catch (e) { if (!/message to delete not found/i.test(String(e.description || e.message))) { m.state = 'channel-deletion-unverified'; store.persist(); return { state: m.state }; } }
  if (item) deleteArmyItem(item.id, j, null, Date.now());
  m.state = 'done'; store.persist({ broadcast: true }); store.emit('army', publicArmy(j));
  return { state: (await store.flushBackup(true)) ? 'done' : 'final-backup-unverified', post, item: item?.id || null };
}
