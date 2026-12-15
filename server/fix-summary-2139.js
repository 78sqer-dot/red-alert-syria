// Owner-ordered correction (15 Dec 2026): the 23:00 daily summary went out with 19 instead of 22 alerts. Delete post
// 2139 and publish the corrected text the owner approved, verbatim, exactly once. The marker is backed up before the
// channel is touched and again after, so a redeploy can never post a second copy.
export async function fixSummary2139({ store, backupEnabled, api, channel }) {
  const key = 'summary-2139-corrected';
  if (!store.backup || !backupEnabled || store._backupWritesPaused) return { skipped: true, reason: 'backup-not-ready' };
  const prior = store.state.maint?.[key];
  if (prior?.state === 'done') return { state: 'done', newPostId: prior.newPostId };
  const TEXT = `🗓 الملخص اليومي — الثلاثاء 15 كانون الأول 2026

📊 إجمالي التنبيهات اليوم: 22

🔺 الأكثر: 🏛️ تطور سياسي 6 · 🚔 اعتقال/إفراج 3 · 🪦 وفاة 2 · 💥 انفجار 2

📍 أكثر المحافظات: الحسكة (7) · دير الزور (5)

📋 التفصيل: تطور سياسي 6 · انفجار 2 · استهداف بمسيّرة 1 · وفاة 2 · اعتقال/إفراج 3 · اشتباكات مسلحة 1 · مداهمة/اقتحام 1 · مظاهرة 1 · حريق 1 · تحليق طيران مروحي 1 · تنبيه مدني 1 · مشاجرة 1 · تهريب مخدرات 1`;
  const durable = async () => { store.persist(); return !!await store.flushBackup(true); };
  const marker = (store.state.maint ||= {})[key] ||= { state: 'claimed', at: Date.now(), removedPost: 2139 };
  if (!await durable()) return { state: 'claim-backup-unverified' };
  try {
    await api.deleteMessage(channel, 2139);
    marker.channelDeletedAt = Date.now();
  } catch (e) {
    const why = String(e?.description || e?.message || '');
    if (!/message to delete not found/i.test(why)) return { state: 'channel-deletion-failed', error: why.slice(0, 140) };
    marker.channelDeletedAt = Date.now();
    marker.alreadyGone = true;
  }
  let sent = null;
  try {
    sent = await api.sendMessage(channel, TEXT, { link_preview_options: { is_disabled: true } });
  } catch (e) {
    marker.state = 'post-failed';
    marker.error = String(e?.description || e?.message || '').slice(0, 140);
    await durable();
    return { state: 'post-failed', error: marker.error };
  }
  marker.newPostId = sent?.message_id || null;
  marker.postedAt = Date.now();
  marker.state = 'done';
  return { state: await durable() ? 'done' : 'final-backup-unverified', newPostId: marker.newPostId };
}
