import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1703='a3c0a3e4-d81d-4ce7-8031-3125d1f45a07';
const key='1703-source-report-title',source='https://t.me/AbomosaabSharkea/183423';
export function candidate1703(a){
 if(a?.id!==ID1703||a.channel_message_id!==1703||a.timestamp!=='2026-11-29T22:13:57.423Z'||a.type!=='arrest'||a.location!==null||!a.meta?.newsSources?.some(s=>s.url===source))return null;
 const b=structuredClone(a);b.title='تقرير محلي: توقيف مشتبه به في الرقة';b.title_en='Local report: suspect arrested in Raqqa';
 b.meta={...b.meta,channelTitle:b.title};b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1703({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1703),b=candidate1703(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.['e539b9811e'];
 if(d?.alertId!==ID1703||d?.postId!==1703||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={title:b.title,title_en:b.title_en,meta:b.meta};store.updateAlert(ID1703,patch);
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1703,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1703,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1703-road.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1703)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1703};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1703};}
}
