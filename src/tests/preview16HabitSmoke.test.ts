import * as fs from 'fs';
import * as path from 'path';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.16 — smoke habitudes / non-régression (§11)', () => {
  test('overlay global + trackers sans RewardFeedback local', () => {
    const layout = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/GlobalRewardOverlay/);
    for (const rel of ['VapeTracker.tsx', 'PornTracker.tsx', 'AlcoholAbstinencePanel.tsx', 'WeeklyQuestsBlock.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, '../design-system', rel), 'utf8');
      expect(src).not.toMatch(/RewardFeedback/);
    }
  });

  test('schéma final — migration ≥ 031, FK vide', async () => {
    const t = await openNodeSqliteDb();
  const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver?.version)).toBeGreaterThanOrEqual(31);
    expect(await t.db.getAllAsync(`PRAGMA foreign_key_check`)).toEqual([]);
    t.close();
  });

  test('économie — tables compensation présentes', async () => {
    const t = await openNodeSqliteDb();
    for (const tbl of ['gold_compensation_debt', 'economy_compensation_traces', 'quest_evidence_allocations']) {
      const row = await t.db.getFirstAsync(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`, tbl);
      expect(row).toBeTruthy();
    }
    t.close();
  });
});