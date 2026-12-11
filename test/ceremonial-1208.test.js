import test from 'node:test';import assert from 'node:assert/strict';
const n=await import('../server/news-ai.js');const a=await import('../server/army.js');
test('official meetings with residents and anniversary tweets are dropped',()=>{
 const m='🟡 تطور سياسي - 📍 حمص الرئيس الشرع يجتمع مع عدد من أهالي حمص لبحث الأوضاع العامة في المحافظة';
 assert.equal(n.prefilter(m).ok,false);
 const t='تغريدة لوزير الدفاع، اللواء المهندس مرهف أبو قصرة، عبر حسابه الرسمي على منصة X: عامان على التحرير عامان نستذكر فيهما أن هذا اليوم لم يكن هديةً، وإنما ثمرةَ تضحيات الشهداء والجرحى';
 assert.equal(n.prefilter(t).ok,false);
 assert.equal(a.armySectionKind(t,'x',[]),false);
 assert.equal(n.officialMeetingDrop('اشتباك في حمص بعد اجتماع الوزير مع وفد'),false);
});
test('reformatted copy of a deleted text is blocked',async()=>{
 const d=await import('../server/deleted-content.js');
 const st={state:{}};
 d.rememberDeletedContent(st,'تغريدة لوزير الدفاع، اللواء المهندس مرهف أبو قصرة، عبر حسابه الرسمي على منصة X:\n\nعامان على التحرير\n\nعامان نستذكر فيهما أن هذا اليوم لم يكن هديةً، وإنما ثمرةَ تضحيات الشهداء والجرحى، وصبر أمهاتٍ انتظرن طويلاً. تحيةً لشعبنا الذي صمد، ولجيشنا الذي يحمي الوطن ويسهم في بنائه.');
 assert.equal(d.isDeletedCopy(st,'وزير الدفاع اللواء مرهف أبو قصرة:\n•عامان على التحرير نستذكر فيهما أن هذا اليوم لم يكن هديةً وإنما ثمرةَ تضحيات الشهداء والجرحى وصبر أمهاتٍ انتظرن طويلاً\n•تحيةً لشعبنا الذي صمد ولجيشنا الذي يحمي الوطن ويسهم في بنائه'),true);
 assert.equal(d.isDeletedCopy(st,'اشتباك مسلح في ريف دير الزور وسقوط جرحى بين المدنيين بعد انفجار عبوة ناسفة'),false);
 const m='الرئيس أحمد الشرع يلتقي عدداً من وجهاء ومسؤولي حمص لبحث احتياجات المحافظة.';
 assert.equal(n.officialMeetingDrop(m),true);
});
test('official military march without occasion word is dropped; drones and protests are not',()=>{
 assert.equal(n.prefilter('⚠️ خبر عاجل إدلب بدء المسير العسكري لوزارة الداخلية في محافظة إدلب.').ok,false);
 assert.equal(n.officialMilitaryMarchDrop('طائرة مسيرة تستهدف المسير العسكري في إدلب وسقوط جرحى'),false);
});
test('Lebanese court item dropped; Syrian-place item kept',async()=>{
 const t='مصدر قضائي لبناني: 32 موقوفا أمام المحكمة العسكرية من مثيري الشغب والمعتدين على الأمن';
 assert.equal(n.prefilter(t+' في المنطقة').ok,false);
 assert.equal(a.armySectionKind(t,'x',[]),false);
 assert.equal(n.nonSyrianCourtSecurityDrop('القبض على مهرب على الحدود السورية اللبنانية في ريف حمص'),false);
});
test('indefinite military parade wording dropped (post 1936)',()=>{
 assert.equal(n.prefilter('⚠️ خبر عاجل الرقة عرض عسكري لقوى الأمن الداخلي في محافظة الرقة بحضور المحافظ وقائد الأمن الداخلي.').ok,false);
 assert.equal(n.prefilter('عرض عسكري لقوى الأمن الداخلي في الرقة وانفجار عبوة ناسفة بين الحضور وسقوط جرحى').ok,true);
});
test('sports/commercial announcements dropped (post 1938); incidents kept',()=>{
 assert.equal(n.prefilter('أكاديمية نادي برشلونة الإسباني توقع اتفاقية لافتتاح فرع لها في دمشق بين شهري أيار وآب من عام 2027').ok,false);
 assert.equal(n.prefilter('انفجار عبوة ناسفة قرب ملعب كرة القدم في دمشق وسقوط جرحى').ok,true);
});
test('private single-source allegation naming a citizen is dropped (post 1941)',()=>{
 assert.equal(n.prefilter('أقدمت عناصر على مهاجمة منزل المواطن مروان مجيد عبدالله في حي الكلاسة والاعتداء على والدته وذلك وفق ما نشره عبدالله عبر حسابه موجهاً مناشدة لرئاسة الجمهورية').ok,false);
 assert.equal(n.prefilter('انفجار عبوة ناسفة في حي الكلاسة بالحسكة وإصابة ثلاثة مدنيين بحسب مديرية الإعلام').ok,true);
});
test('funeral with unattributed blame dropped (post 1944); attributed kept',()=>{
 assert.equal(n.prefilter('تشييع ودفن جثمان الشاب عمر في مدينة القامشلي، والذي قُتل برصاص عناصر الشبيبة الثورية خلال احتفالات اليوم الوطني').ok,false);
 assert.equal(n.unattributedFuneralBlameDrop('تشييع جثمان الشاب في القامشلي الذي قُتل برصاص عناصر، بحسب بيان وزارة الداخلية'),false);
});
test('person names are not places (post 1946); National Day ceremonies dropped',()=>{
 const t='إصابة الشاب صالح محمود الصالح برصاص في مدينة الحسكة';
 assert.deepEqual(n.scanTextPlaces(t,'01'),[173811].filter(()=>false).concat(n.scanTextPlaces(t,'01').filter(id=>id===173811)));
 assert.equal(n.scanTextPlaces(t,'01').includes(8311703),false);
 for(const x of ['تغريدة لوزير الدفاع: نحمل العهد وفاءً للوطن ونبني القوة.. ثلاث قيم اخترناها لترافق الشعار الجديد للجيش العربي السوري الذي نطلقه في اليوم الوطني السوري','في ذكرى النصر والتحرير.. كلمة لرئيس هيئة الأركان العامة اللواء علي النعسان','بكلمات من نجل الشهيد.. انطلاق فعاليات اليوم الوطني السوري في قصر المؤتمرات بدمشق','عرض جوي لطائرات الدرون بالهوية البصرية الجديدة للجيش في سماء دمشق احتفالا باليوم الوطني'])
  assert.equal(n.nationalDayCeremonyDrop(x),true,x);
 assert.equal(n.nationalDayCeremonyDrop('انفجار وإصابة مدنيين خلال احتفالات اليوم الوطني في القامشلي'),false);
});
test('honoring ceremonies dropped (post 1954)',()=>{
 assert.equal(n.nationalDayCeremonyDrop('وزارة الدفاع تستحضر ذكر الشهيد اللواء محمد السعود بكرسي فارغ وقبعته في احتفالية التحرير'),true);
 assert.equal(n.nationalDayCeremonyDrop('انفجار خلال احتفالية التحرير في حمص وإصابة مدنيين'),false);
});

