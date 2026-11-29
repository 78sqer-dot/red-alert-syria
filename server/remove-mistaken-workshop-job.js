import {deleteJobListing,jobsState}from'./jobs.js';
export async function removeMistakenWorkshopJob({store,backupEnabled,api}){
 if(!store.backup||!backupEnabled||store._backupWritesPaused)return {skipped:true,reason:'backup-not-ready'};
 const j=jobsState(store.state),id='b31c4db5f415f6',row=j.pending[id]||j.published[id];
 if(j.deleted[id])return {state:'deleted',id};
 if(!row)return {skipped:true,reason:'absent'};
 if(row.sourceKey!=='telegram:sana_gov:192918'||row.fingerprint!=='01d69ed89d387fa343725d3e')return {skipped:true,reason:'revision-conflict'};
 const cards=[...(row.cards||[])];const result=deleteJobListing(id,j,null);if(!result.ok)return {skipped:true,reason:'delete-failed'};
 j.decisions[id].reason='owner-request-non-vacancy-workshop';store.persist();
 if(!await store.flushBackup(true))return {state:'deletion-backup-unverified',id};
 for(const[chat,mid]of cards){try{await api.deleteMessage(chat,mid);}catch{j.cleanupCards.push([chat,mid]);}}
 store.persist();await store.flushBackup(true);return {state:'deleted',id};
}
