// Presentation only. Map visibility remains governed by the unchanged retention clock.
export function retainedWarningNotEnded(a){return !!a?.source_lifecycle && !a.source_lifecycle.sourceWithdrawn && a.source_lifecycle.periods?.some(p=>!['ended-exact','elapsed-by-date'].includes(p.state));}
export function alertStatusLabel(a,lang,active,ended){return !a.is_active&&retainedWarningNotEnded(a)?(lang==='ar'?'مؤرشف؛ الفترة الجوية لم تنتهِ':'Archived; weather period not ended'):a.is_active?active:ended;}
