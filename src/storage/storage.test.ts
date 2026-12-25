import { DatabaseSync } from 'node:sqlite';

import { demoInvestments } from '@/portfolio/demo-data';

import { createMemoryStorage } from './memory';
import { createSqliteStorage, type Database } from './sqlite';

/** The same calls as expo-sqlite, on Node's SQLite, so that the real SQL runs in these tests. */
function nodeDatabase(db = new DatabaseSync(':memory:')): Database {
  return {
    async execAsync(source) {
      db.exec(source);
    },
    async runAsync(source, params) {
      return db.prepare(source).run(...params);
    },
    async getAllAsync<T>(source: string) {
      return db.prepare(source).all() as T[];
    },
    async getFirstAsync<T>(source: string) {
      return (db.prepare(source).get() ?? null) as T | null;
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

const demo = demoInvestments();
const real = demo.slice(0, 3).map((item) => ({ ...item, id: `real ${item.id}`, isDemo: false }));

describe.each([
  ['memory', () => createMemoryStorage()],
  ['sqlite', () => createSqliteStorage(async () => nodeDatabase())],
])('%s storage', (_name, create) => {
  test('starts empty', async () => {
    const storage = create();
    expect(await storage.getInvestments()).toEqual([]);
    expect(await storage.getRates()).toEqual({});
  });

  test('returns what was saved, oldest first', async () => {
    const storage = create();
    await storage.saveInvestments(demo, { removeDemo: false });
    const saved = await storage.getInvestments();
    expect(saved).toHaveLength(demo.length);
    expect(saved).toEqual(expect.arrayContaining(demo));
    expect(saved.map((item) => item.date)).toEqual(demo.map((item) => item.date).sort());
  });

  test('replaces an investment with the same id instead of adding another', async () => {
    const storage = create();
    await storage.saveInvestments(real, { removeDemo: false });
    await storage.saveInvestments([{ ...real[0]!, currentValue: 9.99 }], { removeDemo: false });
    const saved = await storage.getInvestments();
    expect(saved).toHaveLength(real.length);
    expect(saved.find((item) => item.id === real[0]!.id)?.currentValue).toBe(9.99);
  });

  test('removes demo data without touching real data', async () => {
    const storage = create();
    await storage.saveInvestments(demo, { removeDemo: false });
    await storage.saveInvestments(real, { removeDemo: true });
    expect(await storage.getInvestments()).toHaveLength(real.length);
    await storage.saveInvestments(demo, { removeDemo: false });
    await storage.deleteInvestments('demo');
    expect(await storage.getInvestments()).toHaveLength(real.length);
    await storage.deleteInvestments('all');
    expect(await storage.getInvestments()).toEqual([]);
  });

  test('remembers and clears exchange rates', async () => {
    const storage = create();
    await storage.saveRates({ GBP: 1.17, USD: 0.92 });
    expect(await storage.getRates()).toEqual({ GBP: 1.17, USD: 0.92 });
    await storage.saveRates({ USD: 0.9 });
    expect(await storage.getRates()).toEqual({ USD: 0.9 });
  });
});

describe('sqlite storage only', () => {
  test('opens an existing database without losing data', async () => {
    const db = new DatabaseSync(':memory:');
    await createSqliteStorage(async () => nodeDatabase(db)).saveInvestments(real, { removeDemo: false });
    const reopened = createSqliteStorage(async () => nodeDatabase(db));
    expect(await reopened.getInvestments()).toHaveLength(real.length);
  });

  test('saves nothing when one row fails', async () => {
    const storage = createSqliteStorage(async () => nodeDatabase());
    const broken = { ...real[1]!, company: null as unknown as string };
    await expect(storage.saveInvestments([real[0]!, broken], { removeDemo: false })).rejects.toThrow();
    expect(await storage.getInvestments()).toEqual([]);
  });

  test('refuses data from a newer version of the app', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA user_version = 99');
    const storage = createSqliteStorage(async () => nodeDatabase(db));
    await expect(storage.getInvestments()).rejects.toThrow('newer version');
  });

  test('tries again after failing to open', async () => {
    let attempts = 0;
    const storage = createSqliteStorage(async () => {
      if (attempts++ === 0) throw new Error('locked');
      return nodeDatabase();
    });
    await expect(storage.getInvestments()).rejects.toThrow('locked');
    expect(await storage.getInvestments()).toEqual([]);
  });
});
