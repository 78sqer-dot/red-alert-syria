// Owner standing order (doubtful category or location: delete directly): post 1841 is a diplomatic statement labelled armed clashes and pinned at the Damascus quarter «القنوات» ('contact channels').
// Exact-match one-time removal.
export async function removeStatement1841({store,backupEnabled,api,channel}){
 const key='statement-as-clashes-1841',id='d8436936-cfd6-4c7b-bf14-f0bd63fd82cb',draftId='096bfe4f02';
 if(!store.backup||!backupEnabled||store._backupWritesPaused)return {skipped:true,reason:'backup-not-ready'};
 const prior=store.state.maint?.[key];if(prior?.state==='done')return {state:'done'};
 const d=store.state.news?.drafts?.[draftId],a=store.getAlert(id);
 if(!d||d.alertId!==id||d.postId!==1841||d.type!=='clashes'||!/قنوات اتصال/.test(String(d.sourceText||d.headline||'')))return {skipped:true,reason:'identity-mismatch'};
 const durable=async()=>{store.persist();return !!await store.flushBackup(true);};
 const marker=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),removed:id,post:1841};
 d.status='deleted';d.deletedAt||=Date.now();d.deleteReason='owner-standing-order:political-statement-labelled-clashes';d.dayAutoAt=null;
 if(!await durable())return {state:'claim-backup-unverified'};
 try{const result=await api.deleteMessage(channel,1841);if(result!==true)return {state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return {state:'channel-deletion-failed'};}
 marker.channelDeletedAt=Date.now();if(a)store.deleteAlert(id);
 store.state.news.alerts=(store.state.news.alerts||[]).filter(x=>x.id!==id);
 marker.state='done';marker.doneAt=Date.now();return {state:await durable()?'done':'final-backup-unverified',removed:id};
}
