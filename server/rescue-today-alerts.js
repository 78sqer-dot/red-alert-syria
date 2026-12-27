// Safety net for the owner's standing order (27 Dec 2026, «حاول ما تمسح شي»): a deploy or a restart must
// never leave the map without the alerts that were on it before. The pinned Telegram backup is the durable
// store and the normal restore path (see store.init), but if a boot ever comes back without them, this puts
// the snapshot of that day back.
//
// It only ever ADDS. An id that is already in the store is left exactly as it is, an id the owner deleted
// (store.gone) is never brought back, and entries older than the snapshot's own 24 h window are skipped, so
// the file stops mattering by itself the next day.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT = path.join(DIR, '..', 'data', 'rescue', 'alerts-2026-12-27.json');
const WINDOW_MS = 24 * 3600_000;

export function rescueSnapshotAlerts(store, { now = Date.now(), file = SNAPSHOT } = {}) {
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return { skipped: 'no-snapshot', error: e.message };
  }
  const rows = Array.isArray(doc) ? doc : Array.isArray(doc?.alerts) ? doc.alerts : null;
  const settings = !Array.isArray(doc) && doc?.settings && typeof doc.settings === 'object' ? doc.settings : null;
  if (!rows || !rows.length) return { skipped: 'empty-snapshot' };
  const alerts = Array.isArray(store.state.alerts) ? store.state.alerts : (store.state.alerts = []);
  const known = new Set(alerts.map((a) => a && a.id).filter(Boolean));
  const gone = store.state.gone && typeof store.state.gone === 'object' ? store.state.gone : {};
  // A boot with no owner settings sweeps everything older than an hour and tombstones it on the way out (that is
  // how the deploy of 27 Dec 2026 emptied the map). A tombstone written after this snapshot was taken is that
  // sweep, not the owner deleting anything, so it does not block the restore; an older tombstone does.
  const takenAt = Date.parse(!Array.isArray(doc) ? doc?.taken_at || '' : '') || 0;
  const sweptAfterSnapshot = (id) => Number(gone[id]) > takenAt;
  const added = [];
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !row.id) continue;
    if (known.has(row.id)) continue;
    if (gone[row.id] && !sweptAfterSnapshot(row.id)) continue;
    const at = Date.parse(row.timestamp);
    if (!Number.isFinite(at) || now - at > WINDOW_MS) continue;
    alerts.push(row);
    known.add(row.id);
    added.push(row);
  }
  // A boot that restored nothing also has no owner settings: it runs the constructor default (auto-delete after
  // one hour) and the first sweep would delete exactly the alerts put back here. Carry the snapshot's own setting.
  let settingsKept = false;
  if (settings && Number.isFinite(settings.autoDeleteHours)) {
    store.state.settings = { ...(store.state.settings || {}), autoDeleteHours: settings.autoDeleteHours, autoDel1h: true };
    settingsKept = true;
  }
  if (!added.length) return { added: 0, settingsKept };
  alerts.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  for (const alert of added) {
    try {
      if (!(store.state.log || []).some((e) => e && e.id === alert.id)) store._log(alert);
    } catch { /* the statistics log is rebuilt from the alerts anyway */ }
  }
  try { store.archiveSync(); } catch { /* the timeline rebuilds itself from the live list */ }
  store.persist();
  console.log(`[rescue] put back ${added.length} alert(s) the restored state did not have: ${added.map((a) => a.id).join(',')}`);
  return { added: added.length, settingsKept, ids: added.map((a) => a.id) };
}
