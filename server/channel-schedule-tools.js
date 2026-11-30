import fs from 'node:fs';
import { InlineKeyboard } from 'grammy';
import { store } from './store.js';
import { config } from './config.js';
import { SCHEDULE_SLOTS, slotByKey, scheduleState, buildScheduleStatus, claimAndSend, damascusClock } from './channel-schedule.js';

// Admin-bot section «📅 منشورات القناة المجدولة» (owner order 2026-11-30,
// design approved by صادق): the intake + control surface for the scheduled
// channel posts whose sole publisher is channel-schedule.js. Here the
// daily texts for the two intake slots are set (one pending text each,
// consumed by publishing), slots are enabled/disabled, today's state is
// visible, and a one-off monitored test post can be fired per slot.
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const en = (ctx, h) => h.langOf(ctx) === 'en';
const say = (ctx, h, ar, english) => en(ctx, h) ? english : ar;
const uidOf = (ctx) => String(ctx.from?.id || '');
let versesCache = null;
function verses() {
  if (!versesCache) { try { versesCache = JSON.parse(fs.readFileSync(new URL('../data/verses.json', import.meta.url), 'utf8')); } catch { versesCache = []; } }
  return versesCache;
}
async function answer(ctx, text = '') { try { await ctx.answerCallbackQuery(text ? { text: String(text).slice(0, 190) } : undefined); } catch { /* stale callback */ } }
const persist = () => store.persist();

function todayMark(rec) {
  if (!rec) return '—';
  if (rec.status === 'sent') return `✅ نُشر (#${rec.messageId})`;
  if (rec.status === 'uncertain') return '⚠️ غير مؤكد — يحتاج مراجعة';
  if (rec.status === 'skipped-no-text') return '⏭️ تُخطّي (لا نص)';
  if (rec.status === 'claimed') return '⏳ يُنشر الآن';
  return rec.status;
}

function menuText(ctx, h) {
  const st = buildScheduleStatus(store, verses());
  const lines = st.slots.map((s) => `${s.enabled ? '🟢' : '🔴'} <b>${esc(s.labelAr)}</b> — ${s.time}\n   اليوم: ${todayMark(s.today)}${s.kind === 'intake' ? `\n   نص معلّق: ${s.pending ? '✔ مضبوط' : '✘ غير مضبوط'}` : ''}`);
  return `${say(ctx, h, '<b>📅 منشورات القناة المجدولة</b>', '<b>📅 Scheduled channel posts</b>')}\n${say(ctx, h, 'بتوقيت دمشق — الناشر الوحيد هو نظام الجدولة نفسه.', 'Damascus time — the scheduler is the sole publisher.')}\n\n${lines.join('\n')}\n\n${say(ctx, h, `قائمة الآيات: ${st.verseCount} آية · اعتمادها: ${st.versesApproved ? '✔ معتمدة' : '✘ بانتظار الاعتماد'}`, `Verse list: ${st.verseCount} · approved: ${st.versesApproved ? 'yes' : 'no'}`)}`;
}
function menuKb(ctx, h) {
  const kb = new InlineKeyboard();
  for (const s of SCHEDULE_SLOTS) kb.text(`${s.labelAr} · ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`, `csch:slot:${s.key}`).row();
  return kb.text(say(ctx, h, '🔄 تحديث', '🔄 Refresh'), 'csch').text(say(ctx, h, '↩️ القائمة الرئيسية', '↩️ Main menu'), 'home');
}
async function showMenu(ctx, h) { return h.show(ctx, menuText(ctx, h), menuKb(ctx, h)); }

