import test from 'node:test';
import assert from 'node:assert/strict';
const { armyChannelText, armyChannelPublish, armyAutoDecision } = await import('../server/army-auto.js');
const { store } = await import('../server/store.js');
const mk = (o) => ({ id: 'x1', kind: 'official_source', category: 'units', sourceName: 'تجمع أحرار حوران', createdAt: Date.now(), text: '', ...o });
test('channel text strips source name, hashtags, handles', () => {
  const t = armyChannelText(mk({ text: 'حضر وزير الداخلية مجالس العزاء بالضباط الشهداء، مقدمين واجب العزاء ومواسين أسرهم.\n#الجمهورية_العربية_السورية\nتجمع أحرار حوران\n@some_channel' }));
  assert.ok(t.includes('مجالس العزاء')); assert.ok(t.startsWith('🪖 '));
  assert.doesNotMatch(t, /#|تجمع أحرار|@some/);
});
test('accusation against a named person is doubtful, never channel text', () => {
  const x = mk({ text: 'من رسائل المتابعين\nبرسم وزارة الداخلية\nالشبيح فلان من أخطر الشبيحة المخبرين وتورط بدماء الأبرياء وسرقة الأموال وتهريب الضباط' });
  assert.equal(armyChannelText(x), null);
  assert.equal(armyAutoDecision(x, []).del, 'doubtful-wording');
});
test('ceremonial march and too-short are not posted', () => {
  assert.equal(armyChannelText(mk({ text: 'تنظيم مسير لفرق الدفاع المدني في حي غويران بمدينة الحسكة احتفاءً باليوم الوطني السوري' })), null);
  assert.equal(armyChannelText(mk({ text: 'خبر قصير' })), null);
});
test('publish: claim before send, old items and repeats skipped, no source name sent', async () => {
  const sent = [];
  const api = { sendMessage: async (c, t) => { sent.push([c, t]); return { message_id: 77 }; } };
  const item = mk({ text: 'قدّم وفد من وجهاء المحافظة واجب العزاء لذوي الضباط الذين ارتقوا خلال مشروع تدريبي مشترك.\nتجمع أحرار حوران' });
  const opts = { channel: '@c', flush: async () => true };
  const r = await armyChannelPublish(api, item, {}, opts);
  assert.equal(r.posted, true); assert.equal(item.channelPost.messageId, 77);
  assert.doesNotMatch(sent[0][1], /أحرار حوران/);
  assert.equal((await armyChannelPublish(api, item, {}, opts)).skipped, 'n/a');
  const old = mk({ createdAt: Date.now() - 7 * 3600_000, text: item.text });
  assert.equal((await armyChannelPublish(api, old, {}, opts)).skipped, 'old');
  const nf = mk({ text: item.text });
  assert.equal((await armyChannelPublish(api, nf, {}, { channel: '@c', flush: async () => false })).skipped, 'claim-not-durable');
  assert.equal(sent.length, 1); assert.equal(nf.channelPost, undefined);
});
test('arrest / special-missions items never go to the channel (post 1920)', () => {
  assert.equal(armyChannelText(mk({ category: 'special', text: 'المهام الخاصة التابعة لقيادة الأمن الداخلي في محافظة الحسكة تلقي القبض على شخص حاول إهانة العلم السوري.' })), null);
  assert.equal(armyChannelText(mk({ category: 'units', text: 'ألقت وحدة من الجيش القبض على مجموعة خارجة عن القانون في ريف حمص ضمن عملية أمنية.' })), null);
});
test('historical liberation recap is dropped (post 1921)', async () => {
  const { prefilter } = await import('../server/news-ai.js');
  const t = 'ويوجه رسالة للمجاهدين - حمص القائد أحمد الشرع يعلن تحرير مدينة حمص ويوجه رسالة للمجاهدين تاريخ : ٧ كانون الأول الساعة : ١١:٥٠ م';
  assert.equal(prefilter(t).ok, false); assert.equal(prefilter(t).why, 'historical-recap');
});
test('anniversary regime-fall recaps are dropped in the window (post 1922)', async () => {
  const { prefilter, anniversaryRecapDrop } = await import('../server/news-ai.js');
  const dec8 = Date.parse('2026-12-08T00:10:00+02:00'), june = Date.parse('2026-06-10T12:00:00+03:00');
  for (const t of ['إسقاط تمثال حافظ الأسد في مدينة حمص. تاريخ : ٨ كانون الأول الساعة : ١٢:٥٦ ص', 'دخول الفصائل إلى مدينة حماة والسيطرة على مبنى المحافظة تاريخ : ٥ كانون الأول', 'فرار بشار الأسد من دمشق وسقوط النظام']) {
    assert.equal(prefilter(t, { now: dec8 }).ok, false, t); assert.equal(prefilter(t, { now: dec8 }).why, 'historical-recap');
  }
  assert.equal(anniversaryRecapDrop('إسقاط تمثال حافظ الأسد في مدينة حمص', june), true);
  assert.equal(anniversaryRecapDrop('دخول الفصائل إلى مدينة حماة والسيطرة على المبنى', june), false);
  assert.equal(anniversaryRecapDrop('انفجار سيارة مفخخة في حي الوعر بمدينة حمص ومقتل شخصين', dec8), false);
  assert.equal(anniversaryRecapDrop('غارة جوية على ريف إدلب وإصابة مدنيين', dec8), false);
});
test('foreign-ministry statement on Iranian debts is not an army item (post 1923)', async () => {
  const { inferArmyCategory } = await import('../server/army.js');
  const t = 'أكد مستشار الشؤون الأفروآسيوية في وزارة الخارجية محمد الجفال، رفض دمشق تحميل الشعب السوري أي تبعات مالية ناجمة عن تمويل التدخل العسكري والأمني الإيراني، ودفع التعويضات اللازمة لجبر الضرر وإعادة الإعمار.';
  assert.equal(inferArmyCategory(t, 'alarabiya_sy', []), null);
  assert.ok(inferArmyCategory('وزارة الدفاع تعلن فتح باب التطوع في الجيش العربي السوري للراغبين بالانتساب', '', []));
});
test('outlet opinion/scenario promo is not an army item nor a news alert (post 1924)', async () => {
  const { inferArmyCategory } = await import('../server/army.js');
  const { prefilter } = await import('../server/news-ai.js');
  const t = 'هل فكرت يوما أين كنت ستكون الآن لو لم يسقط الأسد؟ هل كنت ستتخرج من جامعتك أم تؤجل تخرجك خوفا من التجنيد الإجباري؟ في الذكرى الثانية لسقوط النظام المخلوع، يستعرض موقع تلفزيون سوريا كيف كان يمكن أن تبدو حياتك.';
  assert.equal(inferArmyCategory(t, 'syria_tv', []), null);
  assert.equal(prefilter(t).ok, false);
  assert.ok(['opinion-promo', 'national-day-ceremony'].includes(prefilter(t).why));
});
test('ceremonial official appearances are dropped, incidents are not (post 1926)', async () => {
  const { prefilter, ceremonialAppearanceDrop } = await import('../server/news-ai.js');
  const t = 'وصول الرئيس أحمد الشرع إلى مسجد خالد بن الوليد في مدينة حمص. تاريخ : ٨ كانون الأول الساعة : ٦:٣٨ ص';
  assert.equal(ceremonialAppearanceDrop(t), true); assert.equal(prefilter(t).why, 'ceremonial-appearance');
  assert.equal(ceremonialAppearanceDrop('وزير الأوقاف يحضر حفل افتتاح مسجد جديد في ريف دمشق'), true);
  assert.equal(ceremonialAppearanceDrop('انفجار عبوة ناسفة قرب مسجد في مدينة حمص ومقتل شخصين أثناء صلاة الجمعة'), false);
  assert.equal(ceremonialAppearanceDrop('تحليق طائرة مسيّرة فوق مسجد خالد بن الوليد أثناء وصول الرئيس'), false);
});
