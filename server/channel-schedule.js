// Channel post scheduling (owner order 2026-11-30, design approved by صادق
// the same night — CHANNEL-SCHEDULE-DESIGN.md). This module is the SOLE
// publisher of the daily scheduled channel posts; it runs inside the one
// server process, next to the Fajr reminder (slot 4, which stays in
// fajr-reminder.js). Delivery doctrine matches the rest of the project:
// a durable claim is persisted AND backup-confirmed BEFORE any send, an
// ambiguous outcome is recorded 'uncertain' and never auto-resent, and a
// slot with no content is skipped with a notice — content is never invented.
import { DEFAULT_PUBLIC_URL } from './config.js';
export const SCHEDULE_ZONE = 'Asia/Damascus';
export const CATCH_UP_MIN = 60;

export const SCHEDULE_SLOTS = Object.freeze([
  { key: 'map-intro', hour: 11, minute: 0, kind: 'intake', labelAr: 'تعريف بالخريطة ودعوة للمشاركة', labelEn: 'Map introduction & participation invite' },
  { key: 'feature', hour: 15, minute: 0, kind: 'intake', labelAr: 'شرح ميزة في الخريطة', labelEn: 'Map feature explainer' },
  { key: 'jobs', hour: 19, minute: 0, kind: 'jobs', labelAr: 'قسم الوظائف والخدمات', labelEn: 'Jobs & services section' },
  { key: 'verse', hour: 21, minute: 30, kind: 'verse', labelAr: 'آية قرآنية', labelEn: 'Quranic verse' },
]);
export const slotByKey = (key) => SCHEDULE_SLOTS.find((s) => s.key === key) || null;

const SITE_AR = `${DEFAULT_PUBLIC_URL}/ar`;
// Slot 3 templates (design §و). The "active" variant may only run when the
// live count is real; the "empty" variant never promises vacancies. Both
// texts stay DISABLED (slot default off) until صادق approves them verbatim.
export const jobsPostText = (activeCount) => activeCount > 0
  ? `🗂️ قسم الوظائف والخدمات على موقع Red Alert Syria:\nتصفّح الإعلانات النشطة الآن (${activeCount})، أو أضف إعلانك — شاغر، طلب عمل، أو خدمة محلية — ليصل إلى أهل منطقتك.\n${SITE_AR}/#jobs`
  : `🗂️ تعرّف على قسم الوظائف والخدمات في موقعنا:\nمساحة لأهل سوريا لنشر الشواغر وطلبات العمل والخدمات المحلية وتصفّحها.\nعندك شاغر أو خدمة؟ أضف إعلانك من القسم مباشرة.\n${SITE_AR}/#jobs`;

export function damascusClock(now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: SCHEDULE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export function scheduleState(store) {
  const svc = (store.state.svc ||= {});
  const s = (svc.channelSchedule ||= { v: 1, enabled: {}, pending: {}, days: {}, verseIndex: 0, versesApproved: false, inputs: {} });
  s.enabled ||= {}; s.pending ||= {}; s.days ||= {}; s.inputs ||= {};
  // Slots 3 (jobs) and 5 (verse) start OFF: they activate only on صادق's
  // approval of the exact texts / the verse list. Slots 1–2 start ON.
  for (const slot of SCHEDULE_SLOTS) if (s.enabled[slot.key] === undefined) s.enabled[slot.key] = slot.kind === 'intake';
  return s;
}

const saveState = async (store) => { store.persist(); if (!await store.flushBackup(true)) throw Error('schedule durable backup not confirmed'); };

// One-shot seed (owner decision 2026-11-30 via صادق): today's 15:00
// feature-slot text, entered into the schedule store VERBATIM by the
// owner's order — the bot-section intake needs a Telegram session, so
// the owner directed ناشر to place this one text from the code side.
// Idempotent and date-pinned: it sets the pending text only on the
// named Damascus date and only while the slot has no pending text; the
// engine then consumes it at 15:00 exactly like a bot-entered text.
export const FEATURE_TEXT_2026_11_30 = '📍 جرّبت تكبس على أي دبوس بالخريطة؟ كل دبوس هو خبر كامل: شو صار، وين، إيمتى، ومن أي مصدر موثّق — وبتقدر تتنقل بين المحافظات وتشوف بس أخبار منطقتك. جرّبها هلأ: ' + SITE_AR + '/ أي ميزة بالخريطة بتستعملها أكتر؟';
export async function seedFeatureText20261130Once(store, { date = '2026-11-30', text = FEATURE_TEXT_2026_11_30, nowMs = Date.now() } = {}) {
  const key = 'seed-feature-text-2026-11-30';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  if (s.pending.feature) return { skipped: true, reason: 'feature text already set' };
  s.pending.feature = text;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slot: 'feature', chars: text.length } };
  await saveState(store);
  return { ok: true, slot: 'feature', chars: text.length };
}

