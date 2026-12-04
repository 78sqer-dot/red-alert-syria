// Owner standing order (doubtful category or location: delete directly): post 1830 was pinned at Suud (Talkalakh) although
// the text names the mosque in Homs; «السعود» was a person's surname. Exact-match one-time removal.
export async function removeWrongplace1830({store,backupEnabled,api,channel}){
 const key='wrong-locality-1830-person-surname',id='b4ea88b7-c22d-4571-8591-ff1d08ec230e',draftId='83bb39440c';
 if(!store.backup||!backupEnabled||store._backupWritesPaused)return {skipped:true,reason:'backup-not-ready'};
 const prior=store.state.maint?.[key];if(prior?.state==='done')return {state:'done'};
 const d=store.state.news?.drafts?.[draftId],a=store.getAlert(id);
 if(!d||d.alertId!==id||d.postId!==1830||d.type!=='martyrdom'||!/السعود/.test(String(d.sourceText||d.headline||'')))return {skipped:true,reason:'identity-mismatch'};
 const durable=async()=>{store.persist();return !!await store.flushBackup(true);};
 const marker=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),removed:id,post:1830};
 d.status='deleted';d.deletedAt||=Date.now();d.deleteReason='owner-standing-order:wrong-locality-person-surname';d.dayAutoAt=null;
 if(!await durable())return {state:'claim-backup-unverified'};
 try{const result=await api.deleteMessage(channel,1830);if(result!==true)return {state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return {state:'channel-deletion-failed'};}
 marker.channelDeletedAt=Date.now();if(a)store.deleteAlert(id);
 store.state.news.alerts=(store.state.news.alerts||[]).filter(x=>x.id!==id);
 marker.state='done';marker.doneAt=Date.now();return {state:await durable()?'done':'final-backup-unverified',removed:id};
}
