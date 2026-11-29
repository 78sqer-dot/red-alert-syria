import crypto from'node:crypto';
// One durable claim for one preview. Never turn an unknown send into a retry.
export async function publishReviewedSession({store,draft,publish,backupEnabled=false,now=Date.now,notify=async()=>{},timeoutMs=60000,chatId=null,messageId=null}){
 draft.publicationKey ||= crypto.randomUUID();
 const key='preview-publication:'+draft.publicationKey,records=store.state.maint||={},prior=records[key];
 if(prior)return {state:prior.state,mayRetry:false,alertId:prior.alertId,postId:prior.postId};
 if(store._backupWritesPaused||(backupEnabled&&(!store.backup||!store._sweepsStarted)))return {state:'backup-not-ready',mayRetry:false};
 const linked=draft.monitoredNewsDraftId?store.state.news?.drafts?.[draft.monitoredNewsDraftId]:null;
 if(draft.monitoredNewsDraftId&&(!linked||linked.status!=='editing'||linked.alertId||linked.postId||['claimed','uncertain','published-backup-unverified'].includes(linked.nativeReview?.result)))return {state:'linked-draft-conflict',mayRetry:false};
 const record=records[key]={state:'claimed',at:now(),newsDraftId:linked?.id||null,chatId,messageId};
 if(linked){linked.status='publishing';linked.nativeReview={at:record.at,result:'claimed',previewKey:draft.publicationKey};}
 const flush=async()=>{store.persist();if(!backupEnabled)return true;try{return !!await store.flushBackup(true);}catch{return false;}};
 const uncertain=async()=>{if(!['claimed','uncertain'].includes(record.state))return;record.state='uncertain';if(linked){linked.nativeReview={...linked.nativeReview,result:'uncertain'};linked.editorialHold=true;linked.editorialHoldReason='send-needs-reconciliation';}store.persist();const ui=notify({state:'uncertain',mayRetry:false});await flush();await ui;};
 const timer=setTimeout(()=>{void uncertain().catch(()=>{});},timeoutMs);timer.unref?.();
 if(!await flush()){record.state='claim-backup-unverified';if(linked){linked.editorialHold=true;linked.editorialHoldReason='claim-not-durable';}store.persist();clearTimeout(timer);return {state:record.state,mayRetry:false};}
 if(record.state!=='claimed'){clearTimeout(timer);return {state:record.state,mayRetry:false};}
 try{
  let alert;
  try{alert=await publish();}catch(error){
   if(error?.name==='MissingCardLocationError'&&record.state==='claimed'){
    // This typed guard is guaranteed to run before map creation or channel send.
    record.state='pre-send-location-rejected';if(linked){linked.status='editing';linked.nativeReview={at:now(),result:'pre-send-location-rejected'};}
    if(await flush()){delete records[key];await flush();return {state:'pre-send-location-rejected',mayRetry:true,error};}
    return {state:'hold-backup-unverified',mayRetry:false};
   }
   await uncertain();return {state:'uncertain',mayRetry:false};
  }
  if(!alert?.id){await uncertain();return {state:'uncertain',mayRetry:false};}
  record.alertId=alert.id;record.postId=alert.channel_message_id||null;
  if(!alert.channel_message_id||alert.channel_delivery?.status!=='confirmed'){
   record.state=alert.channel_delivery?.status==='failed'?'channel-send-failed':'uncertain';
   if(linked){linked.alertId=alert.id;linked.nativeReview={at:now(),result:record.state};linked.editorialHold=true;linked.editorialHoldReason='channel-delivery-needs-reconciliation';}
   await flush();return {state:record.state,mayRetry:false,alert};
  }
  record.state='published';record.done=now();
  if(linked){linked.status='published';linked.alertId=alert.id;linked.postId=alert.channel_message_id;linked.nativeReview={at:now(),result:'published'};linked.approvedAt=new Date(now()).toISOString();linked.by=alert.author?.id||null;delete linked.editorialHold;delete linked.editorialHoldReason;}
  const durable=await flush();
  if(!durable){record.state='published-backup-unverified';if(linked)linked.nativeReview.result=record.state;store.persist();}
  return {state:record.state,mayRetry:false,alert};
 }finally{clearTimeout(timer);}
}

export async function recoverReviewedSessionOutcomes({store,api,backupEnabled=false}){
 if(!api||store._backupWritesPaused||(backupEnabled&&!store._sweepsStarted))return {skipped:true};
 let recovered=0;
 for(const [key,record]of Object.entries(store.state.maint||{})){
  if(!key.startsWith('preview-publication:')||!record.chatId||!record.messageId||!['claimed','uncertain','claim-backup-unverified','published-backup-unverified','channel-send-failed'].includes(record.state))continue;
  if(record.state==='claimed'){record.state='uncertain';record.interruptedAt=Date.now();store.persist();}
  try{await api.editMessageText(record.chatId,record.messageId,record.state==='published-backup-unverified'?'نُشر الخبر لكن حفظ القرار غير مؤكد. لا تعِد النشر.':'نتيجة النشر غير مؤكدة أو موقوفة بعد انقطاع. أُوقفت إعادة المحاولة حتى المراجعة.',{reply_markup:{inline_keyboard:[]}});recovered++;}catch{}
 }
 if(backupEnabled&&store.backup)await store.flushBackup(true);
 return {recovered};
}
