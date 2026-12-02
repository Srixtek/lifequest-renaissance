/** Fichier SQLite personnel (hors captures QA). */
export const PERSONAL_DB_FILENAME = 'lifequest.db';

/** Base isolée pour le pipeline EXPO_PUBLIC_VISUAL_QA=1 (jamais le fichier personnel). */
export const VISUAL_QA_DB_FILENAME = 'lifequest-visual-qa.db';

export const VISUAL_QA_DB_FLAG = 'visual_qa_database';

export function isVisualQaBuild(): boolean {
  return process.env.EXPO_PUBLIC_VISUAL_QA === '1';
}

export function activeDbFilenameForRuntime(): string {
  return isVisualQaBuild() ? VISUAL_QA_DB_FILENAME : PERSONAL_DB_FILENAME;
}