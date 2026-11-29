import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
import {selectedAlertZones} from './places.js';
export const ID1690='6a01bd2d-086d-44ae-acf0-48563b54bf4c';
const key='1690-administrative-zone-correction',source='https://t.me/ajasyr/126019';
export function candidate1690(a){
 if(a?.id!==ID1690||a.channel_message_id!==1690||a.timestamp!=='2026-11-29T13:32:36.709Z'||a.type!=='death'||a.location?.latitude!==33.46466||a.location?.longitude!==36.20175||a.place?.governorate!=='08'||a.extra?.length||!a.meta?.newsSources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('معضمية الشام')||!a.description_en?.includes('Damascus countryside'))return null;
 const b=structuredClone(a);b.extra=[];b.zones=selectedAlertZones(b);
 b.meta={...b.meta,administrativeZone1690:{source,reference:'English administrative countryside label is not Damascus city'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1690({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1690),b=candidate1690(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.['5ed5f7c022'];
 if(d?.alertId!==ID1690||d?.postId!==1690||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={extra:[],zones:b.zones,meta:b.meta};
 store.updateAlert(ID1690,patch);d.extra=[];d.locationCorrection={at:Date.now(),kind:'english-administrative-label-not-city',post:1690};
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1690,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1690,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1690-corrected.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1690)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1690};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1690};}
}
