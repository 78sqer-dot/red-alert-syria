// Location correction for channel post 2270 (20 Dec 2026, 14:27 UTC): the Arida (العريضة) border crossing with
// Lebanon reopened after repairs. The monitor pinned the item on Tartous city, the governorate capital
// (34.88902/35.88659), because «العريضة» is not a Tartous place in data/places.json; the crossing itself is
// 34.6362/35.9760 (server/borders.js CROSSINGS, id 'arida'). One-shot, idempotent, marked in maint.
// Coordinates only: the title, place label and scope the item was published with are left as they are.
const ID = '7018466e-f94b-4c07-992f-5c5a44c17024';
const POST = 2270;
const LAT = 34.6362;
const LON = 35.976;

function fixRow(row) {
  if (!row || (row.id !== ID && row.channel_message_id !== POST)) return false;
  const loc = row.location || {};
  const moved = loc.latitude !== LAT || loc.longitude !== LON;
  if (moved) row.location = { ...loc, latitude: LAT, longitude: LON };
  let ringMoved = false;
  if (Array.isArray(row.zones) && row.zones.length === 1 && (row.zones[0].lat !== LAT || row.zones[0].lon !== LON)) {
    row.zones = [{ ...row.zones[0], lat: LAT, lon: LON }];
    ringMoved = true;
  }
  return moved || ringMoved;
}

export async function fix2270CrossingLocation({ store, backupEnabled }) {
  const key = 'crossing-location-2270';
  if (!store.backup || !backupEnabled || store._backupWritesPaused) return { skipped: true, reason: 'backup-not-ready' };
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };

  const durable = async () => { store.persist(); return !!await store.flushBackup(true); };
  const marker = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), post: POST });

  const fixed = { alerts: 0, archive: 0, log: 0, cached: 0 };
  for (const a of store.state.alerts || []) if (fixRow(a)) fixed.alerts++;
  for (const a of store.state.archive || []) if (fixRow(a)) fixed.archive++;
  for (const e of store.state.log || []) if (fixRow(e)) fixed.log++;
  for (const a of store.state.news?.alerts || []) if (fixRow(a)) fixed.cached++;

  marker.fixed = fixed;
  marker.state = 'done';
  marker.doneAt = Date.now();
  const ok = await durable();
  return { state: ok ? 'done' : 'final-backup-unverified', ...fixed };
}

export const CROSSING_2270 = { id: ID, post: POST, latitude: LAT, longitude: LON };
