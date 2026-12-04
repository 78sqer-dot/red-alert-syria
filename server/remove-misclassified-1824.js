// Owner standing order (doubtful category or location: delete directly): post 1824 was published as a drone overflight
// but its text is a seismology bulletin about a quake in Iskenderun province. Exact-match one-time removal.
export async function removeMisclassified1824({store,backupEnabled,api,channel}){
 const key='misclassified-1824-quake-as-uav',id='a3953b13-d0b9-4e91-a8a2-3a9ad2cda492',draftId='7f39966afd';
 if(!store.backup||!backupEnabled||store._backupWritesPaused)return {skipped:true,reason:'backup-not-ready'};
 const prior=store.state.maint?.[key];if(prior?.state==='done')return {state:'done'};
 const d=store.state.news?.drafts?.[draftId],a=store.getAlert(id);
 if(!d||d.alertId!==id||d.postId!==1824||d.type!=='uav'||!/اسكندرون|إسكندرون/.test(String(d.sourceText||d.headline||'')))return {skipped:true,reason:'identity-mismatch'};
 const durable=async()=>{store.persist();return !!await store.flushBackup(true);};
 const marker=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),removed:id,post:1824};
 d.status='deleted';d.deletedAt||=Date.now();d.deleteReason='owner-standing-order:misclassified-quake-as-uav';d.dayAutoAt=null;
 if(!await durable())return {state:'claim-backup-unverified'};
 try{const result=await api.deleteMessage(channel,1824);if(result!==true)return {state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return {state:'channel-deletion-failed'};}
 marker.channelDeletedAt=Date.now();if(a)store.deleteAlert(id);
 store.state.news.alerts=(store.state.news.alerts||[]).filter(x=>x.id!==id);
 marker.state='done';marker.doneAt=Date.now();return {state:await durable()?'done':'final-backup-unverified',removed:id};
}