function slotText(ctx, h, key) {
  const st = buildScheduleStatus(store, verses());
  const s = st.slots.find((x) => x.key === key);
  if (!s) return null;
  const parts = [
    `<b>${esc(s.labelAr)}</b> — ${s.time} ${say(ctx, h, 'بتوقيت دمشق', 'Damascus')}`,
    `${say(ctx, h, 'الحالة', 'State')}: ${s.enabled ? say(ctx, h, '🟢 مفعّلة', '🟢 Enabled') : say(ctx, h, '🔴 موقوفة', '🔴 Disabled')}`,
    `${say(ctx, h, 'اليوم', 'Today')}: ${todayMark(s.today)}`,
  ];
  if (s.kind === 'intake') parts.push(`${say(ctx, h, 'النص المعلّق للوقوع القادم', 'Pending text for the next occurrence')}:\n${s.pending ? esc(s.pending) : say(ctx, h, '(غير مضبوط — ستُتخطى الخانة مع إشعار)', '(not set — the slot will be skipped with a notice)')}`);
  if (s.kind === 'verse') parts.push(`${say(ctx, h, 'قائمة الآيات', 'Verse list')}: ${st.verseCount} · ${st.versesApproved ? say(ctx, h, 'معتمدة', 'approved') : say(ctx, h, 'بانتظار الاعتماد — التفعيل هنا يعني اعتماد القائمة', 'awaiting approval — enabling here approves the list')}`);
  if (s.kind === 'jobs') parts.push(say(ctx, h, 'النص يُبنى لحظة النشر من قالبين معتمدين حسب عدد الإعلانات النشطة فعلياً.', 'The text is built at fire time from the two approved templates by the real active-listing count.'));
  return parts.join('\n');
}
function slotKb(ctx, h, key) {
  const s = scheduleState(store);
  const slot = slotByKey(key);
  const kb = new InlineKeyboard();
  kb.text(s.enabled[key] ? say(ctx, h, '⏸️ إيقاف الخانة', '⏸️ Disable slot') : say(ctx, h, '▶️ تفعيل الخانة', '▶️ Enable slot'), `csch:tgl:${key}`).row();
  if (slot?.kind === 'intake') kb.text(say(ctx, h, '✍️ ضبط نص الوقوع القادم', '✍️ Set next text'), `csch:set:${key}`).row();
  kb.text(say(ctx, h, '🧪 إرسال تجريبي الآن', '🧪 Test-send now'), `csch:test:${key}`).row();
  return kb.text(say(ctx, h, '↩️ كل الخانات', '↩️ All slots'), 'csch');
}
async function showSlot(ctx, h, key) {
  const text = slotText(ctx, h, key);
  if (!text) return showMenu(ctx, h);
  return h.show(ctx, text, slotKb(ctx, h, key));
}

