import {MAX_QUEUE} from './config.js';
const key=id=>'mybus-driver-queue:'+id;
export function readQueue(id){try{return JSON.parse(localStorage.getItem(key(id))||'[]')}catch{return []}}
export function enqueue(id,ping){const q=readQueue(id);if(q.length>=MAX_QUEUE)throw new Error('Queue full');q.push(ping);localStorage.setItem(key(id),JSON.stringify(q))}
export async function flushQueue(id,send){let q=readQueue(id);while(q.length&&globalThis.navigator?.onLine!==false){await send(q[0]);const first=q[0].id;q=readQueue(id);if(q[0]?.id===first){q.shift();localStorage.setItem(key(id),JSON.stringify(q))}}return q.length}
