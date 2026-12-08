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
