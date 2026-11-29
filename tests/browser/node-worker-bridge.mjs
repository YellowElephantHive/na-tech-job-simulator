// Runs the actual browser worker modules in Node threads for CI. Browser QA
// separately exercises native Web Workers, module loading and structured clone.
import {parentPort,workerData} from 'node:worker_threads';
globalThis.self=globalThis;
globalThis.postMessage=data=>parentPort.postMessage(data);
await import(workerData.url);
parentPort.on('message',data=>self.onmessage({data}));
