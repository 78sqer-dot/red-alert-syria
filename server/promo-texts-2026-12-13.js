// Entry point for the standing daily promo posts.
//
// server/index.js calls seedPromoTexts20261213Once(store) on every schedule tick (scheduleTick,
// ~every 30s) before channel-schedule.js runs its own tick. That call site used to hold the
// one-shot, date-pinned seed for 2026-12-13; the owner then gave the three promo texts a standing
// approval (2026-12-24 10:46 Damascus, «موافقة دائمة»), so the tick now supplies those texts every
// day instead. The work lives in promo-daily.js, which holds the approved texts verbatim and the
// per-day arming logic; this module only keeps the existing call site working unchanged.
//
// The old Dec 13 texts are gone on purpose: they were pinned to a date that has passed and the
// owner replaced them with the standing three (map 11:00, features 15:00, jobs 19:00 Damascus).
export { PROMO_MAP_DAILY, PROMO_FEATURES_DAILY, PROMO_JOBS_DAILY, DAILY_PROMOS, DAILY_PROMOS_START, seedDailyPromos } from './promo-daily.js';
import { seedDailyPromos } from './promo-daily.js';

export async function seedPromoTexts20261213Once(store, { nowMs = Date.now() } = {}) {
  return seedDailyPromos(store, { nowMs });
}
