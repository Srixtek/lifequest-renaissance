import { milestoneRailNodes } from '../domain/rules/abstinenceMilestone';
import { stepsReached, VAPE_STEP_SEC } from '../domain/rules/vapeMain';
import { presentHabitCard } from '../domain/content/habitPresentation';
import { habitProjectionNote } from '../domain/rules/habitProjection';

function abstinenceVapeGoal() {
  return {
    id: 'gv',
    title: 'Vape',
    kind: 'abstinence' as const,
    unit: 'séances',
    weight: 1,
    status: 'active' as const,
    templateId: 'vape_sessions',
    followWithoutXp: false,
    sensitive: false,
    createdAt: '2025-01-01T00:00:00.000Z',
  };
}

describe('v1-06k abstinence milestone rail', () => {
  test('fenêtre bornée autour du prochain palier', () => {
    const twoHours = 2 * VAPE_STEP_SEC + 600;
    const nodes = milestoneRailNodes(twoHours, 1, { maxNodes: 7 });
    expect(nodes.length).toBe(7);
    const reached = stepsReached(twoHours);
    expect(nodes.some((n) => n.state === 'next' && n.step === reached + 1)).toBe(true);
  });

  test('paliers validés vs non confirmés', () => {
    const sec = 3 * VAPE_STEP_SEC;
    const nodes = milestoneRailNodes(sec, 2, { maxNodes: 9 });
    const step3 = nodes.find((n) => n.step === 3);
    expect(step3?.state).toBe('reached_unconfirmed');
    const step1 = nodes.find((n) => n.step === 1);
    expect(step1?.state).toBe('validated_zero');
  });
});

describe('v1-06k habit presentation abstinence', () => {
  const dailyVer = { unit: null, target: null, scheduleKind: 'daily' as const, weeklyTarget: null };

  test('vape abstinence sans question redondante quand chrono couvre', () => {
    const card = presentHabitCard(
      abstinenceVapeGoal(),
      dailyVer,
      { status: 'success', value: 0, note: habitProjectionNote('vape') },
      0,
    );
    expect(card.suppressDailyQuestion).toBe(true);
    expect(card.dailyQuestion).not.toMatch(/séance de vape déclarée/i);
  });
});