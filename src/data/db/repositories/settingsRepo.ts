import type { Db } from '../client';

const UI_THEME_KEY = 'ui_theme';

export async function getSetting(db: Db, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(db: Db, key: string, value: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

export async function getUiThemeId(db: Db): Promise<string | null> {
  return getSetting(db, UI_THEME_KEY);
}

export async function setUiThemeId(db: Db, themeId: string): Promise<void> {
  await setSetting(db, UI_THEME_KEY, themeId);
}