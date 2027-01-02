import type { SQLiteDatabase } from 'expo-sqlite';

import type { HistoryEntry } from '@/portfolio/history';
import type { EditableField, ExchangeRates, Investment, Rates } from '@/portfolio/types';

import type { PortfolioStorage } from './types';

/** The part of expo-sqlite used here. Tests provide it on top of Node's own SQLite. */
export type Database = Pick<
  SQLiteDatabase,
  'execAsync' | 'getFirstAsync' | 'withTransactionAsync'
> & {
  runAsync(source: string, params: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(source: string): Promise<T[]>;
};

/** Each entry moves the database up one version. Never edit one that has been released: add one. */
const MIGRATIONS = [
  `CREATE TABLE investments (
     id TEXT PRIMARY KEY NOT NULL,
     platform TEXT NOT NULL,
     company TEXT NOT NULL,
     industry TEXT NOT NULL,
     country TEXT NOT NULL,
     date TEXT NOT NULL,
     instrument TEXT NOT NULL,
     currency TEXT NOT NULL,
     amountInvested REAL NOT NULL,
     shares REAL,
     sharePrice REAL,
     currentValue REAL,
     valuationDate TEXT,
     status TEXT NOT NULL,
     proceeds REAL,
     isDemo INTEGER NOT NULL
   );
   CREATE TABLE rates (
     currency TEXT PRIMARY KEY NOT NULL,
     euros REAL NOT NULL
   );`,
  `ALTER TABLE rates ADD COLUMN date TEXT;
   ALTER TABLE rates ADD COLUMN fetchedAt INTEGER;`,
  // `edited` has the names of the fields that were set by hand, separated by spaces. Nothing could
  // be changed by hand before, so every stored date is the one that came with the investment.
  `ALTER TABLE investments ADD COLUMN edited TEXT NOT NULL DEFAULT '';
   ALTER TABLE investments ADD COLUMN downloadDate TEXT NOT NULL DEFAULT '';
   UPDATE investments SET downloadDate = date;`,
  `ALTER TABLE investments ADD COLUMN campaignLink TEXT NOT NULL DEFAULT '';
   ALTER TABLE investments ADD COLUMN companyWebsite TEXT NOT NULL DEFAULT '';`,
  // Starts with the values that are there. Without a valuation date they count from today.
  `CREATE TABLE history (
     investmentId TEXT NOT NULL,
     position INTEGER NOT NULL,
     date TEXT NOT NULL,
     currentValue REAL,
     status TEXT NOT NULL,
     proceeds REAL,
     PRIMARY KEY (investmentId, position)
   );
   INSERT INTO history (investmentId, position, date, currentValue, status, proceeds)
     SELECT id, 0, COALESCE(valuationDate, date('now', 'localtime')), currentValue, status, proceeds
     FROM investments
     WHERE currentValue IS NOT NULL OR status <> 'active' OR proceeds IS NOT NULL;`,
];

const FIELDS = [
  'id',
  'platform',
  'company',
  'industry',
  'country',
  'date',
  'instrument',
  'currency',
  'amountInvested',
  'shares',
  'sharePrice',
  'currentValue',
  'valuationDate',
  'status',
  'proceeds',
  'campaignLink',
  'companyWebsite',
  'downloadDate',
  'edited',
  'isDemo',
] as const satisfies readonly (keyof Investment)[];

const FORGET_DELETED = 'DELETE FROM history WHERE investmentId NOT IN (SELECT id FROM investments)';

type InvestmentRow = Omit<Investment, 'edited' | 'isDemo'> & { edited: string; isDemo: number };

async function migrate(db: Database): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version > MIGRATIONS.length) {
    throw new Error('This data was saved by a newer version of the app. Update the app to open it.');
  }
  for (let next = version; next < MIGRATIONS.length; next++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[next]!);
      await db.execAsync(`PRAGMA user_version = ${next + 1}`);
    });
  }
}