// One-shot seed (owner decision 2026-12-01 via صادق): today's 11:00
// map-intro text, verbatim, on the production 3lls domain — same
// mechanism as the 2026-11-30 feature seed above.
export const MAP_INTRO_TEXT_2026_12_01 = '🗺️ نهارك بيبدأ من هون: خريطة Red Alert Syria بترصد أخبار سوريا أول بأول وبتحط كل خبر بمكانه الصح — شوف شو صاير حواليك قبل ما تسمعه من غيرك. الخريطة: https://red-alert-syria-3lls.onrender.com/ar/ من أي محافظة عم تتابعنا اليوم؟';
export async function seedMapIntroText20261201Once(store, { date = '2026-12-01', text = MAP_INTRO_TEXT_2026_12_01, nowMs = Date.now() } = {}) {
  const key = 'seed-map-intro-text-2026-12-01';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  if (s.pending['map-intro']) return { skipped: true, reason: 'map-intro text already set' };
  s.pending['map-intro'] = text;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slot: 'map-intro', chars: text.length } };
  await saveState(store);
  return { ok: true, slot: 'map-intro', chars: text.length };
}

// Date-pinned verse seed (owner approved the verse-only daily post; text
// supplied verbatim by the verse editorial via the parent). Enables the
// verse slot and sets that day's verse text only; the rotating list stays
// unapproved, so a day without a seed is skipped, never invented.
export const VERSE_2026_12_01 = 'فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ';
// Dec 5 owner-approved promo texts, verbatim (relayed by the parent from the attached files). Seeds set each slot's text
// unconditionally for that Damascus date. The map intro is a late slot at 17:30 (notBefore), taken only if not already posted.
export const FEATURE_TEXT_2026_12_05 = "🔴 Red Alert Syria 🔴\n\n💱 الأسعار على الخريطة\n\nصفحة الأسعار على خريطة Red Alert Syria فيها نشرة اليوم بسعر الدولار واليورو والتركية، مع تاريخ النشرة ووقت آخر تحقق.\n\nافتحها لما تحتاج رقماً سريعاً.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/#prices\n\nالقناة https://t.me/Red_Alert_Syria";
export const JOBS_TEXT_2026_12_05 = "🔴 Red Alert Syria 🔴\n\n💼 وظائف وخدمات\n\nقبل ما تسأل بالمجموعات، ارجع لقسم الوظائف والخدمات على خريطة Red Alert Syria. الإعلانات المنشورة مجمّعة هناك بمكان واحد.\n\nمرّ عليه وشوف إذا في شي يناسبك.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export const MAPINTRO_TEXT_2026_12_05 = "🔴 Red Alert Syria 🔴\n\n🗺️ الخريطة\n\nخريطة Red Alert Syria تعرض كل خبر على مكانه، وتفتح منها تفاصيل الخبر مباشرة. اختر الخبر على الخريطة وشوف مكانه بدل ما تقرأ الاسم بس.\n\nجرّبها وقت ما بدك.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export async function seedPromoTexts20261205Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-05', date = '2026-12-05';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  // a slot skipped for lack of text (map-intro at 11:00) is not taken: clear that record so the late slot can run
  if (s.days[date]?.['map-intro']?.status === 'skipped-no-text') delete s.days[date]['map-intro'];
  const taken = (k) => !!s.days[date]?.[k];
  const slots = [];
  if (!taken('feature')) { s.pending.feature = FEATURE_TEXT_2026_12_05; s.enabled.feature = true; slots.push('feature'); }
  if (!taken('jobs')) { s.pending.jobs = JOBS_TEXT_2026_12_05; s.enabled.jobs = true; slots.push('jobs'); }
  if (!taken('map-intro')) { s.pending['map-intro'] = MAPINTRO_TEXT_2026_12_05; s.enabled['map-intro'] = true; (s.notBefore ||= {})['map-intro'] = { date, minutes: 17 * 60 + 30 }; slots.push('map-intro'); }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots } };
  await saveState(store);
  return { ok: true, slots };
}