test('national day speech quote is ceremonial (post 1955)', async () => {
  const { nationalDayCeremonyDrop } = await import('../server/news-ai.js');
  assert.equal(nationalDayCeremonyDrop('السيد الرئيس أحمد الشرع من ساحة الأمويين في دمشق: لولا معاناتكم وصبركم طوال السنوات الماضية على الهجرة والقتل والقصف لما شهدنا هذا اليوم الجميل'), true);
  assert.equal(nationalDayCeremonyDrop('الرئيس الشرع يصل إلى دمشق ويلتقي وفدا'), false);
});

test('unattributed raid against a named group is dropped (post 1957)', async () => {
  const { unattributedGroupRaidDrop } = await import('../server/news-ai.js');
  assert.equal(unattributedGroupRaidDrop('🟢 مداهمة / اقتحام 📍 القحطانية - الحسكة حملة مداهمات لشبيبة الثورية في بلدة القحطانية بريف القامشلي بحثاً عن المشاركين في فعاليات اليوم الوطني.'), true);
  assert.equal(unattributedGroupRaidDrop('الأمن الداخلي يداهم وكرا لخلية تابعة لتنظيم داعش في إدلب'), false);
  assert.equal(unattributedGroupRaidDrop('حملة مداهمات في بلدة بحثا عن مطلوبين'), false);
});

