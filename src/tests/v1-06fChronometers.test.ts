import { compactTierTimeline, stepsReached, VAPE_STEP_SEC } from '../domain/rules/vapeMain';

describe('V1-06F chronometers (rules)', () => {
  test('tier timeline fenêtre compacte autour du palier courant', () => {
    const sec = VAPE_STEP_SEC * 12 + 600;
    const chips = compactTierTimeline(sec, 5);
    expect(chips).toHaveLength(5);
    expect(chips.filter((c) => c.status === 'reached').length).toBeGreaterThan(0);
    expect(chips.some((c) => c.status === 'next')).toBe(true);
    expect(stepsReached(sec)).toBe(12);
  });

  test('longue session ne génère pas plus de chips que la fenêtre', () => {
    const sec = VAPE_STEP_SEC * 400;
    expect(compactTierTimeline(sec, 7)).toHaveLength(7);
  });
});