// Dec 6 promos, exact texts relayed by the parent from /downloads/promo-2026-12-06-*.txt. Owner approval: WhatsApp "نعم" at 17:47:18
// Beirut Dec 6, replying to the 15:22:49 question about today's promos. Dec 6 only, not a standing waiver. Tags = the feature slot,
// published late right away; jobs = 20:00 Damascus (notBefore), late send allowed until 21:00.
export const FEATURE_TEXT_2026_12_06 = "🔴 Red Alert Syria 🔴\n\n🏷️ شو معنى \"منسوب إلى المصدر\"؟\n\nكل خبر على خريطة Red Alert Syria عليه وسم يبيّن حالته. \"منسوب إلى المصدر\" يعني أن الخبر منقول عن جهة معلنة وليس مؤكداً من طرفنا.\n\nافتح أي خبر على الخريطة وشوف وسمه.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export const JOBS_TEXT_2026_12_06 = "🔴 Red Alert Syria 🔴\n\n💼 فرصة عمل أو خدمة؟\n\nفي قسم للوظائف والخدمات على خريطة Red Alert Syria، وإعلاناته مجمّعة بمكان واحد. افتح القسم وقت ما فضيت وشوف الجديد.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export async function seedPromoTexts20261206Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-06', date = '2026-12-06';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  for (const k of ['feature', 'jobs']) if (s.days[date]?.[k]?.status === 'skipped-no-text') delete s.days[date][k];
  const taken = (k) => !!s.days[date]?.[k];
  const slots = [];
  if (!taken('feature')) { s.pending.feature = FEATURE_TEXT_2026_12_06; s.enabled.feature = true; (s.lateOk ||= {}).feature = date; slots.push('feature'); }
  if (!taken('jobs')) { s.pending.jobs = JOBS_TEXT_2026_12_06; s.enabled.jobs = true; (s.notBefore ||= {}).jobs = { date, minutes: 20 * 60 }; slots.push('jobs'); }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots } };
  await saveState(store);
  return { ok: true, slots };
}

// Dec 7 promos, exact texts relayed by the parent from /downloads/promo-2026-12-07-*.txt (editorial). Owner approval: WhatsApp "نعم"
// 11:20:24 Beirut Dec 7, replying to the 10:50:12 / 11:19:35 question about today's promos. Dec 7 only, not a standing waiver.
// Slot keys are reused as carriers (text is slot-agnostic): map-intro slot = map 13:00, feature slot = jobs 16:30, jobs slot = map 19:30
// (Damascus, notBefore; late send allowed until 21:00).
export const PROMO_MAP_1300_2026_12_07 = "🔴 Red Alert Syria 🔴\n\n📍 كل خبر بمكانه\n\nكل خبر على خريطة Red Alert Syria مربوط بمنطقته ومحافظته. افتح الخريطة وشوف شو نُشر قريب منك.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export const PROMO_JOBS_1630_2026_12_07 = "🔴 Red Alert Syria 🔴\n\n💼 تدوّر على شغل أو خدمة؟\n\nقسم الوظائف والخدمات على خريطة Red Alert Syria يجمع الإعلانات المنشورة بمكان واحد. ادخل عليه وشوف إذا في شي يناسبك.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export const PROMO_MAP_1930_2026_12_07 = "🔴 Red Alert Syria 🔴\n\n🗺️ الأخبار مرتبة على الخريطة\n\nبدل ما تفتش بالقناة عن خبر مرّ عليك، افتح خريطة Red Alert Syria وشوف الأخبار موزعة على أماكنها واختر اللي يهمك.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export async function seedPromoTexts20261207Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-07', date = '2026-12-07';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  const plan = [['map-intro', PROMO_MAP_1300_2026_12_07, 13 * 60], ['feature', PROMO_JOBS_1630_2026_12_07, 16 * 60 + 30], ['jobs', PROMO_MAP_1930_2026_12_07, 19 * 60 + 30]];
  for (const [k] of plan) if (s.days[date]?.[k]?.status === 'skipped-no-text') delete s.days[date][k];
  const slots = [];
  for (const [k, text, minutes] of plan) {
    if (s.days[date]?.[k]) continue;
    s.pending[k] = text; s.enabled[k] = true; (s.notBefore ||= {})[k] = { date, minutes }; slots.push(k);
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots } };
  await saveState(store);
  return { ok: true, slots };
}