test('diplomatic meeting is dropped (post 1966)', async () => {
  const { diplomaticMeetingDrop } = await import('../server/news-ai.js');
  assert.equal(diplomaticMeetingDrop('🟡 تطور سياسي 📍 دمشق مستشار الشؤون الأوروبية في وزارة الخارجية حمزة المصطفى يبحث مع مسؤولة بوزارة الخارجية الفرنسية مسار العلاقات الثنائية والترتيبات الجارية لإعادة افتتاح السفارة الفرنسية في دمشق.'), true);
  assert.equal(diplomaticMeetingDrop('غارة إسرائيلية تستهدف موقعا قرب السفارة في دمشق'), false);
});

test('repeated clause in a description is collapsed (post 1972)', async () => {
  const { dedupeRepeatedClause } = await import('../server/clean-text.js');
  const s = 'إصابة شاب برصاص مسلحين في مدينة السويداء أُصيب شاب بطلق ناري أطلقه مسلحون يستقلون سيارة غربي دوار العمران بالسويداء.';
  const r = dedupeRepeatedClause(s);
  assert.ok(r.length < s.length, r);
  const ok = 'انفجار لغم أرضي في قرية الحماميات بريف حماة الشمالي.';
  assert.equal(dedupeRepeatedClause(ok), ok);
  const two = 'وصل وفد إلى دمشق لبحث الملفات العالقة بين الطرفين ثم غادر الوفد صباح اليوم التالي عائدا إلى بلاده';
  assert.equal(dedupeRepeatedClause(two), two);
});

test('army-format military parade at the liberation anniversary is dropped (post 1980)', async () => {
  const n = await import('../server/news-ai.js'); const a = await import('../server/army.js');
  const t = 'أخبار الجيش الرئيس أحمد الشرع، القائد العام للجيش والقوات المسلحة، يشهد العرض العسكري للجيش والقوات المسلحة بمناسبة الذكرى الثانية لتحرير سوريا، وذلك بحضور عدد من الوزراء والمسؤولين وكبار الضباط وقادة التشكيلات والوحدات العسكرية.';
  assert.equal(n.nationalDayCeremonyDrop(t), true);
  assert.equal(a.armySectionKind(t, '', []), false);
  assert.equal(n.nationalDayCeremonyDrop('استهداف دورية للجيش بانفجار عبوة خلال العرض العسكري في دير الزور وإصابة جنديين'), false);
});

test('defense-minister anniversary statements in the army format are dropped (posts 1988, 1991)', async () => {
  const n = await import('../server/news-ai.js'); const a = await import('../server/army.js');
  for (const t of ['الفرق العسكرية وزير الدفاع اللواء مرهف أبو قصرة يؤكد أنه بعد مرور عامين على التحرير أصبح لدينا جيش لا يعرف المستحيل',
    'الفرق العسكرية "تقبلهم الله وجمعنا بهم في جناته".. وزير الدفاع اللواء مرهف أبو قصرة يستذكر الشهداء والجرحى الذين مهّدوا طريق النصر']) {
    assert.equal(n.nationalDayCeremonyDrop(t), true);
    assert.equal(a.armySectionKind(t, '', []), false);
  }
  assert.equal(n.nationalDayCeremonyDrop('وزير الدفاع يؤكد استهداف رتل للجيش بهجوم في ريف إدلب'), false);
});

test('defense minister general talk in the army format is dropped (post 1996)', async () => {
  const a = await import('../server/army.js');
  const t = 'الفرق العسكرية "استحدثنا الجامعة الوطنية للعلوم الدفاعية".. وزير الدفاع اللواء مرهف أبو قصرة يتحدث عن نشر العلم العسكري بطريقة أكاديمية';
  assert.equal(a.officialMinisterTalkDrop(t), true);
  assert.equal(a.armySectionKind(t, '', []), false);
  assert.equal(a.officialMinisterTalkDrop('وزير الدفاع يعلن فتح باب التطوع في الجيش ورابط التقديم'), false);
});