export function registerChannelScheduleTools(bot, h) {
  bot.callbackQuery('csch', async (ctx) => { if (!h.owner(ctx)) return answer(ctx); await answer(ctx); return showMenu(ctx, h); });
  bot.callbackQuery(/^csch:slot:([\w-]+)$/, async (ctx) => { if (!h.owner(ctx)) return answer(ctx); await answer(ctx); return showSlot(ctx, h, ctx.match[1]); });
  bot.callbackQuery(/^csch:tgl:([\w-]+)$/, async (ctx) => {
    if (!h.owner(ctx)) return answer(ctx);
    const key = ctx.match[1]; const slot = slotByKey(key); if (!slot) return answer(ctx);
    const s = scheduleState(store);
    const turningOn = !s.enabled[key];
    if (turningOn && slot.kind === 'verse') s.versesApproved = true; // enabling the verse slot IS the list approval act
    s.enabled[key] = turningOn;
    persist();
    await answer(ctx, turningOn ? say(ctx, h, 'فُعّلت الخانة', 'Slot enabled') : say(ctx, h, 'أُوقفت الخانة', 'Slot disabled'));
    return showSlot(ctx, h, key);
  });
  bot.callbackQuery(/^csch:set:([\w-]+)$/, async (ctx) => {
    if (!h.owner(ctx)) return answer(ctx);
    const key = ctx.match[1]; const slot = slotByKey(key); if (!slot || slot.kind !== 'intake') return answer(ctx);
    const s = scheduleState(store);
    s.inputs[uidOf(ctx)] = { mode: 'set', slot: key, at: Date.now() };
    persist();
    await answer(ctx);
    return h.show(ctx, say(ctx, h, `<b>✍️ نص «${esc(slot.labelAr)}»</b>\n\nأرسل النص الآن — سيظهر للمعاينة قبل الحفظ، ويُستهلك عند أول نشر.`, `<b>✍️ Text for “${esc(slot.labelEn)}”</b>\n\nSend the text now — it will be previewed before saving and consumed by the first publish.`), new InlineKeyboard().text(say(ctx, h, '✖ إلغاء', '✖ Cancel'), `csch:slot:${key}`));
  });
  bot.callbackQuery(/^csch:test:([\w-]+)$/, async (ctx) => {
    if (!h.owner(ctx)) return answer(ctx);
    const key = ctx.match[1]; const slot = slotByKey(key); if (!slot) return answer(ctx);
    const s = scheduleState(store);
    s.inputs[uidOf(ctx)] = { mode: 'test', slot: key, at: Date.now() };
    persist();
    await answer(ctx);
    return h.show(ctx, say(ctx, h, `<b>🧪 إرسال تجريبي — «${esc(slot.labelAr)}»</b>\n\nأرسل نص التجربة الآن — سيظهر للمعاينة، ثم يُنشر فوراً في القناة كمنشور حقيقي مراقب (مرة واحدة باليوم لكل خانة، ولا يمسّ النص المعلّق ولا موعد الخانة).`, `<b>🧪 Test send — “${esc(slot.labelEn)}”</b>\n\nSend the test text now — after preview it posts to the channel immediately as a real monitored post (once a day per slot; the pending text and the schedule are untouched).`), new InlineKeyboard().text(say(ctx, h, '✖ إلغاء', '✖ Cancel'), `csch:slot:${key}`));
  });
  bot.callbackQuery(/^csch:(setok|testok)$/, async (ctx) => {
    if (!h.owner(ctx)) return answer(ctx);
    const s = scheduleState(store);
    const input = s.inputs[uidOf(ctx)];
    if (!input?.candidate) { await answer(ctx); return showMenu(ctx, h); }
    const slot = slotByKey(input.slot);
    if (ctx.match[1] === 'setok' && input.mode === 'set') {
      s.pending[input.slot] = input.candidate;
      delete s.inputs[uidOf(ctx)]; persist();
      await answer(ctx, say(ctx, h, 'حُفظ النص المعلّق', 'Pending text saved'));
      return showSlot(ctx, h, input.slot);
    }
    if (ctx.match[1] === 'testok' && input.mode === 'test') {
      const text = input.candidate;
      delete s.inputs[uidOf(ctx)]; persist();
      await answer(ctx, say(ctx, h, 'جارٍ الإرسال التجريبي…', 'Sending the test post…'));
      const date = damascusClock().date;
      const key = `${input.slot}:test`;
      if (s.days[date]?.[key]) return h.show(ctx, say(ctx, h, 'أُرسل تجريبي لهذه الخانة اليوم بالفعل.', 'A test post for this slot was already sent today.'), slotKb(ctx, h, input.slot));
      const sent = await claimAndSend({ store, api: bot.api, channel: config.channel }, date, key, text, { test: true });
      return h.show(ctx, `${say(ctx, h, sent ? '✅ نُشر المنشور التجريبي في القناة.' : '⚠️ لم يُؤكَّد إرسال المنشور التجريبي — راجع سجل الخانة.', sent ? '✅ The test post is on the channel.' : '⚠️ The test send was not confirmed — check the slot record.')}\n\n${esc(text)}`, slotKb(ctx, h, input.slot));
    }
    await answer(ctx); return showMenu(ctx, h);
  });

  bot.on('message:text', async (ctx, next) => {
    if (!h.owner(ctx) || ctx.chat?.type !== 'private') return next();
    const s = scheduleState(store);
    const input = s.inputs[uidOf(ctx)];
    if (!input || Date.now() - Number(input.at || 0) > 30 * 60_000) { if (input) { delete s.inputs[uidOf(ctx)]; persist(); } return next(); }
    const raw = String(ctx.message.text || '').trim();
    if (!raw || raw.startsWith('/')) return next();
    input.candidate = raw.slice(0, 3500);
    input.at = Date.now();
    persist();
    const slot = slotByKey(input.slot);
    const kb = new InlineKeyboard()
      .text(input.mode === 'set' ? say(ctx, h, '✔ حفظ النص المعلّق', '✔ Save pending text') : say(ctx, h, '✔ نشر التجريبي الآن', '✔ Post the test now'), `csch:${input.mode === 'set' ? 'setok' : 'testok'}`)
      .text(say(ctx, h, '✖ إلغاء', '✖ Cancel'), `csch:slot:${input.slot}`);
    return h.show(ctx, `${say(ctx, h, '<b>معاينة</b>', '<b>Preview</b>')} — ${esc(slot?.labelAr || '')}\n\n${esc(input.candidate)}`, kb);
  });
}
