import {parentPort,workerData} from 'node:worker_threads';
import {inflateSync,deflateSync} from 'node:zlib';
// Dedicated CPU task. Sync zlib here never occupies the app's shared async pool.
try{const raw=inflateSync(Buffer.from(workerData),{maxOutputLength:32*1024*1024});const packed=deflateSync(raw,{level:8});if(!raw.equals(inflateSync(packed,{maxOutputLength:32*1024*1024})))throw Error('roundtrip');parentPort.postMessage(packed);}catch{parentPort.postMessage(null);}
