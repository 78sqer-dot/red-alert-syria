import crypto from 'node:crypto';
const digest=d=>crypto.createHash('sha256').update(JSON.stringify(d)).digest('hex');
export const WEATHER_CLAIM_ID='69b805d226';
export const WEATHER_CLAIM_HASH='509da2d22db1e7a0aedc39aed0b8c2a22f7cf57db4734dc415b634f08ed0c784';
// Bounded authenticated channel-history review: latest retained post1674, no later
// post through2026-11-29T03:34Z. Claimed process was replaced03:19:08Z.
// This reconciles that exact old claim only, never an unknown or future claim.
export async function reconcileWeatherClaim({store,now=Date.now(),expectedHash=WEATHER_CLAIM_HASH}){
 const d=store.state.news?.drafts?.[WEATHER_CLAIM_ID];
 const key='weather-claim-2026-11-29';
 if(store.state.maint?.[key])return {skipped:true,reason:'already-reconciled'};
 if(store._backupWritesPaused||!store._sweepsStarted||!store.backup)return {skipped:true,reason:'backup-not-ready'};
 if(!d||digest(d)!==expectedHash||d.status!=='publishing'||d.nativeReview?.result!=='claimed'||d.nativeReview.at!==1795922346484||d.alertId||d.postId)return {skipped:true,reason:'exact-revision-guard'};
 const previous=structuredClone(d);
 d.publicationReconciliation={at:now,previousClaim:structuredClone(d.nativeReview),channelHistoryCheckedThrough:'2026-11-29T03:34:00Z',latestChannelPost:1674,result:'no-retained-channel-post',oldProcessEndedAt:'2026-11-29T03:19:08Z'};
 d.status='pending';delete d.nativeReview;d.dayAutoAt=null;
 // Owner-private correction only. Source fidelity and all normal publish guards stay.
 d.manualAutoHold={at:now,action:'weather-reconciliation-edit'};
 d.editorialHold=true;d.editorialHoldReason='number-or-time-omitted';
 (store.state.maint||={})[key]={at:now,state:'restored-for-edit',draftId:d.id};
 store.persist();
 let durable=false;try{durable=await store.flushBackup(true);}catch{}
 if(!durable){Object.keys(d).forEach(k=>delete d[k]);Object.assign(d,previous);store.state.maint[key].state='restoration-backup-unverified';store.persist();return {ok:false,reason:'backup-unverified'};}
 return {ok:true,id:d.id,cards:d.cards};
}
