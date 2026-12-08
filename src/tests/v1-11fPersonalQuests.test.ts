import { LATEST_SCHEMA_VERSION, migrate } from '../data/db/client';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { PERSONAL_QUEST_BASE_GOLD } from '../domain/economy/personalQuestReward';
import {
  activatePersonalQuest,
  confirmPersonalQuestManual,
  createPersonalQuest,
} from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as profileRepo from '../data/db/repositories/profileRepo';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

suite('V1-11F — quêtes personnelles', () => {
  beforeEach(() => __setPolicyActivatedAtForTests(POLICY_AT));
  afterEach(() => __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z'));

  test('schéma 37 — tables personal_quest', async () => {
    expect(LATEST_SCHEMA_VERSION).toBe(40);
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const cols = await t.db.getAllAsync<{ name: string }>(`PRAGMA table_info(personal_quest_definitions)`);
    expect(cols.some((c) => c.name === 'validation_kind')).toBe(true);
    t.close();
  });

  test('ponctuelle manuelle — or exact barème facile', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'p11f',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const c = await createPersonalQuest(t.db, {
      kind: 'once',
      title: 'Test',
      validationKind: 'manual_confirm',
      difficulty: 'facile',
    });
    expect(c.ok).toBe(true);
    if (!c.ok) throw new Error('create');
    const a = await activatePersonalQuest(t.db, c.id);
    expect(a.ok).toBe(true);
    if (!a.ok) throw new Error('act');
    await confirmPersonalQuestManual(t.db, a.instanceId);
    const claim = await claimRenewableQuest(t.db, a.instanceId);
    expect(claim.ok).toBe(true);
    expect(claim.gold).toBe(PERSONAL_QUEST_BASE_GOLD.facile);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(PERSONAL_QUEST_BASE_GOLD.facile);
  });

  test('récurrente — seconde activation même jour refusée après claim', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'p11f2',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const opts = { timeZone: TZ, dayStartHour: 4, now: new Date('2026-08-01T10:00:00.000Z') };
    const c = await createPersonalQuest(t.db, {
      kind: 'recurring',
      title: 'Eau',
      validationKind: 'manual_confirm',
      difficulty: 'moyen',
      recurrenceKind: 'daily',
    });
    if (!c.ok) throw new Error('c');
    const a1 = await activatePersonalQuest(t.db, c.id, opts);
    expect(a1.ok).toBe(true);
    if (!a1.ok) throw new Error('a1');
    await confirmPersonalQuestManual(t.db, a1.instanceId, opts);
    await claimRenewableQuest(t.db, a1.instanceId, opts.now);
    const a2 = await activatePersonalQuest(t.db, c.id, opts);
    expect(a2.ok).toBe(false);
    t.close();
  });
});