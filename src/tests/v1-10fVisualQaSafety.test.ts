import * as fs from 'fs';
import * as path from 'path';
import { VISUAL_QA_DB_FLAG } from '../data/db/dbIdentity';
import { ensureVisualQaSeed, VISUAL_QA_PROFILE_PSEUDO, VisualQaSeedRejectedError } from '../qa/visualQaSeed';
import { requireVisualQaDatabase } from '../qa/visualQaDb';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const ROOT = path.join(__dirname, '../..');

suite('V1-10F — F00 isolation base QA', () => {
  let t: TestDb;
  let prevQa: string | undefined;

  beforeEach(async () => {
    prevQa = process.env.EXPO_PUBLIC_VISUAL_QA;
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p-personal', 'Joueur réel', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
  });
  afterEach(() => {
    t.close();
    if (prevQa === undefined) delete process.env.EXPO_PUBLIC_VISUAL_QA;
    else process.env.EXPO_PUBLIC_VISUAL_QA = prevQa;
  });

  async function markQaDb() {
    await t.db.runAsync(
      `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      VISUAL_QA_DB_FLAG,
    );
  }

  test('ensureVisualQaSeed refuse sans EXPO_PUBLIC_VISUAL_QA', async () => {
    delete process.env.EXPO_PUBLIC_VISUAL_QA;
    await markQaDb();
    await expect(ensureVisualQaSeed('rodeur', t.db)).rejects.toMatchObject({ code: 'not_qa_build' });
  });

  test('ensureVisualQaSeed refuse sur base non marquée QA', async () => {
    process.env.EXPO_PUBLIC_VISUAL_QA = '1';
    await expect(ensureVisualQaSeed('rodeur', t.db)).rejects.toMatchObject({ code: 'not_qa_database' });
  });

  test('base personnelle inchangée après tentative de seed', async () => {
    process.env.EXPO_PUBLIC_VISUAL_QA = '1';
    const goalsBefore = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM goal_definitions`))?.c);
    const pseudoBefore = (
      await t.db.getFirstAsync<{ pseudo: string }>(`SELECT pseudo FROM profiles WHERE id = 'p-personal'`)
    )?.pseudo;
    await expect(ensureVisualQaSeed('rodeur', t.db)).rejects.toBeInstanceOf(VisualQaSeedRejectedError);
    const goalsAfter = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM goal_definitions`))?.c);
    const pseudoAfter = (
      await t.db.getFirstAsync<{ pseudo: string }>(`SELECT pseudo FROM profiles WHERE id = 'p-personal'`)
    )?.pseudo;
    expect(goalsAfter).toBe(goalsBefore);
    expect(pseudoAfter).toBe(pseudoBefore);
    expect(pseudoAfter).not.toBe(VISUAL_QA_PROFILE_PSEUDO);
  });

  test('seed OK sur base QA marquée', async () => {
    process.env.EXPO_PUBLIC_VISUAL_QA = '1';
    await markQaDb();
    await requireVisualQaDatabase(t.db);
    await ensureVisualQaSeed('rodeur', t.db);
    const profile = await t.db.getFirstAsync<{ pseudo: string }>(`SELECT pseudo FROM profiles LIMIT 1`);
    expect(profile?.pseudo).toBe(VISUAL_QA_PROFILE_PSEUDO);
    const goals = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM goal_definitions`))?.c);
    expect(goals).toBeGreaterThanOrEqual(3);
  });
});

describe('V1-10F — F00 harness & verify scripts', () => {
  test('visual-preview — seed uniquement EXPO_PUBLIC_VISUAL_QA', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/tools/visual-preview.tsx'), 'utf8');
    expect(src).toMatch(/VISUAL_QA_SEED_ENABLED/);
    expect(src).toMatch(/EXPO_PUBLIC_VISUAL_QA === '1'/);
  });

  test('VisualQaHarness — loading / error / ready', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaHarness.tsx'), 'utf8');
    expect(src).toMatch(/visual-qa-loading/);
    expect(src).toMatch(/visual-qa-error/);
    expect(src).toMatch(/visual-qa-ready/);
  });

  test('capture — échec si marqueur scroll manquant (obligatoire)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/visual-qa-capture.mjs'), 'utf8');
    expect(src).toMatch(/scroll-marker obligatoire manquant/);
  });

  test('qa-visual-verify — signature PNG & hash', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/qa-visual-verify.mjs'), 'utf8');
    expect(src).toMatch(/PNG_SIG/);
    expect(src).toMatch(/scroll-marker-missing/);
  });

  test('dbIdentity — fichier QA séparé', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/data/db/dbIdentity.ts'), 'utf8');
    expect(src).toMatch(/lifequest-visual-qa\.db/);
    expect(src).toMatch(/lifequest\.db/);
  });
});