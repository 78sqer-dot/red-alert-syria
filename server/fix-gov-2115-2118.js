// Owner-ordered data correction (relayed 15 Dec 23:19): channel posts 2115 (death) and 2118 (arrest) were stored
// without a governorate. The owner states 2115 is Deir ez-Zor and 2118 is Al-Hasakah, which is what the channel
// published, so the store and the statistics log are corrected to match. One-shot, idempotent, marked in maint.
const FIX = [
  { post: 2115, id: '1c24f8de-c536-49f3-89d2-2d8eeadb675c', g: '07', ga: 'دير الزور', ge: 'Deir ez-Zor' },
  { post: 2118, id: 'aecdb27b-8980-4a07-a82e-688dcfaac46d', g: '01', ga: 'الحسكة', ge: 'Al-Hasakah' },
];

// A row may carry the governorate either as place.* (an alert) or as flat g/ga/ge (a statistics log entry).
function fixRow(row) {
  if (!row) return false;
  const fix = FIX.find((f) => f.id === row.id);
  if (!fix) return false;
  if (row.place && typeof row.place === 'object') {
    if (row.place.governorate === fix.g && row.place.governorate_ar === fix.ga) return false;
    row.place.governorate = fix.g;
    row.place.governorate_ar = fix.ga;
    row.place.governorate_en = fix.ge;
    row.place.scope = row.place.scope || 'governorate';
    if (!Array.isArray(row.areas) || !row.areas.includes(fix.ga)) row.areas = [...(row.areas || []), fix.ga];
    return true;
  }
  if (row.g === fix.g && row.ga === fix.ga) return false;
  row.g = fix.g; row.ga = fix.ga; row.ge = fix.ge;
  return true;
}

export async function fixGov2115And2118({ store, backupEnabled }) {
  const key = 'gov-2115-2118';
  if (!store.backup || !backupEnabled || store._backupWritesPaused) return { skipped: true, reason: 'backup-not-ready' };
  const prior = store.state.maint?.[key];
  if (prior?.state === 'done') return { state: 'done' };

  const durable = async () => { store.persist(); return !!await store.flushBackup(true); };
  const marker = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), posts: FIX.map((f) => f.post) });

  const fixed = { alerts: 0, archive: 0, log: 0 };
  for (const a of store.state.alerts || []) if (fixRow(a)) fixed.alerts++;
  for (const a of store.state.archive || []) if (fixRow(a)) fixed.archive++;
  for (const e of store.state.log || []) if (fixRow(e)) fixed.log++;

  marker.fixed = fixed;
  marker.state = 'done';
  marker.doneAt = Date.now();
  const ok = await durable();
  return { state: ok ? 'done' : 'final-backup-unverified', ...fixed };
}
