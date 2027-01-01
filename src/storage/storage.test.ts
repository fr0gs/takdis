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
    expect(await storage.getRates()).toEqual({ rates: {}, date: null, fetchedAt: null });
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

  test('remembers the links', async () => {
    const storage = create();
    const linked = {
      ...real[0]!,
      campaignLink: 'https://example.com/campaign',
      companyWebsite: 'https://example.com',
    };
    await storage.saveInvestments([linked], { removeDemo: false });
    expect(await storage.getInvestments()).toEqual([linked]);
  });

  test('remembers which fields were set by hand', async () => {
    const storage = create();
    const changed = { ...real[0]!, shares: 12, edited: ['date' as const, 'shares' as const] };
    await storage.saveInvestments([changed, real[1]!], { removeDemo: false });
    expect(await storage.getInvestments()).toEqual(expect.arrayContaining([changed, real[1]]));
  });

  test('deletes the investments with the given ids, and no other', async () => {
    const storage = create();
    await storage.saveInvestments(real, { removeDemo: false });
    await storage.deleteInvestments([real[0]!.id, real[2]!.id]);
    expect(await storage.getInvestments()).toEqual([real[1]]);
    await storage.deleteInvestments([]);
    expect(await storage.getInvestments()).toEqual([real[1]]);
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

  test('remembers and replaces exchange rates', async () => {
    const storage = create();
    const first = { rates: { GBP: 1.17, USD: 0.92 }, date: '2026-03-01', fetchedAt: 1_700_000_000_000 };
    await storage.saveRates(first);
    expect(await storage.getRates()).toEqual(first);
    const second = { rates: { GBP: 1.2, USD: 0.9 }, date: '2026-03-02', fetchedAt: 1_700_100_000_000 };
    await storage.saveRates(second);
    expect(await storage.getRates()).toEqual(second);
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

  test('keeps rates typed in an older version, without a date', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE investments (id TEXT PRIMARY KEY NOT NULL, date TEXT NOT NULL);
      CREATE TABLE rates (currency TEXT PRIMARY KEY NOT NULL, euros REAL NOT NULL);
      INSERT INTO rates VALUES ('GBP', 1.15);
      PRAGMA user_version = 1;`);
    const storage = createSqliteStorage(async () => nodeDatabase(db));
    expect(await storage.getRates()).toEqual({ rates: { GBP: 1.15 }, date: null, fetchedAt: null });
  });

  test('adds the columns for hand changes to investments that are already there', async () => {
    const db = new DatabaseSync(':memory:');
    // The database as the last release left it.
    db.exec(`CREATE TABLE investments (id TEXT PRIMARY KEY NOT NULL, platform TEXT NOT NULL,
        company TEXT NOT NULL, industry TEXT NOT NULL, country TEXT NOT NULL, date TEXT NOT NULL,
        instrument TEXT NOT NULL, currency TEXT NOT NULL, amountInvested REAL NOT NULL, shares REAL,
        sharePrice REAL, currentValue REAL, valuationDate TEXT, status TEXT NOT NULL, proceeds REAL,
        isDemo INTEGER NOT NULL);
      CREATE TABLE rates (currency TEXT PRIMARY KEY NOT NULL, euros REAL NOT NULL, date TEXT,
        fetchedAt INTEGER);
      INSERT INTO investments VALUES ('old', 'wefunder', 'Accordion Test Orchard', '', '',
        '2025-03-12', '', 'USD', 100, NULL, NULL, 100, NULL, 'active', NULL, 0);
      PRAGMA user_version = 2;`);
    const storage = createSqliteStorage(async () => nodeDatabase(db));
    const [investment] = await storage.getInvestments();
    expect(investment).toMatchObject({
      id: 'old',
      amountInvested: 100,
      date: '2025-03-12',
      downloadDate: '2025-03-12',
      edited: [],
      campaignLink: '',
      companyWebsite: '',
    });
    await storage.saveInvestments([{ ...investment!, edited: ['date'] }], { removeDemo: false });
    expect((await storage.getInvestments())[0]?.edited).toEqual(['date']);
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
