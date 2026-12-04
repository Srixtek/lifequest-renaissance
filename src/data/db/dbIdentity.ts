/** Fichier SQLite personnel (hors captures QA). */
export const PERSONAL_DB_FILENAME = 'lifequest.db';

/** Base isolée pour le pipeline EXPO_PUBLIC_VISUAL_QA=1 (jamais le fichier personnel). */
export const VISUAL_QA_DB_FILENAME = 'lifequest-visual-qa.db';

/** Base isolée APK internalqa (émulateur CI uniquement). */
export const INTERNAL_QA_DB_FILENAME = 'lifequest-internal-qa.db';

export const VISUAL_QA_DB_FLAG = 'visual_qa_database';
export const INTERNAL_QA_DB_FLAG = 'internal_qa_database';

export function isVisualQaBuild(): boolean {
  return process.env.EXPO_PUBLIC_VISUAL_QA === '1';
}

export function isAndroidInternalQaBuild(): boolean {
  return process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA === '1';
}

export function activeDbFilenameForRuntime(): string {
  if (isVisualQaBuild()) return VISUAL_QA_DB_FILENAME;
  if (isAndroidInternalQaBuild()) return INTERNAL_QA_DB_FILENAME;
  return PERSONAL_DB_FILENAME;
}