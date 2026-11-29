// Internal review staging only. This module cannot fetch, send or publish anything.
import {planOfficialEnergyReview} from './official-service-review-state.js';
export async function stageOfficialEnergyReview({store,articles,checkedAt}){
 if(!store?.backup||store._backupWritesPaused)return{state:'waiting-backup',queued:0};
 const services=(store.state.svc||={});
 // A failed durability check is retried before accepting another source snapshot.
 if(services.officialEnergyReview?.durabilityPending){
  const ok=await store.flushBackup(true);if(!ok)return{state:'backup-unverified',queued:0};
  services.officialEnergyReview.durabilityPending=false;store.persist();
  return{state:'staged-review-only',queued:0,recovered:true};
 }
 const current=services.officialEnergyReview;
 const plan=planOfficialEnergyReview({state:current?.sourceState,articles,checkedAt});
 const queue={...(current?.queue||{})};let queued=0;
 for(const a of plan.candidates)if(!queue[a.reviewId]){
  queue[a.reviewId]={...a,reviewStatus:'needs-review',publicStatus:null,coordinates:null,createdAt:checkedAt};queued++;
 }
 services.officialEnergyReview={version:1,sourceState:plan.nextState,queue,durabilityPending:true};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified',queued:0};
 services.officialEnergyReview.durabilityPending=false;store.persist();
 // No delivery happens here. A separate reviewed consumer may inspect durable queue entries.
 return{state:plan.baseline?'baseline-saved':'staged-review-only',queued,rejected:plan.rejected.length};
}
