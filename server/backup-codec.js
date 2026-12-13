import { promisify } from 'node:util';
import { gunzipSync, brotliCompress, brotliCompressSync, brotliDecompressSync, constants as zlibConstants } from 'node:zlib';
import { createHash, timingSafeEqual } from 'node:crypto';
export const GZIP_BACKUP_NAME = 'red-alert-syria-backup.json.gz';
export const LEGACY_BACKUP_NAME = 'red-alert-syria-backup.json';
export const BROTLI_BACKUP_NAME = 'red-alert-syria-backup.rasb';
export const BACKUP_NAME = BROTLI_BACKUP_NAME;
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
// Version 2 framing: magic, uint32 big-endian raw length, SHA-256 of raw JSON,
// then one Brotli stream. A recovery build must include this compatible reader
// before restoring a pinned .rasb file. An unmodified historical tree is unsafe.
const BROTLI_MAGIC = Buffer.from('RASB2\r\n\x1a\n', 'ascii');
const BROTLI_HEADER_BYTES = BROTLI_MAGIC.length + 4 + 32;
export function isBackupName(name) {
  return [GZIP_BACKUP_NAME, LEGACY_BACKUP_NAME, BROTLI_BACKUP_NAME].includes(name);
}
function backupInput(json) {
  if (typeof json !== 'string' || !json.trim()) throw new Error('backup payload is empty');
  const state = JSON.parse(json);
  if (!state || !Array.isArray(state.alerts)) throw new Error('backup state is invalid');
  const raw = Buffer.from(json);
  if (raw.length > MAX_OUTPUT_BYTES) throw new Error('backup output length is invalid');
  const header = Buffer.alloc(BROTLI_HEADER_BYTES);
  BROTLI_MAGIC.copy(header);
  header.writeUInt32BE(raw.length, BROTLI_MAGIC.length);
  createHash('sha256').update(raw).digest().copy(header, BROTLI_MAGIC.length + 4);
  return { raw, header };
}
function compressionOptions(raw, quality) { return { params: {
    [zlibConstants.BROTLI_PARAM_QUALITY]: quality,
    [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
    [zlibConstants.BROTLI_PARAM_SIZE_HINT]: raw.length,
  } }; }
export function encodeBackup(json) {
  const { raw, header } = backupInput(json);
  return Buffer.concat([header, brotliCompressSync(raw, compressionOptions(raw, 6))]);
}
const compressAsync = promisify(brotliCompress);
// Same checksum frame and exact state, with compression off the main event loop.
// Forced decision saves favor latency; routine saves retain quality10 to limit transfer.
// Both are the same framed format and preserve every source byte.
export async function encodeBackupAsync(json, { interactive = false } = {}) {
  const { raw, header } = backupInput(json);
  return Buffer.concat([header, await compressAsync(raw, compressionOptions(raw, interactive ? 6 : 10))]);
}
function decodeFramedBrotli(data) {
  if (data.length < BROTLI_HEADER_BYTES || !data.subarray(0, BROTLI_MAGIC.length).equals(BROTLI_MAGIC)) {
    throw new Error('backup version or header is invalid');
  }
  const length = data.readUInt32BE(BROTLI_MAGIC.length);
  if (!length || length > MAX_OUTPUT_BYTES) throw new Error('backup output length is invalid');
  const payload = data.subarray(BROTLI_HEADER_BYTES);
  const { buffer: raw, engine } = brotliDecompressSync(payload, { maxOutputLength: length, info: true });
  if (raw.length !== length || engine.bytesWritten !== payload.length) throw new Error('backup payload length is invalid');
  const checksum = data.subarray(BROTLI_MAGIC.length + 4, BROTLI_HEADER_BYTES);
  if (!timingSafeEqual(createHash('sha256').update(raw).digest(), checksum)) throw new Error('backup checksum is invalid');
  return raw;
}
export function decodeBackup(input) {
  const data = Buffer.from(input);
  const raw = data.subarray(0, 4).equals(Buffer.from('RASB', 'ascii'))
    ? decodeFramedBrotli(data)
    : data[0] === 0x1f && data[1] === 0x8b
      ? gunzipSync(data, { maxOutputLength: MAX_OUTPUT_BYTES })
      : data;
  const json = raw.toString('utf8');
  if (!json.trim()) throw new Error('backup payload is empty');
  const state = JSON.parse(json);
  if (!state || !Array.isArray(state.alerts)) throw new Error('backup state is invalid');
  return json;
}
export const backupTransfer = { since: new Date().toISOString(), saves: 0, rawBytes: 0, uploadedBytes: 0, lastRawBytes: 0, lastUploadedBytes: 0, skippedIdenticalSaves: 0, avoidedIdenticalPayloadBytes: 0, forcedSaves: 0, strippedBytes: 0, lastStrippedBytes: 0, strippedKeys: [] };

// Keys inside the pinned snapshot that are pure cache: every one of them is refetched on demand, and
// nothing that gates publishing, dedupes a post or answers the moderation ledger lives there. Removing
// them shrinks each upload without touching what a restore has to bring back.
export const REGENERABLE_BACKUP_KEYS = ['wxDailyCache'];
export function stripRegenerableBackupState(json) {
  const before = Buffer.byteLength(json);
  let state;
  try { state = JSON.parse(json); } catch { return { json, strippedBytes: 0, stripped: [] }; }
  const svc = state && typeof state === 'object' ? state.svc : null;
  const stripped = [];
  if (svc && typeof svc === 'object') {
    for (const key of REGENERABLE_BACKUP_KEYS) {
      if (key in svc) { delete svc[key]; stripped.push(`svc.${key}`); }
    }
    // The official CAP cache keeps the raw XML of every warning document it has read (up to 256 KB each, up to 32 of
    // them, eight days). That was 828 KB of a 1.5 MB snapshot, the single biggest thing in every upload. The XML is a
    // copy of a public document that is refetched on the next weather pass; the fields that gate publishing (safety
    // floor, publication block, suppressed set) and the per-entry timestamps stay. A restore without the XML rebuilds
    // the cache from the feed, and until it does the publication gate fails closed.
    const cap = svc.officialCapCache;
    if (cap && Array.isArray(cap.entries)) {
      let dropped = 0;
      for (const row of cap.entries) {
        if (Array.isArray(row) && row[1] && typeof row[1] === 'object' && typeof row[1].xml === 'string') { delete row[1].xml; dropped++; }
      }
      if (dropped) stripped.push(`svc.officialCapCache.entries[].xml (${dropped})`);
    }
  }
  if (!stripped.length) return { json, strippedBytes: 0, stripped };
  const out = JSON.stringify(state);
  const strippedBytes = Math.max(0, before - Buffer.byteLength(out));
  backupTransfer.strippedBytes += strippedBytes;
  backupTransfer.lastStrippedBytes = strippedBytes;
  backupTransfer.strippedKeys = stripped;
  return { json: out, strippedBytes, stripped };
}
export function recordIdenticalBackupSkip(payloadBytes) {
  backupTransfer.skippedIdenticalSaves++;
  backupTransfer.avoidedIdenticalPayloadBytes += payloadBytes;
}
export function recordBackupTransfer(json, payload, { force = false } = {}) {
  if (force) backupTransfer.forcedSaves++;
  const rawBytes = Buffer.byteLength(json);
  const uploadedBytes = payload.length;
  backupTransfer.saves++; backupTransfer.rawBytes += rawBytes; backupTransfer.uploadedBytes += uploadedBytes;
  backupTransfer.lastRawBytes = rawBytes; backupTransfer.lastUploadedBytes = uploadedBytes;
}
