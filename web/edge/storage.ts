// For tests: a Durable Object's storage and its namespace, on Node's own SQLite.
import { DatabaseSync } from 'node:sqlite';
import { Coordinator, type Storage } from './coordinator.ts';

export function storage(): Storage {
  const db = new DatabaseSync(':memory:');
  return {
    sql: { exec: (query, ...values) => ({ toArray: () => db.prepare(query).all(...values) as any }) },
    transactionSync(run) {
      db.exec('BEGIN');
      try {
        const result = run();
        db.exec('COMMIT');
        return result;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

/** What worker.ts is given for it. Each name has one, made anew for every request, as if it had been stopped since. */
export function namespace() {
  const kept = new Map<string, Storage>();
  return {
    getByName(name: string) {
      if (!kept.has(name)) kept.set(name, storage());
      const coordinator = new Coordinator({ storage: kept.get(name)! });
      return { fetch: (url: string, init?: RequestInit) => coordinator.fetch(new Request(url, init)) };
    },
  };
}