// Dec 8 promos: texts written by this agent on the parent's instruction (09:47), same approved shape as Dec 7. Owner approval: WhatsApp "نعم" 09:47:01
// Beirut Dec 8, replying to the 09:46:35 question about today's three promos. Dec 8 only, not a standing waiver.
// Carrier slots: map-intro = map 13:00, jobs = jobs 16:30, feature = features 19:30 (Damascus, notBefore).
export const PROMO_MAP_1300_2026_12_08 = "🔴 Red Alert Syria 🔴\n\n📍 شو صار قريب منك؟\n\nافتح خريطة Red Alert Syria وشوف الأخبار المنشورة على مكانها، حسب منطقتك ومحافظتك.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export const PROMO_JOBS_1630_2026_12_08 = "🔴 Red Alert Syria 🔴\n\n💼 وظائف وخدمات على الخريطة\n\nإذا عندك شغل أو خدمة، أو عم تدوّر على وحدة، شوف قسم الوظائف والخدمات على خريطة Red Alert Syria.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export const PROMO_FEATURE_1930_2026_12_08 = "🔴 Red Alert Syria 🔴\n\n🔎 اختر المحافظة اللي تهمك\n\nعلى خريطة Red Alert Syria فيك تختار المحافظة وتشوف أخبارها لحالها بدل ما تفتش بالقناة.\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria";
export async function seedPromoTexts20261208Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-08', date = '2026-12-08';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  const plan = [['map-intro', PROMO_MAP_1300_2026_12_08, 13 * 60], ['jobs', PROMO_JOBS_1630_2026_12_08, 16 * 60 + 30], ['feature', PROMO_FEATURE_1930_2026_12_08, 19 * 60 + 30]];
  for (const [k] of plan) if (s.days[date]?.[k]?.status === 'skipped-no-text') delete s.days[date][k];
  const slots = [];
  for (const [k, text, minutes] of plan) {
    if (s.days[date]?.[k]) continue;
    s.pending[k] = text; s.enabled[k] = true; (s.notBefore ||= {})[k] = { date, minutes }; slots.push(k);
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots } };
  await saveState(store);
  return { ok: true, slots };
}

// Dec 9 promos: same approved texts as Dec 8. Owner approval: WhatsApp 👍 at 09:50:32 Beirut Dec 9 on the 09:49:06 question about today's three promos. Dec 9 only, not a standing waiver.
// Carrier slots: map-intro (11:00) holds map 13:00; feature (15:00) holds jobs 16:30; jobs (19:00) holds features 19:30. notBefore only delays a slot.
export async function seedPromoTexts20261209Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-09', date = '2026-12-09';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  const plan = [['map-intro', PROMO_MAP_1300_2026_12_08, 13 * 60], ['feature', PROMO_JOBS_1630_2026_12_08, 16 * 60 + 30], ['jobs', PROMO_FEATURE_1930_2026_12_08, 19 * 60 + 30]];
  for (const [k] of plan) if (s.days[date]?.[k]?.status === 'skipped-no-text') delete s.days[date][k];
  const slots = [];
  for (const [k, text, minutes] of plan) {
    if (s.days[date]?.[k]) continue;
    s.pending[k] = text; s.enabled[k] = true; (s.notBefore ||= {})[k] = { date, minutes }; slots.push(k);
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots } };
  await saveState(store);
  return { ok: true, slots };
}

// Dec 11 promos: the exact texts the owner approved (the same three he approved on Dec 8 and 9), relayed by the parent at
// 12:03 Beirut on Dec 11 with today's times: map 15:00, jobs 17:30, features 19:00 Damascus. Carrier slots, because
// notBefore only delays a slot: map-intro (11:00) holds the map text at 15:00, feature (15:00) holds the jobs text at
// 17:30, jobs (19:00) holds the features text at 19:00.
export async function seedPromoTexts20261211Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-11', date = '2026-12-11';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  const plan = [['map-intro', PROMO_MAP_1300_2026_12_08, 15 * 60], ['feature', PROMO_JOBS_1630_2026_12_08, 17 * 60 + 30], ['jobs', PROMO_FEATURE_1930_2026_12_08, 19 * 60]];
  for (const [k] of plan) if (s.days[date]?.[k]?.status === 'skipped-no-text') delete s.days[date][k];
  const slots = [];
  for (const [k, text, minutes] of plan) {
    if (s.days[date]?.[k]) continue;
    s.pending[k] = text; s.enabled[k] = true; (s.notBefore ||= {})[k] = { date, minutes }; slots.push(k);
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots } };
  await saveState(store);
  return { ok: true, slots };
}

