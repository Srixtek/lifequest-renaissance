import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { TABLES } from '../domain/services/backupManifest';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
} from '../domain/services/progressionSnapshotService';
import { validateBackupPayloadOnDb } from '../domain/services/secureRestoreService';
import {
  activatePersonalQuest,
  archivePersonalQuest,
  confirmPersonalQuestManual,
  createPersonalQuest,
  startPersonalQuestTimer,
  finishPersonalQuestTimer,
} from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as personalQuestRepo from '../data/db/repositories/personalQuestRepo';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

async function seedProfile(db: Awaited<ReturnType<typeof openNodeSqliteDb>>['db']) {
  await profileRepo.upsertProfile(db, {
    id: 'pq-bk',
    pseudo: 'BK',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: 4,
    timezone: TZ,
    createdAt: POLICY_AT,
    onboardingDone: true,
  });
}

suite('V1-11F-R — sauvegardes quêtes personnelles', () => {
  test('manifest TABLES inclut personal_quest_*', () => {
    expect(TABLES).toContain('personal_quest_definitions');
    expect(TABLES).toContain('personal_quest_history');
  });

  test('export / restore conserve définitions, historique et instance', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    const opts = { timeZone: TZ, dayStartHour: 4, now: new Date('2026-09-01T10:00:00.000Z') };
    const c1 = await createPersonalQuest(t.db, {
      kind: 'once',
      title: 'Ponctuelle OK',
      validationKind: 'manual_confirm',
      difficulty: 'facile',
    });
    expect(c1.ok).toBe(true);
    if (!c1.ok) throw new Error('c1');
  const c2 = await createPersonalQuest(t.db, {
      kind: 'recurring',
      title: 'Récurrente',
      validationKind: 'manual_confirm',
      difficulty: 'moyen',
      recurrenceKind: 'daily',
    });
    if (!c2.ok) throw new Error('c2');
    const a1 = await activatePersonalQuest(t.db, c1.id, opts);
    if (!a1.ok) throw new Error('a1');
    await confirmPersonalQuestManual(t.db, a1.instanceId, opts);
    await claimRenewableQuest(t.db, a1.instanceId, opts.now);
    const archived = await createPersonalQuest(t.db, {
      kind: 'permanent',
      title: 'Arch',
      validationKind: 'manual_confirm',
      difficulty: 'difficile',
    });
    if (!archived.ok) throw new Error('arch');
    await archivePersonalQuest(t.db, archived.id, opts);

    const before = await buildProgressionFingerprint(t.db);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-11f-r');
    expect((data.personal_quest_definitions ?? []).length).toBeGreaterThanOrEqual(3);
    expect((data.personal_quest_history ?? []).length).toBeGreaterThanOrEqual(1);

    const t2 = await openNodeSqliteDb();
    const validation = await validateBackupPayloadOnDb(t2.db, manifest, data);
    expect(validation.ok).toBe(true);
    const after = await buildProgressionFingerprint(t2.db);
    expect(progressionFingerprintsEqual(before, after)).toBe(true);
    const defs = await personalQuestRepo.listAllDefinitionsIncludingArchived(t2.db);
    expect(defs.some((d) => d.title === 'Ponctuelle OK')).toBe(true);
    t.close();
    t2.close();
  });

  test('restore sauvegarde v36 (sans tables perso) puis migration 037', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    const { manifest, data } = await exportBackupPayload(t.db);
    const v36 = { ...data };
    delete v36.personal_quest_definitions;
    delete v36.personal_quest_history;
    v36.schema_migrations = (v36.schema_migrations ?? []).filter((r: { version: number }) => r.version <= 36);
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, v36);
    const cols = await t2.db.getAllAsync(`SELECT name FROM sqlite_master WHERE type='table' AND name='personal_quest_definitions'`);
    expect(cols.length).toBe(1);
    const hist = await personalQuestRepo.listHistory(t2.db);
    expect(hist.length).toBe(0);
    t.close();
    t2.close();
  });

  test('chrono persistant — reprise et réclamation', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    const now = new Date('2026-09-02T12:00:00.000Z');
    const c = await createPersonalQuest(t.db, {
      kind: 'once',
      title: 'Chrono',
      validationKind: 'persistent_timer',
      difficulty: 'facile',
      timerTargetSec: 60,
    });
    if (!c.ok) throw new Error('c');
    const a = await activatePersonalQuest(t.db, c.id, { timeZone: TZ, dayStartHour: 4, now });
    if (!a.ok) throw new Error('a');
    expect((await startPersonalQuestTimer(t.db, a.instanceId, { now })).ok).toBe(true);
    const end = new Date(now.getTime() + 65_000);
    const fin = await finishPersonalQuestTimer(t.db, a.instanceId, { now: end });
    expect(fin.ok).toBe(true);
    const claim = await claimRenewableQuest(t.db, a.instanceId, end);
    expect(claim.ok).toBe(true);
    t.close();
  });
});