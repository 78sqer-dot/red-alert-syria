import {InputFile,InputMediaBuilder} from 'grammy';
// Only confirmed text fallback posts since the reported incident. Never repost.
export async function recoverSnapshots({store,api,channel,render,caption,keyboard,now=Date.now()}){
 if(!store.backup||store._backupWritesPaused)return[];
 const results=[];
 for(const a of store.state.alerts||[]){
  if(a.source!=='news'||a.channel_media!=='text'||a.channel_delivery?.status!=='confirmed'||!Number.isInteger(a.channel_message_id)||a.channel_snapshot?.status!=='generation-failed'||Date.parse(a.timestamp)<Date.parse('2026-11-29T15:17:00Z'))continue;
  if(a.snapshotRecovery?.state==='claimed'||a.snapshotRecovery?.state==='uncertain'||a.snapshotRecovery?.state==='done'||(a.snapshotRecovery?.attempts||0)>=3||now-(a.snapshotRecovery?.at||0)<300000)continue;
  let png;try{png=await render(a);}catch{a.snapshotRecovery={state:'generation-failed',at:now,attempts:(a.snapshotRecovery?.attempts||0)+1};store.persist();await store.flushBackup(true);results.push({post:a.channel_message_id,state:'generation-failed'});continue;}
  if(!(store.state.alerts||[]).includes(a)||a.channel_media!=='text'||a.channel_snapshot?.status!=='generation-failed')continue;
  a.snapshotRecovery={state:'claimed',at:now,attempts:(a.snapshotRecovery?.attempts||0)+1};store.persist();if(!await store.flushBackup(true)){results.push({post:a.channel_message_id,state:'claim-unverified'});continue;}
  try{const m=await api.editMessageMedia(channel,a.channel_message_id,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-map.png'),{caption:caption(a),parse_mode:'HTML'}),{reply_markup:keyboard(a)});if(m?.message_id!==a.channel_message_id)throw Error('result unverified');a.channel_media='photo';a.channel_snapshot={...a.channel_snapshot,status:'sent',recoveredAt:now};a.snapshotRecovery.state='done';store.persist();results.push({post:a.channel_message_id,state:await store.flushBackup(true)?'done':'final-backup-unverified'});}catch{a.snapshotRecovery.state='uncertain';store.persist();await store.flushBackup(true);results.push({post:a.channel_message_id,state:'uncertain'});}
 }
 return results;
}
