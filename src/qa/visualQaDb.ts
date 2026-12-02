import type { Db } from '../data/db/client';
import { getDb, isVisualQaDatabase } from '../data/db/client';
import { isVisualQaBuild } from '../data/db/dbIdentity';

export class VisualQaSeedRejectedError extends Error {
  readonly code: 'not_qa_build' | 'not_qa_database';

  constructor(code: 'not_qa_build' | 'not_qa_database', message: string) {
    super(message);
    this.name = 'VisualQaSeedRejectedError';
    this.code = code;
  }
}

export async function requireVisualQaDatabase(db: Db): Promise<void> {
  if (!isVisualQaBuild()) {
    throw new VisualQaSeedRejectedError(
      'not_qa_build',
      'Le seed visual QA exige EXPO_PUBLIC_VISUAL_QA=1 (le mode __DEV__ seul ne suffit pas).',
    );
  }
  if (!(await isVisualQaDatabase(db))) {
    throw new VisualQaSeedRejectedError(
      'not_qa_database',
      'Refus du seed : cette connexion SQLite n’est pas la base isolée visual QA.',
    );
  }
}

export async function getVisualQaDb(): Promise<Db> {
  const db = await getDb();
  await requireVisualQaDatabase(db);
  return db;
}