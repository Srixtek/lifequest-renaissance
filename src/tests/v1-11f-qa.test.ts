import fs from 'fs';
import os from 'os';
import path from 'path';
import { LATEST_SCHEMA_VERSION, migrate } from '../data/db/client';
import { BackupExportError, exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
} from '../domain/services/progressionSnapshotService';
import { isoWeekKeyFromLogicalDate } from '../domain/services/personalQuestOccurrence';
import { pornStepConfiguredGold } from '../domain/rules/pornMain';
import { SHARED_DAILY_GOLD_ABSOLUTE_MAX } from '../domain/services/goldDailyCap';
import {
  activatePersonalQuest,
  confirmPersonalQuestManual,
  createPersonalQuest,
  finishPersonalQuestTimer,
  startPersonalQuestTimer,
  updatePersonalQuestDefinition,
} from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as renewableQuestRepo from '../data/db/repositories/renewableQuestRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as profileRepo from '../data/db/repositories/profileRepo';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

async function seedV36Rich(db: Awaited<ReturnType<typeof openNodeSqliteDb>>['db']) {
  await profileRepo.upsertProfile(db, {
    id: 'qa-v36',
    pseudo: 'QA v36',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: 4,
    timezone: TZ,
    createdAt: POLICY_AT,
    onboardingDone: true,
  });
  await rpgRepo.creditGold(db, 120, 'seed', 'renewable:v36-seed', '2026-06-01T10:00:00.000Z');
}

suite('V1-11F-QA — checkpoint fonctionnel', () => {
  test('A1 — base SQLite v36 peuplée export → restore → migration 37', async () => {
    const file = path.join(os.tmpdir(), `lq-v36-${Date.now()}.db`);
    const t = await openNodeSqliteDb(file, 36);
    await seedV36Rich(t.db);
    const max = await t.db.getFirstAsync<{ m: number }>('SELECT MAX(version) AS m FROM schema_migrations');
    expect(max?.m).toBe(36);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-v36-hist');
    expect(data.personal_quest_definitions ?? []).toEqual([]);
    expect(data.personal_quest_history ?? []).toEqual([]);
    expect(manifest.schemaMaxVersion).toBe(36);
    t.close();

    const t2 = await openNodeSqliteDb(path.join(os.tmpdir(), `lq-v36-r-${Date.now()}.db`), 37);
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    const vLatest = await t2.db.getFirstAsync<{ m: number }>('SELECT MAX(version) AS m FROM schema_migrations');
    expect(vLatest?.m).toBe(LATEST_SCHEMA_VERSION);
    const tables = await t2.db.getAllAsync<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'personal_quest%'`,
    );
    expect(tables.length).toBe(2);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(120);
    t2.close();
    fs.unlinkSync(file);
  });

  test('A1 — schéma 37 sans tables perso lisibles → export échoue', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await t.db.runAsync(`DROP TABLE personal_quest_history`);
    await t.db.runAsync(`DROP TABLE personal_quest_definitions`);
    await expect(exportBackupPayload(t.db)).rejects.toBeInstanceOf(BackupExportError);
    t.close();
  });

  test('A2 — chrono survit fermeture SQLite puis claim', async () => {
    const file = path.join(os.tmpdir(), `lq-chrono-${Date.now()}.db`);
    const start = new Date('2026-05-10T10:00:00.000Z');
    const opts = { timeZone: TZ, dayStartHour: 4, now: start };
    let t = await openNodeSqliteDb(file);
    await profileRepo.upsertProfile(t.db, {
      id: 'ch',
      pseudo: 'C',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const c = await createPersonalQuest(t.db, {
      kind: 'once',
      title: 'Chrono QA',
      validationKind: 'persistent_timer',
      difficulty: 'facile',
      timerTargetSec: 30,
    });
    if (!c.ok) throw new Error('c');
    const a = await activatePersonalQuest(t.db, c.id, opts);
    if (!a.ok) throw new Error('a');
    await startPersonalQuestTimer(t.db, a.instanceId, opts);
    t.close();

    t = await openNodeSqliteDb(file);
    const row = await renewableQuestRepo.getInstance(t.db, a.instanceId);
    expect(row?.progressJson).toMatch(/"state":"running"/);
    const end = new Date(start.getTime() + 35_000);
    await finishPersonalQuestTimer(t.db, a.instanceId, { now: end });
    const claim = await claimRenewableQuest(t.db, a.instanceId, end);
    expect(claim.ok).toBe(true);
    const row2 = await renewableQuestRepo.getInstance(t.db, a.instanceId);
    expect(row2?.status).toBe('claimed');
    await expect(
      startPersonalQuestTimer(t.db, a.instanceId, { now: end }),
    ).resolves.toMatchObject({ ok: false });
    t.close();
    fs.unlinkSync(file);
  });

  test('A3 — semaines ISO depuis jour logique + skip jours hebdo', async () => {
    expect(isoWeekKeyFromLogicalDate('2026-01-04')).not.toBe(isoWeekKeyFromLogicalDate('2026-01-11'));
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'rec',
      pseudo: 'R',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const c = await createPersonalQuest(t.db, {
      kind: 'recurring',
      title: 'Lun seul',
      validationKind: 'manual_confirm',
      difficulty: 'facile',
      recurrenceKind: 'weekly',
    });
    if (!c.ok) throw new Error('c');
    await updatePersonalQuestDefinition(t.db, c.id, { recurrenceJson: { weekDays: [0] } });
    const mon = new Date('2026-06-01T12:00:00.000Z');
    const sun = new Date('2026-06-07T12:00:00.000Z');
    const aMon = await activatePersonalQuest(t.db, c.id, { timeZone: TZ, dayStartHour: 4, now: mon });
    expect(aMon.ok).toBe(true);
    const aSun = await activatePersonalQuest(t.db, c.id, { timeZone: TZ, dayStartHour: 4, now: sun });
    expect(aSun.ok).toBe(false);
    t.close();
  });

  test('A5 — modifier futur + claim à plafond 72', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'edit',
      pseudo: 'E',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const day = '2026-07-02T12:00:00.000Z';
    const c = await createPersonalQuest(t.db, {
      kind: 'once',
      title: 'Avant',
      validationKind: 'manual_confirm',
      difficulty: 'facile',
    });
    if (!c.ok) throw new Error('c');
    const up = await updatePersonalQuestDefinition(t.db, c.id, { title: 'Après', description: 'Desc' });
    expect(up.ok).toBe(true);
    for (let i = 0; i < 12; i++) {
      await rpgRepo.creditGold(t.db, 6, 'seed', `renewable:cap-${i}`, day);
    }
    const opts = { timeZone: TZ, dayStartHour: 4, now: new Date(day) };
    const a = await activatePersonalQuest(t.db, c.id, opts);
    if (!a.ok) throw new Error('a');
    await confirmPersonalQuestManual(t.db, a.instanceId, opts);
    const claim = await claimRenewableQuest(t.db, a.instanceId, opts.now);
    expect(claim.ok).toBe(true);
    expect(claim.gold ?? -1).toBe(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(SHARED_DAILY_GOLD_ABSOLUTE_MAX);
    t.close();
  });

  test('A6 — barème porno mixed_v1 dépend de la politique session', () => {
    expect(pornStepConfiguredGold(1, 'legacy_30m')).toBe(2);
    expect(pornStepConfiguredGold(8, 'mixed_v1')).toBeGreaterThan(2);
    expect(LATEST_SCHEMA_VERSION).toBe(38);
  });
});