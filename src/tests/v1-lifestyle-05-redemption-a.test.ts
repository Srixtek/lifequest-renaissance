/**
 * MASTERPIECE REDEMPTION — Phase A regressions (missions daily, pas de throw générique).
 */
import { acceptDailyQuest, getDailyQuestBlock } from '../domain/services/dailyQuestService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const T = '2026-06-10T10:00:00.000Z';
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: new Date(iso) });

suite('v1 lifestyle 05 redemption A', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  it('acceptDailyQuest ne lève pas sur offre déjà acceptée (message explicite)', async () => {
    const block = await getDailyQuestBlock(t.db, o(T));
    const offerId = block.cards[0]?.offerId;
    expect(offerId).toBeTruthy();
    const first = await acceptDailyQuest(t.db, offerId!, o(T));
    expect(first.ok).toBe(true);
    const second = await acceptDailyQuest(t.db, offerId!, o(T));
    expect(second.ok).toBe(false);
    expect(second.message).toMatch(/déjà acceptée/i);
  });

  it('acceptDailyQuest refuse offre d’un autre jour sans throw', async () => {
    const block = await getDailyQuestBlock(t.db, o(T));
    const offerId = block.cards[0]?.offerId;
    expect(offerId).toBeTruthy();
    const r = await acceptDailyQuest(t.db, offerId!, o('2026-06-11T10:00:00.000Z'));
    expect(r.ok).toBe(false);
    expect(r.message.length).toBeGreaterThan(10);
  });
});