import type { SQLiteDatabase } from 'expo-sqlite';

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
    async saveInvestments(investments, { removeDemo }) {
      const db = await database();
      await db.withTransactionAsync(async () => {
        if (removeDemo) await db.runAsync('DELETE FROM investments WHERE isDemo = 1', []);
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
      });
    },
    async deleteInvestments(which) {
      const db = await database();
      // One statement, so that either all of them go or none does.
      if (which === 'all') await db.runAsync('DELETE FROM investments', []);
      else if (which === 'demo') await db.runAsync('DELETE FROM investments WHERE isDemo = 1', []);
      else {
        await db.runAsync(
          `DELETE FROM investments WHERE id IN (${which.map(() => '?').join(', ')})`,
          [...which],
        );
      }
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