// Dec 11 late re-arm: the features text did not send at 19:00 Damascus (no skip notice, the jobs carrier skips silently),
// and the owner's approval covers all three promos for today, so the same approved text is re-armed to send late tonight.
// It clears whatever the day record holds for that carrier, sets the text again and holds it until the current minute.
export async function rearmPromo20261211FeaturesOnce(store, { nowMs = Date.now() } = {}) {
  const key = 'rearm-promo-2026-12-11-features', date = '2026-12-11';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const c = damascusClock(nowMs);
  if (c.date !== date) return { skipped: true, reason: 'not the seeded date' };
  if (c.minutes >= 21 * 60) return { skipped: true, reason: 'window closed' };
  const s = scheduleState(store);
  const prior = s.days[date]?.jobs;
  if (prior?.status === 'sent') return { skipped: true, reason: 'already sent', messageId: prior.messageId };
  if (s.days[date]) delete s.days[date].jobs;
  s.pending.jobs = PROMO_FEATURE_1930_2026_12_08;
  s.enabled.jobs = true;
  (s.notBefore ||= {}).jobs = { date, minutes: c.minutes };
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), prior: prior?.status || null, minutes: c.minutes } };
  await saveState(store);
  return { ok: true, prior: prior?.status || null, minutes: c.minutes };
}

// A text seeded for one date must never fire on a later date: notBefore is date-scoped, so a pending text whose
// not-before date has passed would otherwise sit in the queue and send itself in that slot's next occurrence.
// Runs at every boot; clears only keys whose own seeded date is behind today.
export function expireStalePending(store, { nowMs = Date.now() } = {}) {
  const s = scheduleState(store);
  const today = damascusClock(nowMs).date;
  const cleared = [];
  for (const key of Object.keys(s.notBefore || {})) {
    const nb = s.notBefore[key];
    if (nb?.date && nb.date < today) {
      if (s.pending[key]) { delete s.pending[key]; cleared.push(key); }
      delete s.notBefore[key];
    }
  }
  if (cleared.length) { store.persist(); return { cleared }; }
  return { cleared: [] };
}

// Owner approved the verse list on 2026-12-12 (relayed by the parent). Enabling the slot in the bot menu is what approves
// the list, so this does the same thing in code: approve it, make sure the slot is on, and leave it on across deploys.
export function approveVerseListOnce(store, { nowMs = Date.now() } = {}) {
  const key = 'verse-list-approved-2026-12-12';
  const s = scheduleState(store);
  // Idempotent, not once-guarded: approval must hold even if a save was lost between ticks.
  const changed = !s.versesApproved || !s.enabled.verse;
  s.versesApproved = true;
  s.enabled.verse = true;
  if (changed || !store.state.maint?.[key]?.done) {
    store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), at: nowMs, verseIndex: s.verseIndex || 0, ensured: changed } };
    store.persist();
  }
  return { ok: true, approved: true, changed, verseIndex: s.verseIndex || 0 };
}

export async function seedVerseOnce(store, { date, text, nowMs = Date.now() }) {
  const key = `seed-verse-${date}`;
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  if (s.days[date]?.verse) return { skipped: true, reason: 'verse slot already recorded' };
  s.enabled.verse = true;
  s.pending.verse = text;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slot: 'verse', chars: text.length } };
  await saveState(store);
  return { ok: true, slot: 'verse', chars: text.length };
}
export const VERSE_2026_12_02 = 'وَلَا تَهِنُوا۟ وَلَا تَحْزَنُوا۟ وَأَنتُمُ ٱلْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ';
export const seedVerse20261202Once = (store, o = {}) => seedVerseOnce(store, { date: '2026-12-02', text: VERSE_2026_12_02, ...o });
// Dec 4: the verse editorial's pick is 9:51 (2:186 already went out Dec 3). Text identical to data/verses.json 9:51; the slot adds the brackets.
export const VERSE_2026_12_04 = 'قُل لَّن يُصِيبَنَآ إِلَّا مَا كَتَبَ ٱللَّهُ لَنَا هُوَ مَوْلَىٰنَا ۚ وَعَلَى ٱللَّهِ فَلْيَتَوَكَّلِ ٱلْمُؤْمِنُونَ';
export const seedVerse20261204Once = (store, o = {}) => seedVerseOnce(store, { date: '2026-12-04', text: VERSE_2026_12_04, ...o });
// Dec 5: 2:153, verse line only, text relayed by the parent from editorial.
export const VERSE_2026_12_05 = 'يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا۟ ٱسْتَعِينُوا۟ بِٱلصَّبْرِ وَٱلصَّلَوٰةِ ۚ إِنَّ ٱللَّهَ مَعَ ٱلصَّٰبِرِينَ';
export const seedVerse20261205Once = (store, o = {}) => seedVerseOnce(store, { date: '2026-12-05', text: VERSE_2026_12_05, ...o });
export const seedVerse20261201Once = (store, o = {}) => seedVerseOnce(store, { date: '2026-12-01', text: VERSE_2026_12_01, ...o });

