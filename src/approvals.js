import { randomUUID } from 'node:crypto';

export class Approvals {
  constructor(changed, timeout = 300000) { this.pending = new Map(); this.changed = changed; this.timeout = timeout; }
  list() { return [...this.pending.values()].map(({resolve,timer,signal,abort,...item}) => item); }
  request({actor,operation,details,signal}) {
    if (signal?.aborted) return Promise.reject(new Error('Task stopped.'));
    return new Promise((resolve,reject) => {
      const id = randomUUID();
      const finish = approved => {
        clearTimeout(item.timer); signal?.removeEventListener('abort', item.abort);
        this.pending.delete(id); this.changed();
        approved ? resolve() : reject(new Error('Action was declined, stopped, or expired.'));
      };
      const item = {id,actor,operation,details,createdAt:new Date().toISOString(),resolve:finish,signal,abort:()=>finish(false)};
      item.timer = setTimeout(() => finish(false), this.timeout);
      this.pending.set(id,item); signal?.addEventListener('abort',item.abort,{once:true}); this.changed();
    });
  }
  resolve(id, approved) {
    const item = this.pending.get(id);
    if (!item) throw new Error('This approval has expired.');
    item.resolve(approved === true); return {approved:approved === true};
  }
  close() { for (const item of [...this.pending.values()]) item.resolve(false); }
}
