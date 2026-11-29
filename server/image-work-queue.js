export function createImageWorkQueue(){let tail=Promise.resolve();return work=>{const next=tail.catch(()=>{}).then(work);tail=next;return next;};}
export const imageWork=createImageWorkQueue();
