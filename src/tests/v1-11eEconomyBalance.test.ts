import { migrate } from '../data/db/client';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { confirmDiversActivity } from '../domain/services/diversTrackerService';
import { creditRealActionBase, getBaseRewardRow } from '../domain/services/realActionRewardService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { compareCapStrategiesForProfile } from '../domain/economy/capStrategyCompare';
import { diversRealActionEvidenceGroup } from '../domain/economy/diversEconomyScope';
import { buildEconomyReferenceTable, CAP_POLICY_SUMMARY } from '../domain/economy/economyBaremReference';
import { porno24hComparison } from '../simulation/economySim/pornoTheoretical';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';
const o = (iso: string) => ({ now: new Date(iso), timeZone: TZ, dayStartHour: 4 });

suite('V1-11E — équilibrage économique', () => {
  beforeEach(() => __setPolicyActivatedAtForTests(POLICY_AT));
  afterEach(() => __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z'));

  test('tableau référence non vide', () => {
    expect(buildEconomyReferenceTable().length).toBeGreaterThan(15);
    expect(CAP_POLICY_SUMMARY.barèmesVersion).toBe(2);
  });

  test('stratégie retenue B ≥ A sur 30j paliers 2 or', () => {
    const rows = compareCapStrategiesForProfile(30, 2, 30);
    const a = rows.find((r) => r.strategy === 'A_hard_stop')!;
    const b = rows.find((r) => r.strategy === 'B_progressive_shared')!;
    expect(b.totalCredited).toBeGreaterThanOrEqual(a.totalCredited);
  });

  test('porno 24h : nominal 96 or théorique, crédité plafonné', () => {
    const p = porno24hComparison();
    expect(p.nominalGold).toBe(96);
    expect(p.nominalGold).toBeGreaterThan(p.creditedGoldDayStart);
    expect(p.creditedGoldDayStart).toBeGreaterThan(50);
  });

  test('divers custom_other — libellés distincts = groupes distincts', () => {
    expect(diversRealActionEvidenceGroup('2026-07-01', 'custom_other', 'Tri', 0)).toBe(
      'divers:2026-07-01:custom:tri',
    );
    expect(diversRealActionEvidenceGroup('2026-07-01', 'custom_other', 'Appel', 0)).not.toBe(
      diversRealActionEvidenceGroup('2026-07-01', 'custom_other', 'Tri', 0),
    );
  });

  test('divers custom_other — même libellé : une seule récompense base', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const opts = { allowCatalog: true, ...o('2026-07-02T09:00:00.000Z') };
    const a = await confirmDiversActivity(t.db, 'custom_other', 'e1', { ...opts, customLabel: 'Courses' });
    const b = await confirmDiversActivity(t.db, 'custom_other', 'e2', { ...opts, customLabel: 'Courses' });
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    if (b.ok) expect(b.duplicate).toBe(true);
    const bal = await rpgRepo.getGoldBalance(t.db);
    expect(bal).toBe(3);
    t.close();
  });

  test('catalogue explicitNew — deux groupes, deux crédits', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const base = { ...o('2026-07-03T09:00:00.000Z'), allowCatalog: true };
    const dash = await confirmDiversActivity(t.db, 'read_pages', 'c1', base);
    expect(dash.ok).toBe(true);
    const second = await confirmDiversActivity(t.db, 'read_pages', 'c2', { ...base, explicitNew: true });
    expect(second.ok).toBe(true);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(6);
    t.close();
  });

  test('plafond — creditRealActionBase idempotent', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const now = o('2026-07-04T12:00:00.000Z');
    const input = {
      evidenceKey: 'sport:11e',
      evidenceGroup: 'sport:11e',
      source: 'sport' as const,
      actionKind: 'sport_achieved' as const,
      occurredAt: now.now.toISOString(),
    };
    await creditRealActionBase(t.db, input, now.now);
    const dup = await creditRealActionBase(t.db, input, now.now);
    expect(dup).toBeNull();
    expect((await getBaseRewardRow(t.db, 'sport:11e'))?.baseGold).toBe(6);
    t.close();
  });
});