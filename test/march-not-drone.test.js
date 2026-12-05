import test from 'node:test';import assert from 'node:assert/strict';
const {marchNotDrone,keywordTypes,refineType}=await import('../server/news-ai.js');
test('march is not a drone; real drone wording is untouched',()=>{
 assert.equal(marchNotDrone('مسيرة في بصرى الشام تؤكد على وحدة الأراضي السورية'),true);
 assert.equal(marchNotDrone('تحليق مسيّرة فوق درعا'),false);
 assert.equal(marchNotDrone('طائرة مسيرة تحلق في سماء إدلب'),false);
 assert.ok(!keywordTypes('مسيرة في بصرى الشام تؤكد على وحدة الأراضي').includes('uav'));
 assert.equal(refineType('uav','مسيرة في بصرى الشام تؤكد على وحدة الأراضي'),'protest');
});
