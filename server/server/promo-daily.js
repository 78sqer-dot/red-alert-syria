// Standing daily promo posts on the Telegram channel (the three تعريف posts).
//
// Owner approval: 2026-12-24 10:46 Damascus — he answered «موافقة دائمة» to the three texts below,
// relayed with the agent's message of 10:44 that said they go out every day at 11:00, 15:00 and
// 19:00 Damascus time, in this order, unchanged. The texts are reproduced here byte for byte; the
// editorial never edits them per day.
//
// Why this module exists. channel-schedule.js is the sole publisher of the daily slots, but it
// only publishes a slot that holds a pending text, and every day's text used to arrive as a
// date-pinned seed in a code commit (seedPromoTexts2026xxxxOnce in channel-schedule.js, then
// promo-texts-2026-12-13.js). The last seed was 2026-12-13, so from 2026-12-14 the two intake
// slots found no text and recorded 'skipped-no-text' every day, and the jobs slot — disabled by
// default in the store, switched on only by a seed — never reached the text check at all.
// Live /api/health on 2026-12-25 19:34 Damascus showed exactly that: pending [], day
// {map-intro: skipped-no-text, feature: skipped-no-text, jobs: null}, enabled.jobs false.
// So the promos could not come back without a new commit per day. This module supplies the three
// approved texts every day and switches the three slots on once, so the engine publishes them
// with no manual step and no daily commit.
import { scheduleState, damascusClock, slotByKey, CATCH_UP_MIN } from './channel-schedule.js';

export const PROMO_MAP_DAILY = `🔴 Red Alert Syria 🔴

🗺 الخريطة — سوريا

كل تنبيه بينزل عالقناة بينضاف عالخريطة المباشرة مع مكانه ووقته وتصنيفه، وتقدر تفتح الخريطة وتشوف شو صاير بمنطقتك.

الخريطة https://red-alert-syria-3lls.onrender.com/ar/

القناة https://whatsapp.com/channel/0029VbEO1eGCBtxLP3jW8e1k`;

export const PROMO_FEATURES_DAILY = `🔴 Red Alert Syria 🔴

⚙️ ميزات الخريطة — سوريا

عالخريطة بتلاقي صفحة لكل محافظة «شو صاير بمنطقتك»، وأرشيف بتقدر تدوّر فيه عن أي تنبيه قديم، وأسعار الدولار والمحروقات والكهرباء والمعابر.

الخريطة https://red-alert-syria-3lls.onrender.com/ar/

القناة https://whatsapp.com/channel/0029VbEO1eGCBtxLP3jW8e1k`;

export const PROMO_JOBS_DAILY = `🔴 Red Alert Syria 🔴

🟢 وظائف — سوريا

قسم الوظائف عالخريطة بيجمع إعلانات الشغل مع مصدر كل إعلان، وبتقدر ترسّل إعلانك عبر بوت القناة.

الوظائف https://red-alert-syria-3lls.onrender.com/ar/jobs/

القناة https://whatsapp.com/channel/0029VbEO1eGCBtxLP3jW8e1k`;

// Slot order is the owner's: map at 11:00, features at 15:00, jobs at 19:00 (Asia/Damascus).
export const DAILY_PROMOS = Object.freeze([
  { slot: 'map-intro', text: PROMO_MAP_DAILY },
  { slot: 'feature', text: PROMO_FEATURES_DAILY },
  { slot: 'jobs', text: PROMO_JOBS_DAILY },
]);

// First Damascus day the standing texts run. 2026-12-25 is deliberately excluded: the owner's
// order for that day was to fix the mechanism and post no new promo by ourselves.
export const DAILY_PROMOS_START = '2026-12-26';
// A slot missed earlier the same day is still worth posting this late (the engine's own catch-up
// window is CATCH_UP_MIN); past this it is left for tomorrow rather than posted at a wrong hour.
export const LATE_WINDOW_MIN = 180;
export const LATE_LAST_MIN = 21 * 60; // the engine's late-send cap, see channel-schedule.js tick()
const SLOTS_ONCE_KEY = 'daily-promos-slots-on-2026-12-24';

// Idempotent, runs before every engine tick (server/index.js scheduleTick).
// - supplies each slot's approved text whenever that slot holds no text, so the day's post has
//   content without a per-day seed; a text set by hand from the bot menu is left untouched;
// - switches the three slots on once (the jobs slot starts disabled), then respects the owner's
//   own on/off switch in the bot menu;
// - when a slot's time already passed today and its window is still open, arms it as a late send
//   for today so a restart or a cold start does not lose it;
// - never touches a slot that is already recorded for today (sent, claimed or uncertain).
export function seedDailyPromos(store, { nowMs = Date.now(), start = DAILY_PROMOS_START } = {}) {
  const c = damascusClock(nowMs);
  if (c.date < start) return { skipped: true, reason: 'before the standing start date', date: c.date };
  const s = scheduleState(store);
  const day = (s.days[c.date] ||= {});
  const maint = (store.state.maint ||= {});
  if (!maint[SLOTS_ONCE_KEY]) {
    maint[SLOTS_ONCE_KEY] = { done: new Date(nowMs).toISOString(), slots: DAILY_PROMOS.map((p) => p.slot) };
    for (const { slot } of DAILY_PROMOS) s.enabled[slot] = true;
  }
  const armed = [];
  for (const { slot, text } of DAILY_PROMOS) {
    const def = slotByKey(slot);
    if (!def) continue;
    const due = def.hour * 60 + def.minute;
    const rec = day[slot];
    if (rec && rec.status !== 'skipped-no-text') continue; // already published or awaiting review today
    if (rec) delete day[slot]; // a skip recorded before the standing text existed must not block it
    if (!String(s.pending[slot] || '').trim()) s.pending[slot] = text;
    if (c.minutes >= due + CATCH_UP_MIN) {
      if (c.minutes - due > LATE_WINDOW_MIN || c.minutes >= LATE_LAST_MIN) continue; // too late today: tomorrow's slot
      (s.notBefore ||= {})[slot] = { date: c.date, minutes: c.minutes };
    }
    armed.push(slot);
  }
  store.persist();
  return { ok: true, date: c.date, minutes: c.minutes, armed };
}