// Owner-approved verbatim promo texts for 2026-12-02 (approval relayed by
// the parent). Date-pinned; the jobs seed also switches the jobs slot on.
const PROMO_TAIL = '\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria';
export const FEATURE_TEXT_2026_12_02 = '🔴 Red Alert Syria 🔴\n\n🗺️ الخبر بمكانه ع الخريطة\n\nاضغط على أي أيقونة على خريطة Red Alert Syria وبتفتح معك بطاقة الخبر مباشرة: نوع الخبر، مكانه، وقته، ونصه الكامل.\n\nجرّبها على أي خبر من أخبار اليوم.' + PROMO_TAIL;
export const JOBS_TEXT_2026_12_02 = '🔴 Red Alert Syria 🔴\n\n💼 قسم الوظائف والخدمات\n\nخريطة Red Alert Syria فيها قسم مخصص للوظائف والخدمات: كل إعلان وظيفة أو خدمة بينشر على الخريطة بينزل ضمن هالقسم بمكان واحد.\n\nتابع القسم لتشوف الإعلانات الجديدة أول ما تنزل.' + PROMO_TAIL;
export async function seedPromoTexts20261202Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-02', date = '2026-12-02';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  if (!s.pending.feature) s.pending.feature = FEATURE_TEXT_2026_12_02;
  if (!s.pending.jobs) s.pending.jobs = JOBS_TEXT_2026_12_02;
  s.enabled.jobs = true;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots: ['feature', 'jobs'] } };
  await saveState(store);
  return { ok: true, slots: ['feature', 'jobs'] };
}

// Owner approved on WhatsApp 2026-12-03 15:44:55 Beirut ("تمام حب", reply to the preview of these exact texts): feature text B plus the Dec 2 jobs text verbatim. Date-pinned.
// The feature slot was already marked skipped-no-text and its 60 min catch-up window had passed, so this seed clears that
// skip record and allows ONE late send for the feature slot today (until 21:00 Damascus). Engine posts it; nothing manual.
export const FEATURE_TEXT_2026_12_03 = '🔴 Red Alert Syria 🔴\n\n🗺️ كل خبر إله مكان\n\nافتح الخريطة واضغط على أي أيقونة: بتطلعلك بطاقة الخبر بنوعه ومكانه ووقته ونصه الكامل.' + PROMO_TAIL;
export async function seedPromoTexts20261203Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-03', date = '2026-12-03';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  const f = s.days[date]?.feature;
  if (f && f.status === 'skipped-no-text') delete s.days[date].feature;
  if (!s.days[date]?.feature) { s.pending.feature = FEATURE_TEXT_2026_12_03; (s.lateOk ||= {}).feature = date; }
  if (!s.days[date]?.jobs) s.pending.jobs = JOBS_TEXT_2026_12_02;
  s.enabled.jobs = true;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots: ['feature', 'jobs'] } };
  await saveState(store);
  return { ok: true, slots: ['feature', 'jobs'] };
}

// Dec 4 promos. Owner approved all three on WhatsApp 2026-12-03 19:53:41 Beirut ("موافق عليهن", reply to the drafts below).
// Seeded the day before: the pending texts wait for their slots (11:00 map-intro, 15:00 feature, 19:00 jobs, Damascus).
export const MAPINTRO_TEXT_2026_12_04 = '🔴 Red Alert Syria 🔴\n\n📍 محافظتك أو مدينتك بصفحة لحالها\n\nالتغطية بتشمل كل المحافظات السورية، ولكل محافظة ومدينة رئيسية صفحة بتعرض آخر تنبيهاتها لحظة بلحظة.\n\nجرّب تفتح صفحة منطقتك.' + PROMO_TAIL;
export const FEATURE_TEXT_2026_12_04 = '🔴 Red Alert Syria 🔴\n\n✅ مؤكد أو أولي: بتعرف قديش الخبر موثوق\n\nكل تنبيه على الخريطة عليه وسم. «أولي» يعني الخبر وارد من مصدر واحد وبانتظار التأكيد، و«مؤكد» يعني تحقق من أكثر من مصدر أو من مصدر مباشر موثوق.\n\nوإذا وصلت معلومة أدق، بيتحدّث التنبيه ويتصحّح بمكانه.' + PROMO_TAIL;
export const JOBS_TEXT_2026_12_04 = '🔴 Red Alert Syria 🔴\n\n💼 دوّر على شغل أو خدمة؟\n\nعلى خريطة Red Alert Syria قسم للوظائف والخدمات، وكل إعلان بينشر بينزل فيه، فبتلاقيهم كلهم بمكان واحد.\n\nافتح القسم وشوف الجديد.' + PROMO_TAIL;
export async function seedPromoTexts20261204Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-04', date = '2026-12-04';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date > date) return { skipped: true, reason: 'seeded date has passed' };
  const s = scheduleState(store);
  if (!s.pending['map-intro']) s.pending['map-intro'] = MAPINTRO_TEXT_2026_12_04;
  if (!s.pending.feature) s.pending.feature = FEATURE_TEXT_2026_12_04;
  if (!s.pending.jobs) s.pending.jobs = JOBS_TEXT_2026_12_04;
  s.enabled['map-intro'] = true; s.enabled.feature = true; s.enabled.jobs = true;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots: ['map-intro', 'feature', 'jobs'] } };
  await saveState(store);
  return { ok: true, slots: ['map-intro', 'feature', 'jobs'] };
}

