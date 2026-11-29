import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchTileWithinBudget} from '../server/tile-budget.js';
const good=()=>({ok:true,arrayBuffer:async()=>new Uint8Array(120)});
const never=()=>new Promise(()=>{});
for(const stage of ['headers','body']) test('slow '+stage+' is bounded and second provider succeeds',async()=>{
 const start=Date.now();const attempts=[];
 const b=await fetchTileWithinBudget(['one','two'],{timeoutMs:100,fetchFn:async u=>u==='two'?good():stage==='headers'?never():{ok:true,arrayBuffer:never},onAttempt:a=>attempts.push(a)});
 assert.equal(b.length,120);assert.equal(attempts[0].ok,false);assert.equal(attempts[1].ok,true);assert.ok(Date.now()-start<400);
});
test('both slow providers finish within total budget',async()=>{const start=Date.now();const b=await fetchTileWithinBudget(['one','two'],{timeoutMs:100,fetchFn:never});assert.equal(b,null);assert.ok(Date.now()-start<400);});
test('both refusals return null, normal success uses one provider',async()=>{assert.equal(await fetchTileWithinBudget(['one','two'],{fetchFn:async()=>({ok:false,status:503})}),null);let n=0;const b=await fetchTileWithinBudget(['one','two'],{fetchFn:async()=>{n++;return good();}});assert.equal(b.length,120);assert.equal(n,1);});
