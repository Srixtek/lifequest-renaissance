import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { creditRealActionBase, creditQuestBonus } from '../domain/services/realActionRewardService';
import { getLifestylePointsTotal, lifestylePointsLedgerKey } from '../domain/services/lifestylePointsService';
import * as lifestylePointsRepo from '../data/db/repositories/lifestylePointsRepo';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';

const runLifestyle02 = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = runLifestyle02 && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 02 — points motivation', () => {
  const prevLifestyle = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prevLifestyle ?? '0';
  });

  test('flag produit et ledger migration 38', async () => {
    expect(LIFESTYLE_PRODUCT).toBe(true);
    const t = await openNodeSqliteDb();
    try {
      const ver = await t.db.getFirstAsync<{ version: number }>(
        `SELECT MAX(version) AS version FROM schema_migrations`,
      );
      expect(Number(ver?.version ?? 0)).toBeGreaterThanOrEqual(38);
      await t.db.getFirstAsync(`SELECT 1 FROM lifestyle_points_ledger LIMIT 1`);
    } finally {
      t.close();
    }
  });

  test('barème sport 6 — pas de crédit wallet', async () => {
    const t = await openNodeSqliteDb();
  try {
      const now = new Date('2026-03-15T10:00:00.000Z');
      let pts = 0;
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        const fb = await creditRealActionBase(
          tx,
          {
            evidenceKey: 'sport:test:1',
            evidenceGroup: 'sport:test:1',
            source: 'sport',
            actionKind: 'sport_achieved',
            occurredAt: now.toISOString(),
          },
          now,
        );
        expect(fb?.lifestylePoints).toBe(6);
        pts = await getLifestylePointsTotal(tx);
      });
      expect(pts).toBe(6);
      const gold = await rpgRepo.getGoldBalance(t.db);
      expect(gold).toBe(0);
    } finally {
      t.close();
    }
  });

  test('idempotence double crédit', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date('2026-03-15T11:00:00.000Z');
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await creditRealActionBase(
          tx,
          {
            evidenceKey: 'proches:test:1',
            evidenceGroup: 'proches:test:1',
            source: 'proches',
            actionKind: 'proches_call',
            occurredAt: now.toISOString(),
          },
          now,
        );
        await creditRealActionBase(
          tx,
          {
            evidenceKey: 'proches:test:1',
            evidenceGroup: 'proches:test:1',
            source: 'proches',
            actionKind: 'proches_call',
            occurredAt: now.toISOString(),
          },
          now,
        );
      });
      expect(await getLifestylePointsTotal(t.db)).toBe(4);
    } finally {
      t.close();
    }
  });

  test('bonus mission = base éligible', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date('2026-03-15T12:00:00.000Z');
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await creditRealActionBase(
          tx,
          {
            evidenceKey: 'divers:test:1',
            evidenceGroup: 'divers:test:1',
            source: 'divers',
            actionKind: 'divers_activity',
            occurredAt: now.toISOString(),
          },
          now,
        );
        const bonus = await creditQuestBonus(tx, {
          instanceId: 'inst_m1',
          evidenceKey: 'divers:test:1',
          questTitle: 'Mission test',
          now,
        });
        expect(bonus).toBe(3);
      });
      expect(await getLifestylePointsTotal(t.db)).toBe(6);
    } finally {
      t.close();
    }
  });

  test('compensation append-only sur correction', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date('2026-03-15T13:00:00.000Z');
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await creditRealActionBase(
          tx,
          {
            evidenceKey: 'sport:cancel:1',
            evidenceGroup: 'sport:cancel:1',
            source: 'sport',
            actionKind: 'sport_achieved',
            occurredAt: now.toISOString(),
          },
          now,
        );
      });
      expect(await getLifestylePointsTotal(t.db)).toBe(6);
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await compensateAndReleaseEvidence(tx, 'sport:cancel:1', 'Correction séance', now);
      });
      expect(await getLifestylePointsTotal(t.db)).toBe(0);
      const rows = await lifestylePointsRepo.listRecent(t.db, 10);
      expect(rows.some((r) => r.amount < 0)).toBe(true);
    } finally {
      t.close();
    }
  });

  test('rollback transaction — aucune ligne ledger', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date('2026-03-16T09:00:00.000Z');
      await expect(
        t.db.withExclusiveTransactionAsync(async (tx) => {
          await lifestylePointsRepo.insertPoints(tx, {
            amount: 5,
            category: 'sport',
            origin: 'test rollback',
            evidenceKey: 'rb:1',
            idempotencyKey: lifestylePointsLedgerKey('rb:1'),
            scaleVersion: 1,
            occurredAt: now.toISOString(),
            createdAt: now.toISOString(),
          });
          throw new Error('rollback');
        }),
      ).rejects.toThrow('rollback');
      expect(await getLifestylePointsTotal(t.db)).toBe(0);
    } finally {
      t.close();
    }
  });

  test('ledger neuve — total 0', async () => {
    const t = await openNodeSqliteDb();
    try {
      expect(await getLifestylePointsTotal(t.db)).toBe(0);
    } finally {
      t.close();
    }
  });
});