// Dec 4 correction: the feature slot published the Dec 3 text (post 1832) because the slot still held it when the Dec 4 seed ran.
// Deletes that exact duplicate, re-arms the owner-approved Dec 4 feature text with the late-send allowance, and makes sure the jobs slot
// holds the approved Dec 4 jobs text. One time, Damascus date pinned, touches only a feature record that points at post 1832.
export async function fixPromoTexts20261204Once({ store, api, channel, nowMs = Date.now() }) {
  const key = 'fix-promo-2026-12-04', date = '2026-12-04';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (damascusClock(nowMs).date !== date) return { skipped: true, reason: 'not the fixed date' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const s = scheduleState(store);
  const day = (s.days[date] ||= {});
  const f = day.feature;
  let deleteDup = false;
  if (f?.messageId === 1832) { delete day.feature; deleteDup = true; }
  else if (f) return { skipped: true, reason: 'feature record is not post 1832', status: f.status };
  s.pending.feature = FEATURE_TEXT_2026_12_04; (s.lateOk ||= {}).feature = date; s.enabled.feature = true;
  if (!day.jobs) { s.pending.jobs = JOBS_TEXT_2026_12_04; s.enabled.jobs = true; }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), deleteDup } };
  await saveState(store);
  let deleted = null;
  if (deleteDup) {
    try { deleted = (await api.deleteMessage(channel, 1832)) === true; }
    catch (e) { deleted = /message to delete not found/i.test(String(e.description || e.message)); }
  }
  return { ok: true, deleteDup, deleted };
}

// Claim-before-send, shared by the engine and the bot section's test send:
// the claim is persisted AND backup-confirmed before the request; an
// ambiguous outcome is 'uncertain' and never auto-resent.
export async function claimAndSend({ store, api, channel, now = Date.now, log = console }, date, recordKey, text, extra = {}) {
  const s = scheduleState(store);
  const claim = { status: 'claimed', at: new Date(now()).toISOString(), slot: recordKey, ...extra };
  (s.days[date] ||= {})[recordKey] = claim;
  for (const key of Object.keys(s.days).sort().slice(0, -32)) delete s.days[key];
  try { await saveState(store); } catch { delete s.days[date][recordKey]; store.persist(); log.error('[schedule] not sent: claim backup failed', recordKey, date); return false; }
  try {
    const result = await api.sendMessage(channel, text, { link_preview_options: { is_disabled: true } });
    if (!result?.message_id) throw Error('Telegram did not confirm message ID');
    Object.assign(claim, { status: 'sent', messageId: result.message_id, sentAt: new Date(now()).toISOString() });
    log.log('[schedule] sent', recordKey, date, result.message_id);
  } catch (e) {
    claim.status = 'uncertain'; claim.error = String(e.description || e.message);
    log.error('[schedule] delivery needs review', recordKey, date, claim.error);
  }
  await saveState(store).catch(() => {});
  return claim.status === 'sent';
}

export function buildScheduleStatus(store, verses = [], nowMs = Date.now()) {
  const s = scheduleState(store);
  const c = damascusClock(nowMs);
  return {
    date: c.date, timezone: SCHEDULE_ZONE, catchUpMin: CATCH_UP_MIN, versesApproved: !!s.versesApproved,
    verseIndex: s.verseIndex, verseCount: verses.length,
    slots: SCHEDULE_SLOTS.map((slot) => ({
      key: slot.key, labelAr: slot.labelAr, labelEn: slot.labelEn, kind: slot.kind,
      time: `${String(slot.hour).padStart(2, '0')}:${String(slot.minute).padStart(2, '0')}`,
      enabled: !!s.enabled[slot.key],
      pending: slot.kind === 'intake' ? String(s.pending[slot.key] || '') : null,
      today: s.days[c.date]?.[slot.key] || null,
    })),
    recentDays: s.days,
  };
}

