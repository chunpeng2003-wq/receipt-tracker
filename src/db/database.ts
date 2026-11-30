import * as SQLite from 'expo-sqlite';
import { DEFAULT_CATEGORIES } from '@/constants/categories';
import { DEFAULT_APP_SETTINGS, SCHEMA_SQL } from '@/db/schema';

const DB_NAME = 'receipt_tracker.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function initializeDatabase(
  dbOverride?: SQLite.SQLiteDatabase
): Promise<SQLite.SQLiteDatabase> {
  const db = dbOverride ?? (await SQLite.openDatabaseAsync(DB_NAME));
  await db.execAsync(SCHEMA_SQL);

  for (const cat of DEFAULT_CATEGORIES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO categories (id, name, icon, color, is_default) VALUES (?, ?, ?, ?, ?)`,
      [cat.id, cat.name, cat.icon, cat.color, cat.isDefault ? 1 : 0]
    );
  }

  for (const [key, value] of Object.entries(DEFAULT_APP_SETTINGS)) {
    await db.runAsync(
      `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
      [key, value]
    );
  }

  return db;
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (!initPromise) {
    initPromise = initializeDatabase().then((db) => {
      dbInstance = db;
      return db;
    });
  }
  return initPromise;
}