test('calls and meetings between commanders in the army format are dropped (post 1999)', async () => {
  const a = await import('../server/army.js');
  const t = 'الفرق العسكرية أجرى رئيس هيئة الأركان العامة اللواء علي النعسان اتصالاً هاتفياً مع رئيس أركان الجيش التركي الجنرال سلجوق بيرقدار أوغلو، جرى خلاله بحث عدد من القضايا ذات الاهتمام المشترك.';
  assert.equal(a.officialMinisterTalkDrop(t), true);
  assert.equal(a.armySectionKind(t, '', []), false);
  assert.equal(a.officialMinisterTalkDrop('اللواء فلان يلتقي وفدا ويعلن فتح باب التطوع والتقديم للجيش'), false);
});

test('recruitment posts carry a place line when one governorate is named (post 2000)', async () => {
  const m = await import('../server/army-auto.js');
  const it = { category: 'recruitment', text: 'سيتم افتتاح مديرية التجنيد في محافظة الحسكة حيث بدأ اليوم إعادة ترميم البناء تمهيداََ لافتتاحه في الأيام القادمة.' };
  assert.equal(m.armyPlaceLine(it), 'الحسكة');
  assert.match(m.armyChannelText(it), /📍 <b>الحسكة<\/b>/);
  assert.equal(m.armyPlaceLine({ ...it, text: 'التسجيل مفتوح في دمشق وحلب لجميع المتقدمين اليوم' }), '');
  assert.equal(m.armyPlaceLine({ category: 'news', text: it.text }), '');
});

test('a circulated defense-minister quote with no verb is dropped (post 2003)', async () => {
  const a = await import('../server/army.js');
  const t = 'الفرق العسكرية متداول| الجيش العربي السوري يرسم هويتهُ الأصيلة التي شوهها جيشُ النظام البائد، جيشٌ من الشعب وإلى الشّعب. وزير الدفاع اللواء المهندس "مرهف أبو قصرة"..';
  assert.equal(a.officialMinisterTalkDrop(t), true);
  assert.equal(a.armySectionKind(t, '', []), false);
  assert.equal(a.officialMinisterTalkDrop('وزير الدفاع يصدر قرارا بتعيين قائد جديد للفرقة'), false);
});

test('post 2012: an official airport reception of a foreign parliamentary delegation is the official-visit class', async () => {
  const a = await import('../server/news-ai.js');
  const t = 'رئيس مجلس الشعب عبد الحميد العواك يستقبل رئيس البرلمان التركي نعمان قورتولموش والوفد المرافق له في مطار دمشق الدولي';
  assert.equal(a.OFFICIAL_RE.test(' ' + (await import('../server/places.js')).normalizeArabic(t) + ' '), true, 'the official test survives normalization');
  assert.equal(a.officialMeetingDrop(t), true);
  assert.equal(a.ceremonialAppearanceDrop(t), true);
  assert.equal(a.prefilter(t).ok, false, 'the prefilter never lets it reach the classifier');
  // a strike or casualty report at the airport is not a ceremony
  assert.equal(a.ceremonialAppearanceDrop('قصف مطار دمشق الدولي واصابة مدنيين'), false);
  assert.equal(a.officialMeetingDrop('استقبال مصابين في مطار دمشق بعد قصف'), false);
});

test('post 2014: a foreign parliament speaker announcing his own arrival is the same official-visit class', async () => {
  const a = await import('../server/news-ai.js');
  const t = 'رئيس البرلمان التركي نعمان قورتولموش يعلن وصوله إلى دمشق لإجراء مباحثات رسمية';
  assert.equal(a.diplomaticMeetingDrop(t), true, 'an arrival announcement for formal talks is routine official business');
  assert.equal(a.prefilter(t).ok, false, 'the prefilter rejects it before the classifier');
  // talks with no official or foreign element, and a strike during talks, stay published
  assert.equal(a.diplomaticMeetingDrop('مباحثات بين وفدين في دمشق حول توزيع المساعدات'), false);
  assert.equal(a.diplomaticMeetingDrop('قصف مطار دمشق وإصابة مدنيين خلال مباحثات رسمية'), false);
});