export function createChannelSchedule({ store, getApi, channel, now = Date.now, log = console, verses = [], jobsCount = () => 0, notify = async () => {} }) {
  let busy = false;
  const save = async () => saveState(store);
  const fire = (slot, date, text, extra = {}) => claimAndSend({ store, api: getApi(), channel, now, log }, date, slot.key, text, extra);

  function slotText(slot, s) {
    if (slot.kind === 'intake') return String(s.pending[slot.key] || '').trim() || null;
    if (slot.kind === 'jobs') return String(s.pending.jobs || '').trim() || null; // owner: the old template is not approved; skip without a seeded text
    if (slot.kind === 'verse') {
      const seeded = String(s.pending.verse || '').trim();
      if (seeded) return `﴿${seeded}﴾`;
      if (!s.versesApproved || !verses.length) return null;
      const v = verses[s.verseIndex % verses.length];
      return v ? `﴿${v.text}﴾` : null;
    }
    return null;
  }

  async function tick() {
    if (busy || store._backupWritesPaused || !getApi()) return;
    busy = true;
    try {
      const s = scheduleState(store);
      const c = damascusClock(now());
      for (const slot of SCHEDULE_SLOTS) {
        if (!s.enabled[slot.key]) continue;
        const due = slot.hour * 60 + slot.minute;
        const nb = s.notBefore?.[slot.key];
        if (nb?.date === c.date && c.minutes < nb.minutes) continue; // timed late slot: not before its time
        const late = (s.lateOk?.[slot.key] === c.date || nb?.date === c.date) && c.minutes < 21 * 60;
        if (c.minutes < due || (c.minutes >= due + CATCH_UP_MIN && !late)) continue;
        if (s.days[c.date]?.[slot.key]) continue;
        const text = slotText(slot, s);
        if (!text) {
          (s.days[c.date] ||= {})[slot.key] = { status: 'skipped-no-text', at: new Date(now()).toISOString(), slot: slot.key };
          await save().catch(() => {});
          // Every slot that goes dark tells the owner once a day. The jobs and verse carriers used to skip in silence,
          // which is how the verse slot sat dark every night without anyone noticing (2026-12-12).
          await notify(`📅 خانة «${slot.labelAr}» (${slot.hour}:${String(slot.minute).padStart(2, '0')}) تُخطّيت اليوم: لا نص مضبوط.${slot.kind === 'verse' && !s.versesApproved ? ' قائمة الآيات بانتظار الاعتماد — فعّلها من قائمة المنشورات المجدولة لاعتمادها.' : ''}`).catch(() => {});
          log.warn('[schedule] skipped, no text', slot.key, c.date);
          continue;
        }
        // Consume at claim time: the pending intake text and the verse
        // rotation advance with the claim, so nothing ever repeats —
        // not even after an uncertain delivery. If the claim itself
        // could not be durably saved (no day record landed), restore
        // the consumption: nothing was published, nothing is lost.
        const prevPending = s.pending[slot.key];
        const prevVerseIndex = s.verseIndex;
        if (slot.kind === 'intake' || (slot.kind === 'jobs' && prevPending)) delete s.pending[slot.key];
        const prevSeededVerse = s.pending.verse;
        if (slot.kind === 'verse' && prevSeededVerse) delete s.pending.verse;
        else if (slot.kind === 'verse') s.verseIndex = (s.verseIndex + 1) % Math.max(1, verses.length);
        await fire(slot, c.date, text);
        if (!s.days[c.date]?.[slot.key]) {
          if ((slot.kind === 'intake' || slot.kind === 'jobs') && prevPending !== undefined) s.pending[slot.key] = prevPending;
          if (slot.kind === 'verse') { s.verseIndex = prevVerseIndex; if (prevSeededVerse) s.pending.verse = prevSeededVerse; }
          await save().catch(() => {});
        }
      }
    } finally { busy = false; }
  }

  // One-off monitored test send from the bot section: recorded under a
  // separate ':test' key so it never blocks or consumes the real slot.
  async function sendTest(slotKey, text) {
    const slot = slotByKey(slotKey);
    if (!slot || !String(text || '').trim()) return { ok: false, reason: 'bad-request' };
    const c = damascusClock(now());
    const s = scheduleState(store);
    const key = `${slotKey}:test`;
    if (s.days[c.date]?.[key]) return { ok: false, reason: 'already-tested-today' };
    const sent = await fire({ key }, c.date, String(text).trim(), { test: true });
    return { ok: sent, record: s.days[c.date]?.[key] || null };
  }

  function status() { return buildScheduleStatus(store, verses, now()); }

  return { tick, status, sendTest, state: () => scheduleState(store) };
}
