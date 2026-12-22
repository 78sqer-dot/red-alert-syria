// Owner order 2026-12-22: channel post 2335 reports an Israeli drone over
// the security zone in Quneitra but was published classified as «مظاهرة»
// (protest). Reclassify it once to «تحليق مسيّرة» (uav) in place — the
// existing channel post is edited, never deleted or reposted — using the
// project's own retypeAlerts path (map record + statistics log + channel
// caption/media). Guarded to the exact post so it can never touch another.
export const RECLASSIFY_2335_KEY = 'owner-reclassify-2335-uav-2026-12-22';
export const RECLASSIFY_2335_POST = 2335;

export async function reclassify2335Once({ store, api, retype }) {
  const key = RECLASSIFY_2335_KEY;
  if (store.state.maint?.[key]?.state === 'done') return { state: 'done' };
  if (!store.backup || store._backupWritesPaused) return { state: 'waiting-backup' };
  const durable = async () => { store.persist(); store._backupPending = true; return !!(await store.flushBackup(true)); };

  const a = (store.state.alerts || []).find((x) => x.channel_message_id === RECLASSIFY_2335_POST);
  if (!a) return { state: 'waiting-alert' };
  // Exact guard: this post, currently protest (or uav on a retry after a
  // crash between the record update and the channel edit), Quneitra title.
  const title = String(a.title || '');
  if (!['protest', 'uav'].includes(a.type)
    || !(title.startsWith('مظاهرة') || title.startsWith('تحليق مسيّرة'))
    || !title.includes('القنيطرة')) {
    return { state: 'guard-conflict', type: a.type, title };
  }

  const m = ((store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), post: RECLASSIFY_2335_POST, alertId: a.id });
  m.alertId = a.id;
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

  // Keep the news draft and cached news alert in step, as the published-news
  // type change in news-monitor does.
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
  return { state: (await durable()) ? 'done' : 'final-backup-unverified', post: RECLASSIFY_2335_POST, title: updated.title };
}
