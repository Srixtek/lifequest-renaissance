export type SQLiteDatabase = {
  execAsync: (sql: string, args?: unknown[]) => Promise<void>;
  runAsync: (sql: string, args?: unknown[]) => Promise<{ changes: number; lastInsertRowId: number }>;
  getFirstAsync: <T>(sql: string, args?: unknown[]) => Promise<T | null>;
  getAllAsync: <T>(sql: string, args?: unknown[]) => Promise<T[]>;
  closeAsync: () => Promise<void>;
};

const noopDb: SQLiteDatabase = {
  async execAsync() {},
  async runAsync() {
    return { changes: 0, lastInsertRowId: 0 };
  },
  async getFirstAsync() {
    return null;
  },
  async getAllAsync() {
    return [];
  },
  async closeAsync() {},
};

export async function openDatabaseAsync(): Promise<SQLiteDatabase> {
  return noopDb;
}