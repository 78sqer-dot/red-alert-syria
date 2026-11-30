// 🛂 Border crossings: a fixed list of Syria's main crossings with a status set by the owner/editors
// from the publishing bot (optionally posted to the channel) and suggestions from the news monitor
// (owner card, never auto-published). Shown on the website (services panel tab + map layer).
import crypto from 'node:crypto';
import { BORDER_GUIDANCE } from '../shared/border-guidance.js';
import { InlineKeyboard, InputFile } from 'grammy';
import { config } from './config.js';
import { store } from './store.js';
import { normalizeArabic } from './places.js';
import { renderBorderPng } from './alert-image.js';

const N = normalizeArabic;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rid = () => crypto.randomBytes(4).toString('hex');
const save = () => store.persist({ backupSoon: true });
const siteUrl = () => (config.publicUrl || 'https://red-alert-syria.onrender.com').replace(/\/$/, '');
const when = (t) => new Intl.DateTimeFormat('ar-SY', { timeZone: config.timezone, weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(t));

export const COUNTRIES = {
  lb: { ar: 'لبنان', en: 'Lebanon', flag: '🇱🇧' },
  jo: { ar: 'الأردن', en: 'Jordan', flag: '🇯🇴' },
  tr: { ar: 'تركيا', en: 'Türkiye', flag: '🇹🇷' },
  iq: { ar: 'العراق', en: 'Iraq', flag: '🇮🇶' },
};
// [id, country, Syrian side (ar), other side (ar), en name, lat, lon, extra keywords]
export const CROSSINGS = [
  ['jdeideh', 'lb', 'جديدة يابوس', 'المصنع', 'Jdeidet Yabous – Masnaa', 33.6579, 35.9777, ['جديده يابوس', 'المصنع', 'يابوس']],
  ['dabousieh', 'lb', 'الدبوسية', 'العبودية', 'Dabousieh – Aboudieh', 34.6406, 36.1188, ['الدبوسيه', 'العبوديه']],
  ['jousieh', 'lb', 'جوسية', 'القاع', 'Jousieh – Qaa', 34.4231, 36.5444, ['جوسيه', 'القاع']],
  ['talkalakh', 'lb', 'تلكلخ', 'البقيعة', 'Talkalakh – Bqaiaa', 34.6680, 36.3033, ['البقيعه']],
  ['arida', 'lb', 'طرطوس (العريضة)', 'العريضة', 'Arida', 34.6362, 35.9760, ['العريضه']],
  ['nasib', 'jo', 'نصيب', 'جابر', 'Nasib – Jaber', 32.5424, 36.2029, ['نصيب', 'جابر']],
  ['babalhawa', 'tr', 'باب الهوى', 'جيلفا غوزو', 'Bab al-Hawa – Cilvegözü', 36.2305, 36.6927, ['باب الهوى']],
  ['babalsalama', 'tr', 'باب السلامة', 'أونجو بينار', 'Bab al-Salama – Öncüpınar', 36.6329, 37.0844, ['باب السلامه']],
  ['alrai', 'tr', 'الراعي', 'تشوبان بيه', 'Al-Rai – Çobanbey', 36.6345, 37.4700, ['معبر الراعي']],
  ['jarablus', 'tr', 'جرابلس', 'قرقميش', 'Jarablus – Karkamış', 36.8297, 38.0007, ['جرابلس', 'قرقميش']],
  ['kasab', 'tr', 'كسب', 'يايلاداغي', 'Kasab – Yayladağı', 35.9050, 36.0103, ['كسب']],
  ['telabyad', 'tr', 'تل أبيض', 'أقجة قلعة', 'Tal Abyad – Akçakale', 36.7035, 38.9581, ['تل ابيض']],
  ['rasalain', 'tr', 'رأس العين', 'جيلان بينار', 'Ras al-Ain – Ceylanpınar', 36.8556, 40.0610, ['راس العين', 'جيلان بينار']],
  ['qamishli', 'tr', 'القامشلي', 'نصيبين', 'Qamishli – Nusaybin', 37.0627, 41.2177, ['معبر القامشلي', 'نصيبين']],
  ['bukamal', 'iq', 'البوكمال', 'القائم', 'Al-Bukamal – Al-Qaim', 34.3958, 40.9773, ['البوكمال', 'القائم']],
  ['yarubiyah', 'iq', 'اليعربية', 'ربيعة', 'Al-Yarubiyah – Rabia', 36.8066, 42.0730, ['اليعربيه', 'ربيعه']],
  ['semalka', 'iq', 'سيمالكا', 'فيشخابور', 'Semalka – Faysh Khabur', 37.0892, 42.3484, ['سيمالكا', 'فيشخابور']],
  ['tanf', 'iq', 'التنف', 'الوليد', 'Al-Tanf – Al-Walid', 33.4374, 38.8352, ['التنف', 'الوليد']],
].map(([id, c, ar, other, en, lat, lon, kw]) => ({ id, country: c, ar, other, en, lat, lon, kw }));
const byId = (id) => CROSSINGS.find((x) => x.id === id);
export const BORDER_STATUS = {
  open: { ar: 'مفتوح', en: 'Open', emoji: '🟢', color: '#16a34a' },
  busy: { ar: 'مفتوح مع ازدحام', en: 'Open – heavy traffic', emoji: '🟡', color: '#eab308' },
  partial: { ar: 'مفتوح جزئياً', en: 'Partially open', emoji: '🟠', color: '#f97316' },
  closed: { ar: 'مغلق', en: 'Closed', emoji: '🔴', color: '#dc2626' },
  unknown: { ar: 'غير معروف', en: 'Unknown', emoji: '⚪', color: '#94a3b8' },
};
const STALE_MS = 72 * 3600_000; // a status older than 3 days is shown as "not updated"

function bstate() {
  const svc = (store.state.svc ||= {});
  svc.borders ||= {};
  svc.borderSugg ||= [];
  svc.borderNews ??= true;
  return svc;
}
export function publicBorders(now = Date.now()) {
  const b = bstate().borders;
  return CROSSINGS.map((c) => {
    const s = b[c.id];
    // Known imported suggestions confused a northern namesake with Tanf,
    // freight suspension with total closure, and a retrospective with a new event.
    // Preserve raw history; do not present those exact records as fresh incidents.
    const superseded = s?.st === 'closed' && ({tanf:1795720075860,semalka:1795725174691,rasalain:1795781543427})[c.id] === s.ts;
    const fresh = s && !superseded && now - s.ts < STALE_MS;
    return { id: c.id, country: c.country, country_ar: COUNTRIES[c.country].ar, country_en: COUNTRIES[c.country].en,
      name_ar: c.ar, other_ar: c.other, name_en: c.en, lat: c.lat, lon: c.lon,
      status: fresh ? s.st : 'unknown', note: fresh ? s.note || '' : '', ts: s?.ts || null, guidance: BORDER_GUIDANCE[c.id] || null, recordedStatus: superseded ? s.st : null, statusIssue: superseded ? 'unsupported-scope-or-event' : null };
  });
}
const emit = () => store.emit?.('borders', publicBorders());
export function setBorder(id, st, note, by) {
  const c = byId(id); if (!c || !BORDER_STATUS[st]) return null;
  const b = bstate().borders;
  b[id] = { st, note: String(note || '').slice(0, 300), ts: Date.now(), by: by || 0 };
  save(); emit();
  return b[id];
}
export function mergeBordersFromBackup(o) {
  const ob = o?.svc?.borders; if (!ob) return;
  const b = bstate().borders;
  for (const [k, v] of Object.entries(ob)) if (!b[k] || (v.ts || 0) > (b[k].ts || 0)) b[k] = v;
}
export function borderChannelText(id) {
  const c = byId(id); const s = bstate().borders[id]; if (!c || !s) return '';
  const S = BORDER_STATUS[s.st];
  return `🛂 <b>معبر ${esc(c.ar)}</b> ${COUNTRIES[c.country].flag} (${esc(c.other)} — ${esc(COUNTRIES[c.country].ar)})\n\n`
    + `الحالة: ${S.emoji} <b>${esc(S.ar)}</b>${s.note ? `\n<blockquote>${esc(s.note)}</blockquote>` : ''}\n\n<i>${esc(when(s.ts))}</i>`;
}
async function postToChannel(api, id) {
  if (!config.channel) return null;
  const c = byId(id); const s = bstate().borders[id];
  if (!c || !s) return null;
  const kb = new InlineKeyboard().url('🛂 حالة كل المعابر', `${siteUrl()}/ar/#borders`);
  const png = await renderBorderPng({ ...c, country_ar: COUNTRIES[c.country].ar }, BORDER_STATUS[s.st], { timestamp: s.ts });
  return api.sendPhoto(config.channel, new InputFile(png, `red-alert-syria-crossing-${id}.png`), {
    caption: borderChannelText(id), parse_mode: 'HTML', reply_markup: kb,
  });
}

// ---------------------------------------------------------------- news monitor suggestions
const ST_WORDS = [
  ['closed', ['اغلاق', 'اغلق', 'مغلق', 'اقفال', 'ايقاف حركه', 'توقف حركه', 'توقف العمل', 'تعليق العمل', 'تعليق الحركه', 'اغلاق معبر', 'closed', 'closure']],
  ['busy', ['ازدحام', 'زحمه', 'طوابير', 'انتظار طويل', 'اكتظاظ']],
  ['partial', ['جزئي', 'للمغادرين فقط', 'للقادمين فقط', 'باتجاه واحد', 'للشاحنات فقط', 'للمسافرين فقط']],
  ['open', ['افتتاح', 'اعاده فتح', 'اعاده افتتاح', 'استئناف', 'عوده الحركه', 'فتح معبر', 'مفتوح', 'reopen']],
];
// The approval card carries only one unconditional status. Decline ambiguous,
// future, negated or scoped reports rather than discard their meaning on approval.
const BORDER_UNSUPPORTED = /(?:^| )و?(?:لا|لم|لن|ليس|ليست|غير|نفي|نفت|ينفي|نفيا|اشاعه|شايعه|سيتم|سيغلق|سيفتح|سيعاد|ستغلق|ستفتح|سوف|غدا|لاحقا|قريبا|اعتبارا|ابتداء|مرتقب|مقرر|المقرر|متوقع|المتوقع|مخطط|اذا|حالما|سابقا|سابق|امس|فقط|حصرا|باستثناء|باستثناءات|عدا|جزيي|جزييا|للمغادرين|للقادمين|للمسافرين|للشاحنات|للبضايع|للسيارات|للمشاه|المسافرين|الشاحنات|البضايع|الركاب|المغادرين|القادمين|دخول|خروج|الدخول|الخروج|باتجاه|اتجاه|واحد|الساعه|ساعات|ساعه)(?: |$)/;
const hasPhrase = (text, phrase) => [` ${phrase} `, ` و${phrase} `].some((p) => (` ${text} `).includes(p));
function crossingMentions(text, qualified = false) {
  return CROSSINGS.filter((c) => [...new Set([c.ar, c.other, ...c.kw])].some((k) => {
    const name = N(k).replace(/^معبر /, '');
    return name.length >= 3 && (qualified
      ? ['معبر ', 'منفذ ', 'معبري ', 'المعبر '].some((pre) => hasPhrase(text, N(pre + name)))
      : hasPhrase(text, name));
  }));
}
/** A conservative single-crossing suggestion only, never an automatic update. */
export function matchBorderNews(text) {
  const raw = String(text || '');
  const whole = N(raw);
  const mentions = crossingMentions(whole);
  if (mentions.length !== 1 || BORDER_UNSUPPORTED.test(whole)) return null;
  const hit = mentions[0];
  const statuses = new Set();
  // Split before Arabic normalization removes sentence boundaries. Bare newline
  // continuations are deliberately not joined: absent a status, no suggestion.
  for (const part of raw.split(/[.!?؟؛;،,\n\r]+/u)) {
    const clause = N(part);
    if (!crossingMentions(clause, true).some((c) => c.id === hit.id)) continue;
    if (/ابواب مغلق|باب مغلق/.test(clause)) return null;
    for (const [st, words] of ST_WORDS) {
      if (words.some((w) => hasPhrase(clause, N(w)))) statuses.add(st);
    }
  }
  // partial has no supported direction/passenger/freight payload in this card.
  if (statuses.size !== 1 || statuses.has('partial')) return null;
  return { id: hit.id, st: [...statuses][0] };
}

const R = { H: null };
export function onBorderNews(it) {
  const s = bstate();
  if (!s.borderNews) return false;
  const m = matchBorderNews(it.text || '');
  if (!m) return false;
  const h = crypto.createHash('sha1').update(N(it.text).slice(0, 300)).digest('base64').slice(0, 12);
  if (s.borderSugg.some((x) => x.h === h)) return true;
  const sg = { id: rid(), h, cid: m.id, st: m.st, text: String(it.text).slice(0, 600), src: it.src?.name || '', ts: Date.now() };
  s.borderSugg.push(sg);
  s.borderSugg = s.borderSugg.filter((x) => Date.now() - x.ts < 3 * 86400_000).slice(-30);
  save();
  sendSuggestion(sg).catch(() => {});
  return true;
}
const whenL = (t, en) => new Intl.DateTimeFormat(en ? 'en-GB' : 'ar-SY', { timeZone: config.timezone, weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(t));
const cName = (c, en) => (en ? c.en || c.ar : c.ar);
const sName = (S, en) => (en ? S.en : S.ar);
const suggKb = (sg, en) => new InlineKeyboard()
  .text(en ? '✅ Approve on the website' : '✅ اعتمد على الموقع', `bs:s:${sg.id}`).row()
  .text(en ? '📢 Website + channel' : '📢 الموقع + القناة', `bs:c:${sg.id}`).row()
  .text(en ? '🔁 Change status' : '🔁 غيّر الحالة', `bs:e:${sg.id}`).text(en ? '❌ Ignore' : '❌ تجاهل', `bs:x:${sg.id}`).row()
  .text(en ? '🏠 Main menu' : '🏠 القائمة الرئيسية', 'home');
function suggText(sg, en) {
  const c = byId(sg.cid); const S = BORDER_STATUS[sg.st];
  if (en) return `🛂 <b>Crossing update from the monitor</b> — awaiting your decision\n\nCrossing: <b>${esc(cName(c, true))}</b> ${COUNTRIES[c.country].flag}\nSuggested status: ${S.emoji} <b>${esc(S.en)}</b>\n\n<blockquote>${esc(sg.text.slice(0, 500))}</blockquote>\n<i>Source (for review only): ${esc(sg.src)}</i>`;
  return `🛂 <b>تحديث معبر من الرصد</b> — بانتظار قرارك\n\nالمعبر: <b>${esc(c.ar)}</b> ${COUNTRIES[c.country].flag}\nالحالة المقترحة: ${S.emoji} <b>${esc(S.ar)}</b>\n\n<blockquote>${esc(sg.text.slice(0, 500))}</blockquote>\n<i>المصدر (للمراجعة فقط): ${esc(sg.src)}</i>`;
}
async function sendSuggestion(sg) {
  const api = R.H?.apis().admin; if (!api) return;
  sg.cards = [];
  for (const uid of new Set(config.ownerIds)) {
    const en = store.userLang?.(uid) === 'en';
    try { const m = await api.sendMessage(uid, suggText(sg, en), { parse_mode: 'HTML', reply_markup: suggKb(sg, en), _keep: 'c' }); sg.cards.push([uid, m.message_id]); } catch { /* */ }
  }
  save();
}

// ---------------------------------------------------------------- publishing bot
const pend = new Map(); // uid -> { id, st }
export function registerBorderTools(bot, h) {
  R.H = h;
  (store.mergeHooks ||= []).push(mergeBordersFromBackup);
  const E = (ctx) => h.langOf?.(ctx) === 'en';
  const T = (ctx, ar, en) => (E(ctx) ? en : ar);
  const only = async (ctx, fn) => { if (!h.staff(ctx)) return ctx.answerCallbackQuery().catch(() => {}); return fn(); };
  const listText = (ctx) => {
    const en = E(ctx); const pb = publicBorders();
    const lines = Object.entries(COUNTRIES).map(([k, co]) => `${co.flag} <b>${en ? co.en : co.ar}</b>\n${pb.filter((x) => x.country === k).map((x) => `${BORDER_STATUS[x.status].emoji} ${esc(en ? x.name_en || x.name_ar : x.name_ar)}${x.status !== 'unknown' ? ` — ${esc(sName(BORDER_STATUS[x.status], en))}` : ''}`).join('\n')}`);
    return en
      ? `🛂 <b>Border crossings</b>\n\nPick a crossing to update its status. Updates appear on the website instantly, and you can post them to the channel too.\nA status not updated for 3 days goes back to “Unknown”.\n\n${lines.join('\n\n')}`
      : `🛂 <b>المعابر الحدودية</b>\n\nاختار المعبر لتحدّث حالته. التحديث بيظهر على الموقع فوراً، وفيك تنشره بالقناة كمان.\nالحالة اللي ما بتتحدّث 3 أيام بترجع «غير معروف».\n\n${lines.join('\n\n')}`;
  };
  const listKb = (ctx) => {
    const en = E(ctx); const kb = new InlineKeyboard();
    for (const k of Object.keys(COUNTRIES)) {
      const cs = CROSSINGS.filter((c) => c.country === k);
      cs.forEach((c, i) => { kb.text(`${COUNTRIES[k].flag} ${cName(c, en)}`, `bd:c:${c.id}`); if (i % 2 === 1) kb.row(); });
      if (cs.length % 2) kb.row();
    }
    if (h.owner(ctx)) kb.text(bstate().borderNews ? T(ctx, '⏸ إيقاف الالتقاط من الرصد', '⏸ Stop picking up from the monitor') : T(ctx, '▶️ تشغيل الالتقاط من الرصد', '▶️ Pick up from the monitor'), 'bd:news').row();
    return kb.url(T(ctx, '🌐 الصفحة على الموقع', '🌐 Page on the website'), `${siteUrl()}/${en ? 'en' : 'ar'}/#borders`).row().text(T(ctx, '🏠 القائمة', '🏠 Menu'), 'home');
  };
  const stKb = (ctx, id) => {
    const en = E(ctx); const kb = new InlineKeyboard();
    ['open', 'busy', 'partial', 'closed'].forEach((s, i) => { kb.text(`${BORDER_STATUS[s].emoji} ${sName(BORDER_STATUS[s], en)}`, `bd:s:${id}:${s}`); if (i % 2) kb.row(); });
    return kb.text(T(ctx, '⚪ مسح الحالة', '⚪ Clear status'), `bd:s:${id}:unknown`).row().text(T(ctx, '↩️ رجوع', '↩️ Back'), 'bd');
  };
  const doneKb = (ctx, id) => new InlineKeyboard().text(T(ctx, '📢 انشر بالقناة', '📢 Post to the channel'), `bd:p:${id}`).row().text(T(ctx, '✏️ أضف/عدّل ملاحظة', '✏️ Add/edit a note'), `bd:n:${id}`).row().text(T(ctx, '↩️ كل المعابر', '↩️ All crossings'), 'bd').text(T(ctx, '🏠 القائمة', '🏠 Menu'), 'home');
  const curText = (ctx, id, extra = '') => {
    const en = E(ctx); const c = byId(id); const s = bstate().borders[id];
    const S = BORDER_STATUS[s?.st || 'unknown'];
    if (en) return `🛂 <b>${esc(cName(c, true))} crossing</b> ${COUNTRIES[c.country].flag}\n\nCurrent status: ${S.emoji} <b>${esc(S.en)}</b>${s?.note ? `\nNote: ${esc(s.note)}` : ''}${s?.ts ? `\n<i>Last update: ${esc(whenL(s.ts, true))}</i>` : ''}${extra}`;
    return `🛂 <b>معبر ${esc(c.ar)}</b> ${COUNTRIES[c.country].flag} — ${esc(c.other)}\n\nالحالة الحالية: ${S.emoji} <b>${esc(S.ar)}</b>${s?.note ? `\nملاحظة: ${esc(s.note)}` : ''}${s?.ts ? `\n<i>آخر تحديث: ${esc(when(s.ts))}</i>` : ''}${extra}`;
  };
  bot.on('callback_query:data', async (ctx, next) => { if (!/^bd:n:/.test(ctx.callbackQuery.data)) pend.delete(ctx.from?.id); return next(); });
  bot.callbackQuery('bd', (ctx) => only(ctx, async () => { await ctx.answerCallbackQuery().catch(() => {}); await h.show(ctx, listText(ctx), listKb(ctx)); }));
  bot.callbackQuery('bd:news', (ctx) => only(ctx, async () => {
    if (!h.owner(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const s = bstate(); s.borderNews = !s.borderNews; save();
    await ctx.answerCallbackQuery().catch(() => {}); await h.show(ctx, listText(ctx), listKb(ctx));
  }));
  bot.callbackQuery(/^bd:c:(\w+)$/, (ctx) => only(ctx, async () => {
    await ctx.answerCallbackQuery().catch(() => {});
    const id = ctx.match[1]; if (!byId(id)) return;
    await h.show(ctx, curText(ctx, id, T(ctx, '\n\nاختار الحالة الجديدة 👇', '\n\nPick the new status 👇')), stKb(ctx, id));
  }));
  bot.callbackQuery(/^bd:s:(\w+):(\w+)$/, (ctx) => only(ctx, async () => {
    const [, id, st] = ctx.match;
    if (!setBorder(id, st, '', ctx.from.id)) return ctx.answerCallbackQuery().catch(() => {});
    await ctx.answerCallbackQuery({ text: '✅' }).catch(() => {});
    await h.show(ctx, curText(ctx, id, T(ctx, '\n\n✅ انحفظت على الموقع.', '\n\n✅ Saved on the website.')), doneKb(ctx, id));
  }));
  bot.callbackQuery(/^bd:n:(\w+)$/, (ctx) => only(ctx, async () => {
    await ctx.answerCallbackQuery().catch(() => {});
    const id = ctx.match[1]; if (!bstate().borders[id]) return;
    pend.set(ctx.from.id, { id, exp: Date.now() + 10 * 60_000 });
    await h.show(ctx, curText(ctx, id, T(ctx, '\n\n✏️ اكتب الملاحظة برسالة (مثلاً: «ازدحام كبير باتجاه لبنان، الانتظار حوالي 3 ساعات»).', '\n\n✏️ Send the note as a message (e.g. “Heavy traffic towards Lebanon, about a 3-hour wait”).')), new InlineKeyboard().text(T(ctx, '↩️ رجوع', '↩️ Back'), `bd:c:${id}`));
  }));
  bot.callbackQuery(/^bd:p:(\w+)$/, (ctx) => only(ctx, async () => {
    const id = ctx.match[1]; const s = bstate().borders[id];
    if (!s) return ctx.answerCallbackQuery().catch(() => {});
    if (s.posted && Date.now() - s.posted < 60_000) return ctx.answerCallbackQuery({ text: T(ctx, '✅ منشور', '✅ Already posted') }).catch(() => {});
    try { await postToChannel(ctx.api, id); s.posted = Date.now(); save(); } catch (e) { return ctx.answerCallbackQuery({ text: '⚠️ ' + String(e.description || e.message).slice(0, 80), show_alert: true }).catch(() => {}); }
    await ctx.answerCallbackQuery({ text: T(ctx, '📢 انتشر بالقناة', '📢 Posted to the channel') }).catch(() => {});
    await h.show(ctx, curText(ctx, id, T(ctx, '\n\n📢 انتشر بالقناة.', '\n\n📢 Posted to the channel.')), doneKb(ctx, id));
  }));
  bot.on('message:text', async (ctx, next) => {
    const p = pend.get(ctx.from?.id);
    if (!p || p.exp < Date.now() || ctx.message.text.startsWith('/') || !h.staff(ctx)) return next();
    pend.delete(ctx.from.id);
    const s = bstate().borders[p.id];
    setBorder(p.id, s?.st || 'open', ctx.message.text.trim(), ctx.from.id);
    try { await ctx.deleteMessage(); } catch { /* */ }
    await h.show(ctx, curText(ctx, p.id, T(ctx, '\n\n✅ انحفظت الملاحظة.', '\n\n✅ Note saved.')), doneKb(ctx, p.id));
  });
  // owner: suggestions from the news monitor
  bot.callbackQuery(/^bs:(s|c|e|x):(\w+)$/, (ctx) => only(ctx, async () => {
    const [, act, id] = ctx.match;
    const s = bstate(); const sg = s.borderSugg.find((x) => x.id === id);
    if (!sg) return ctx.answerCallbackQuery({ text: T(ctx, 'انتهت صلاحية الاقتراح', 'This suggestion has expired') }).catch(() => {});
    const close = async () => { for (const [c, m] of sg.cards || []) { try { await ctx.api.deleteMessage(c, m); } catch { /* */ } } sg.cards = []; save(); };
    if (act === 'x') { await ctx.answerCallbackQuery({ text: '✖️' }).catch(() => {}); return close(); }
    if (act === 'e') { await ctx.answerCallbackQuery().catch(() => {}); return h.show(ctx, curText(ctx, sg.cid, T(ctx, '\n\nاختار الحالة الصحيحة 👇', '\n\nPick the correct status 👇')), stKb(ctx, sg.cid)); }
    setBorder(sg.cid, sg.st, '', ctx.from.id);
    if (act === 'c') { try { await postToChannel(ctx.api, sg.cid); } catch { /* */ } }
    await ctx.answerCallbackQuery({ text: '✅' }).catch(() => {});
    await close();
  }));
}
export const _test = { matchBorderNews, publicBorders, setBorder, postToChannel };
