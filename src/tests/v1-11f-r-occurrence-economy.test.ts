import { migrate } from '../data/db/client';
import { isoWeekKeyFromDate } from '../domain/services/personalQuestOccurrence';
import { computeSharedGoldGrant, SHARED_DAILY_GOLD_ABSOLUTE_MAX } from '../domain/services/goldDailyCap';
import {
  activatePersonalQuest,
  confirmPersonalQuestManual,
  createPersonalQuest,
} from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';
import { PERSONAL_QUEST_BASE_GOLD } from '../domain/economy/personalQuestReward';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

suite('V1-11F-R — occurrence & économie perso', () => {
  beforeEach(() => __setPolicyActivatedAtForTests(POLICY_AT));
  afterEach(() => __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z'));

  test('clé hebdo ISO — deux lundis consécutifs distincts', () => {
    const a = isoWeekKeyFromDate(new Date('2026-06-01T10:00:00.000Z'));
    const b = isoWeekKeyFromDate(new Date('2026-06-08T10:00:00.000Z'));
    expect(a).not.toBe(b);
    expect(a).toMatch(/^\d{4}-W\d{2}$/);
  });

  test('claim perso respecte plafond absolu 72', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'cap',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const day = '2026-07-01T14:00:00.000Z';
    for (let i = 0; i < 12; i++) {
      await rpgRepo.creditGold(t.db, 6, 'seed', `renewable:cap-fill-${i}`, day);
    }
    expect(computeSharedGoldGrant(PERSONAL_QUEST_BASE_GOLD.difficile, 70)).toBeGreaterThan(0);
    expect(computeSharedGoldGrant(PERSONAL_QUEST_BASE_GOLD.difficile, SHARED_DAILY_GOLD_ABSOLUTE_MAX)).toBe(0);

    const c = await createPersonalQuest(t.db, {
      kind: 'once',
      title: 'Cap',
      validationKind: 'manual_confirm',
      difficulty: 'difficile',
    });
    if (!c.ok) throw new Error('c');
    const opts = { timeZone: TZ, dayStartHour: 4, now: new Date(day) };
    const a = await activatePersonalQuest(t.db, c.id, opts);
    if (!a.ok) throw new Error('a');
    await confirmPersonalQuestManual(t.db, a.instanceId, opts);
    const claim = await claimRenewableQuest(t.db, a.instanceId, opts.now);
    expect(claim.ok).toBe(true);
    expect(claim.gold ?? 0).toBe(0);
    t.close();
  });
});