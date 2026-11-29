// Owner's standing duplicate-removal order, applied to the editorially verified pair only.
export async function removeDuplicate1683({store,backupEnabled,api,channel}){
 const key='duplicate-1683-of-1679',id='3b780a29-c7bb-4d9d-87e4-e5b9637e583e',keep='54621f8c-ce33-4f42-afa9-4458ee917187';
 if(!store.backup||!backupEnabled||store._backupWritesPaused)return {skipped:true,reason:'backup-not-ready'};
 const prior=store.state.maint?.[key];if(prior?.state==='done')return {state:'done'};
 const d=store.state.news?.drafts?.c65c54ee82,a=store.getAlert(id),k=store.getAlert(keep),kd=store.state.news?.drafts?.f03127a0ac;
 if(!k||k.channel_message_id!==1679||kd?.postId!==1679||kd?.alertId!==keep||!d||d.alertId!==id||d.postId!==1683||!d.srcs?.some(x=>x.url==='https://t.me/AlarabyTvSy/65885')||!kd.srcs?.some(x=>x.url==='https://t.me/ajasyr/125984')||(a&&a.channel_message_id!==1683))return {skipped:true,reason:'exact-pair-conflict'};
 const durable=async()=>{store.persist();return !!await store.flushBackup(true);};
 const marker=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),keep,removed:id,post:1683};
 d.status='duplicate';d.duplicateOf=kd.id;d.duplicateMarkedAt||=Date.now();d.undone||=Date.now();d.editorialDuplicateReason='verified-same-bus-two-tankers-incident';d.dayAutoAt=null;
 if(!await durable())return {state:'claim-backup-unverified'};
 try{const result=await api.deleteMessage(channel,1683);if(result!==true)return {state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return {state:'channel-deletion-unverified'};}
 marker.channelDeletedAt=Date.now();if(a)store.deleteAlert(id);
 store.state.news.alerts=(store.state.news.alerts||[]).filter(x=>x.id!==id);
 marker.state='done';marker.doneAt=Date.now();return {state:await durable()?'done':'final-backup-unverified',keep,removed:id};
}
