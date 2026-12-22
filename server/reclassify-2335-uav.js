// Owner order 2026-12-22: channel post 2335 reports an Israeli drone over
// the security zone in Quneitra but was published classified as «مظاهرة»
// (protest). Reclassify it once to «تحليق مسيّرة» (uav) in place — the
// existing channel post is edited, never deleted or reposted — using the
// project's own retypeAlerts path (map record + statistics log + channel
// caption/media). Guarded to the exact post so it can never touch another.
//
// The live record leaves the map list one hour after publication
// (autoDeleteHours), so by the time this runs the alert may only survive in
// the 24h archive, the news draft and the statistics log. In that case the
// record is restored from the archive copy (guarded by draft + log) purely
// so retypeAlerts can edit the channel post and patch the log; the hourly
// sweep then removes it from the live list again, keeping the corrected
// archive copy.
export const RECLASSIFY_2335_KEY = 'owner-reclassify-2335-uav-2026-12-22';
export const RECLASSIFY_2335_POST = 2335;

export async function reclassify2335Once({ store, api, retype }) {
  const key = RECLASSIFY_2335_KEY;
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const durable = async () => { store.persist(); store._backupPending = true; return !!(await store.flushBackup(true)); };

  let a = (store.state.alerts || []).find((x) => x.channel_message_id === RECLASSIFY_2335_POST);
  let restored = false;
  if (!a) {
    const draft = Object.values(store.state.news?.drafts || {})
      .find((d) => d?.postId === RECLASSIFY_2335_POST && d?.alertId);
    const logEntry = [...(store.state.log || [])].reverse()
      .find((e) => e?.m === RECLASSIFY_2335_POST || (draft && e?.id === draft.alertId));
    const arc = (store.state.archive || []).find((x) => draft && x?.id === draft.alertId);
    const text = [draft?.headline, draft?.body, draft?.sourceText, arc?.description].filter(Boolean).join('\n');
    if (!draft || !logEntry || !arc
      || !['protest', 'uav'].includes(draft.type)
      || !['protest', 'uav'].includes(logEntry.ty)
      || !(text.includes('مسيرة') || text.includes('مسيّرة'))
      || !text.includes('القنيطرة')) {
      return { state: 'waiting-alert', hasDraft: !!draft, hasLog: !!logEntry, hasArchive: !!arc };
    }
    a = {
      ...arc,
      id: draft.alertId,
      type: arc.type === 'uav' ? 'uav' : 'protest',
      title: arc.title || 'مظاهرة — القنيطرة',
      title_en: arc.title_en || 'Protest — Quneitra',
      description: arc.description || draft.body || draft.headline || '',
      description_en: arc.description_en || '',
      place: draft.loc?.name_ar ? draft.loc : { ...(arc.place || {}), scope: 'governorate' },
      extra: draft.extra || [],
      source: 'news',
      channel_message_id: RECLASSIFY_2335_POST,
      channel_media: 'photo',
      channel_format: 2,
      is_active: false,
      meta: { newsSources: draft.srcs || [] },
    };
    delete a.media;
    delete a.media_items;
    delete a.telegram_url;
    store.state.alerts.unshift(a);
    restored = true;
  }
  // Exact guard: this post, currently protest (or uav on a retry after a
  // crash between the record update and the channel edit), in Quneitra.
  const title = String(a.title || '');
  const inQuneitra = title.includes('القنيطرة')
    || a.place?.governorate_ar === 'القنيطرة' || a.place?.name_ar === 'القنيطرة';
  if (!['protest', 'uav'].includes(a.type)
    || !(title.startsWith('مظاهرة') || title.startsWith('تحليق مسيّرة'))
    || !inQuneitra) {
    return { state: 'guard-conflict', type: a.type, title };
  }

  const m = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), post: RECLASSIFY_2335_POST, alertId: a.id });
  m.alertId = a.id;
  m.restored = restored;
  if (!(await durable())) return { state: 'claim-backup-unverified' };

  const meta = { ...(a.meta || {}) };
  delete meta.political;
  delete meta.incursionKind;
  delete meta.vehicleCount;
  delete meta.hazard;
  if (typeof meta.channelTitle === 'string' && meta.channelTitle.startsWith('مظاهرة')) {
    meta.channelTitle = 'تحليق مسيّرة' + meta.channelTitle.slice('مظاهرة'.length);
  }
  const [result] = await retype(api, [a.id], 'uav', { gapMs: 0, alertPatch: { meta } });
  const updated = store.getAlert(a.id);
  if (!result?.ok || updated?.type !== 'uav') {
    return { state: 'retype-unverified', why: result?.why || null };
  }
  // retypeAlerts patches the log only when the type actually changed; on a
  // restored record the log entry is the surviving classification, so make
  // sure it reads uav either way.
  store._logPatch(a.id, { ty: 'uav' });

  // Keep the archive copy, news draft and cached news alert in step, as the
  // published-news type change in news-monitor does.
  const arc = (store.state.archive || []).find((x) => x?.id === a.id);
  if (arc) { arc.type = 'uav'; arc.title = updated.title; if (arc.title_en) arc.title_en = updated.title_en; }
  for (const d of Object.values(store.state.news?.drafts || {})) {
    if (d?.alertId === a.id || d?.postId === RECLASSIFY_2335_POST) {
      d.type = 'uav';
      delete d.politicalCategory;
      delete d.politicalNeedsCategory;
      delete d.pendingPublishedType;
    }
  }
  const cached = (store.state.news?.alerts || []).find((x) => x.id === a.id);
  if (cached) {
    cached.type = 'uav';
    cached.politicalCategory = undefined;
    cached.headline = [updated.title, updated.description].filter(Boolean).join(' ');
  }

  m.state = 'done';
  m.doneAt = Date.now();
  return { state: (await durable()) ? 'done' : 'final-backup-unverified', post: RECLASSIFY_2335_POST, title: updated.title, restored };
}