export function createSqliteStorage(open: () => Promise<Database>): PortfolioStorage {
  let ready: Promise<Database> | null = null;
  const database = () => {
    ready ??= open()
      .then(async (db) => {
        await migrate(db);
        return db;
      })
      .catch((error: unknown) => {
        ready = null; // so that "Try again" really tries again
        throw error;
      });
    return ready;
  };

  return {
    async getInvestments() {
      const db = await database();
      const rows = await db.getAllAsync<InvestmentRow>(
        `SELECT ${FIELDS.join(', ')} FROM investments ORDER BY date, id`,
      );
      return rows.map((row) => ({
        ...row,
        edited: row.edited ? (row.edited.split(' ') as EditableField[]) : [],
        isDemo: row.isDemo === 1,
      }));
    },
    async getHistories() {
      const db = await database();
      const rows = await db.getAllAsync<HistoryEntry & { investmentId: string }>(
        `SELECT investmentId, date, currentValue, status, proceeds FROM history
         ORDER BY investmentId, position`,
      );
      const histories: Record<string, HistoryEntry[]> = {};
      for (const { investmentId, ...entry } of rows) (histories[investmentId] ??= []).push(entry);
      return histories;
    },
    async saveInvestments(investments, { removeDemo, histories = {} }) {
      const db = await database();
      await db.withTransactionAsync(async () => {
        if (removeDemo) await db.runAsync('DELETE FROM investments WHERE isDemo = 1', []);
        await db.runAsync(FORGET_DELETED, []);
        for (const investment of investments) {
          await db.runAsync(
            `INSERT OR REPLACE INTO investments (${FIELDS.join(', ')})
             VALUES (${FIELDS.map(() => '?').join(', ')})`,
            FIELDS.map((field) => {
              const value = investment[field];
              if (Array.isArray(value)) return value.join(' ');
              return typeof value === 'boolean' ? Number(value) : value;
            }),
          );
        }
        for (const [id, entries] of Object.entries(histories)) {
          await db.runAsync('DELETE FROM history WHERE investmentId = ?', [id]);
          for (const [position, { date, currentValue, status, proceeds }] of entries.entries()) {
            await db.runAsync(
              `INSERT INTO history (investmentId, position, date, currentValue, status, proceeds)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [id, position, date, currentValue, status, proceeds],
            );
          }
        }
      });
    },
    async deleteInvestments(which) {
      const db = await database();
      await db.withTransactionAsync(async () => {
        if (which === 'all') await db.runAsync('DELETE FROM investments', []);
        else if (which === 'demo') await db.runAsync('DELETE FROM investments WHERE isDemo = 1', []);
        else {
          await db.runAsync(
            `DELETE FROM investments WHERE id IN (${which.map(() => '?').join(', ')})`,
            [...which],
          );
        }
        await db.runAsync(FORGET_DELETED, []);
      });
    },
    async getRates() {
      const db = await database();
      const rows = await db.getAllAsync<{
        currency: keyof Rates;
        euros: number;
        date: string | null;
        fetchedAt: number | null;
      }>('SELECT currency, euros, date, fetchedAt FROM rates');
      return {
        rates: Object.fromEntries(rows.map((row) => [row.currency, row.euros])),
        date: rows[0]?.date ?? null,
        fetchedAt: rows[0]?.fetchedAt ?? null,
      };
    },
    // One statement and no transaction: rates are saved in the background, and a second transaction
    // on the same connection would make an import that is running at that moment fail.
    async saveRates({ rates, date, fetchedAt }: ExchangeRates) {
      const db = await database();
      const entries = Object.entries(rates);
      if (entries.length === 0) return;
      await db.runAsync(
        `INSERT OR REPLACE INTO rates (currency, euros, date, fetchedAt)
         VALUES ${entries.map(() => '(?, ?, ?, ?)').join(', ')}`,
        entries.flatMap(([currency, euros]) => [currency, euros, date, fetchedAt]),
      );
    },
  };
}
