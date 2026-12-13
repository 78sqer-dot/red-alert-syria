// Today's three approved promo texts (owner approval for 2026-12-13, relayed by the parent).
// Entered verbatim from the code side because the bot-section intake needs a Telegram session.
// Slot carriers: 11:00 map-intro, 15:00 feature, 19:00 jobs. The engine consumes each text at its
// slot exactly like a bot-entered text; nothing here invents or edits a word.
import { scheduleState, damascusClock } from './channel-schedule.js';

export const PROMO_MAP_2026_12_13 = `🔴 Red Alert Syria 🔴

📍 كل تنبيه على مكانه

كل خبر بينشر على القناة بينزل على الخريطة بموقعه. افتح الخريطة وشوف شو صاير بمنطقتك مباشرة.

الخريطة https://red-alert-syria-3lls.onrender.com/ar/

القناة https://t.me/Red_Alert_Syria`;

export const PROMO_JOBS_2026_12_13 = `🔴 Red Alert Syria 🔴

💼 دوّر على شغل قريب منك

قسم الوظائف والخدمات على الخريطة بيجمع إعلانات الشغل والخدمات بمنطقتك. إذا عندك شغل أو خدمة، أو عم تدوّر على وحدة، لاقيها هناك.

الخريطة https://red-alert-syria-3lls.onrender.com/ar/

القناة https://t.me/Red_Alert_Syria`;

export const PROMO_FACILITIES_2026_12_13 = `🔴 Red Alert Syria 🔴

🧭 أقرب مشفى وصيدلية وفرن

من الخريطة فيك تشوف أقرب مشفى وصيدلية وكازية وفرن على مكانك، مع أسعار اليوم والطقس والكهرباء وحالة الطرق والمعابر.

الخريطة https://red-alert-syria-3lls.onrender.com/ar/

القناة https://t.me/Red_Alert_Syria`;

export async function seedPromoTexts20261213Once(store, { nowMs = Date.now() } = {}) {
  const key = 'seed-promo-texts-2026-12-13', date = '2026-12-13';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const c = damascusClock(nowMs);
  if (c.date !== date) return { skipped: true, reason: 'not the seeded date' };
  const s = scheduleState(store);
  // The 11:00 slot is already past: hold the first text no earlier than the current minute so the
  // engine's catch-up window sends it now instead of waiting for tomorrow.
  const plan = [
    ['map-intro', PROMO_MAP_2026_12_13, Math.max(11 * 60, c.minutes)],
    ['feature', PROMO_JOBS_2026_12_13, 15 * 60],
    ['jobs', PROMO_FACILITIES_2026_12_13, 19 * 60],
  ];
  for (const [k] of plan) if (s.days[date]?.[k]?.status === 'skipped-no-text') delete s.days[date][k];
  const slots = [];
  for (const [k, text, minutes] of plan) {
    if (s.days[date]?.[k]) continue;
    s.pending[k] = text;
    s.enabled[k] = true;
    (s.notBefore ||= {})[k] = { date, minutes };
    slots.push(k);
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), slots } };
  store.persist();
  if (!await store.flushBackup(true)) throw Error('promo seed backup not confirmed');
  return { ok: true, slots };
}
