import test from 'node:test';import assert from 'node:assert/strict';
const {sameIncident}=await import('../server/news-monitor.js');
test('same political circular 8 h apart is one incident',()=>{
 const t='مديرية إعلام الرقة تصدر تعميماً يمنع تشغيل وتحليق الطائرات المسيّرة ضمن مواقع احتفالات عيد التحرير ومحيطها دون موافقة مسبقة';
 const mk=ts=>({type:'political',politicalCategory:'decision',ts,headline:t,text:t,geo:{none:true,pts:[]}});
 assert.equal(sameIncident(mk(Date.now()),mk(Date.now()-8*3600e3)),true);
 assert.equal(sameIncident(mk(Date.now()),mk(Date.now()-30*3600e3)),false);
});
