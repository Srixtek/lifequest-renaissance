import * as fs from 'fs';
import * as path from 'path';
import { daysRemainingInclusive } from '../domain/rules/questDates';
import { filterOtherRenewableEntries } from '../domain/services/otherRenewableQuestFilter';
import { RENEWABLE_TEMPLATES } from '../data/content/renewableQuestTemplates';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

describe('V1-06B — UX compacte (présentation)', () => {
  test('raccourci Accueil Quêtes pointe vers onglet goals', () => {
    const campPath = path.join(__dirname, '../../app/(tabs)/camp.tsx');
    const src = fs.readFileSync(campPath, 'utf8');
    expect(src).toMatch(/label="Quêtes"[^]*router\.push\('\/\(tabs\)\/goals'\)/s);
    expect(src).not.toMatch(/label="Quêtes"[^]*\/\(tabs\)\/adventure/s);
  });

  test('jours restants semaine (calendrier local)', () => {
    expect(daysRemainingInclusive('2026-04-01', '2026-04-06')).toBe(6);
    expect(daysRemainingInclusive('2026-04-06', '2026-04-06')).toBe(1);
    expect(daysRemainingInclusive('2026-04-07', '2026-04-06')).toBe(0);
  });

  test('cartes journalières : pas de combat/forge dans autres quêtes', async () => {
    if (!nodeSqliteAvailable()) return;
    const t: TestDb = await openNodeSqliteDb();
    try {
      const combat = RENEWABLE_TEMPLATES.find((x) => x.proof === 'combat_victory');
      const forge = RENEWABLE_TEMPLATES.find((x) => x.proof === 'forge_upgrade');
      expect(combat).toBeTruthy();
      expect(forge).toBeTruthy();
      const entries = [
        { instanceId: 'a', template: combat!, state: 'offered' as const, progress: { current: 0, target: 1, label: '' }, timerRunning: false, inlineTimer: null },
        { instanceId: 'b', template: forge!, state: 'offered' as const, progress: { current: 0, target: 1, label: '' }, timerRunning: false, inlineTimer: null },
      ];
      expect(filterOtherRenewableEntries(entries as never)).toHaveLength(0);
    } finally {
      t.close();
    }
  });
});