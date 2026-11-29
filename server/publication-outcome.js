// Restored claims are not proof of failure or of a send. Never release them for retry.
export function reconcileInterruptedPublication(draft, now=Date.now()) {
 if(draft?.status!=='publishing'||draft.nativeReview?.result!=='claimed')return false;
 draft.nativeReview={...draft.nativeReview,result:'uncertain',interruptedAt:now};
 draft.priorEditorialHoldReason ||= draft.editorialHoldReason || null;
 draft.editorialHold=true;draft.editorialHoldReason='send-needs-reconciliation';draft.dayAutoAt=null;
 return true;
}
export function publicationOutcome(d,lang='ar') {
 const en=lang==='en';
 if(d?.nativeReview?.result==='published-backup-unverified')return en?'Published, but saving the final decision is unconfirmed. Do not retry.':'نُشر الخبر لكن حفظ القرار غير مؤكد. لا تعِد النشر.';
 if(d?.status!=='publishing')return '';
 if(d.nativeReview?.result==='channel-send-failed')return en?'Saved on the map; the channel rejected delivery. No automatic retry.':'حُفظ على الخريطة، لكن القناة رفضت الإرسال. لا إعادة محاولة تلقائية.';
 if(d.editorialHoldReason==='claim-not-durable')return en?'Sending did not start because the saved claim was not confirmed. Retry is blocked until checked.':'لم يبدأ الإرسال لأن حفظ حجز المسودة لم يتأكد. أُوقفت إعادة المحاولة حتى التحقق.';
 if(d.nativeReview?.result==='claimed')return en?'The publication request is still being checked. No confirmed result yet. Do not retry.':'طلب النشر قيد التحقق. لا توجد نتيجة مؤكدة بعد. لا تكرر المحاولة.';
 return en?'Publication outcome is unconfirmed after an interruption or send error. Retry is blocked until reconciled.':'نتيجة النشر غير مؤكدة بعد انقطاع أو خطأ إرسال. أُوقفت إعادة المحاولة حتى مطابقة سجل القناة.';
}
