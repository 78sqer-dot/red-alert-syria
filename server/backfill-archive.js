// One-off (15 Dec 2026): fill the 24h timeline archive from the channel posts the store had already swept.
// Entries are copied as the posts state them (time, category, place, title, text). No coordinates are invented:
// an entry without a location has no map marker. Each carries restored_from_channel: true (internal; the UI never shows it).
// Safe to run again: it only adds ids the archive and the live list do not have, and nothing here touches live alerts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'channel-backfill-2026-12-15.json');
const MARKER = 'archive-backfill-2026-12-15';

export function backfillArchiveFromChannel(store) {
  if (store.state.maint?.[MARKER]) return { skipped: 'done-before' };
  let entries;
  try { entries = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return { skipped: 'no-data', error: e.message }; }
  if (!Array.isArray(entries)) return { skipped: 'bad-data' };
  const arc = (store.state.archive ||= []);
  const known = new Set([...arc.map((a) => a.id), ...store.state.alerts.map((a) => a.id)]);
  const cut = Date.now() - 24 * 3600_000;
  let added = 0;
  for (const e of entries) {
    if (!e?.id || known.has(e.id)) continue;
    const t = Date.parse(e.timestamp);
    if (!Number.isFinite(t) || t < cut) continue;
    arc.push(e); known.add(e.id); added++;
  }
  arc.sort((x, y) => Date.parse(y.timestamp) - Date.parse(x.timestamp));
  store.state.maint = { ...(store.state.maint || {}), [MARKER]: new Date().toISOString() };
  store.persist();
  return { added, total: entries.length };
}
