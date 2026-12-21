import type { Db } from '../../data/db/client';
import { addDays } from '../../domain/rules/dates';
import { confirmGoalDay } from '../../domain/services/trackingService';
import { validateSessionForm, type ValidatedSession } from '../../domain/rules/sport';
import { addSession } from '../../domain/services/sportTrackerService';
import {
  addCall,
  addContact,
  getProchesDashboard,
  setWeeklyCallGoal,
} from '../../domain/services/prochesTrackerService';
import { confirmDiversActivity, getDiversDashboard } from '../../domain/services/diversTrackerService';
import {
  completeScreenChallenge,
  startChallengeSession,
} from '../../domain/services/challengeService';
import { startPornMainSession, closePornMainVoluntary } from '../../domain/services/pornTrackerService';
import { createId } from '../../utils/id';
import { isoAtLocalNoon, redemptionFixtureWindow, REDEMPTION_FIXTURE_DAY_START, REDEMPTION_FIXTURE_TZ } from './redemptionFixtureDates';

const opts = (iso: string) => ({
  timeZone: REDEMPTION_FIXTURE_TZ,
  dayStartHour: REDEMPTION_FIXTURE_DAY_START,
  now: new Date(iso),
});

function walkSession(minutes: string): ValidatedSession {
  const v = validateSessionForm({
    activityId: 'walking',
    reps: '',
    durationMin: minutes,
    distanceKm: '',
    freeMetric: 'duration',
    disciplineName: '',
    note: 'Fixture redemption',
  });
  if (!v.ok) throw new Error('sport form invalid');
  return v.value;
}

/**
 * Historiques légers sur 90j pour les 7 trackers hub (vape → divers).
 * Données réelles via services (bilan / hub / captures smoke).
 */
export async function seedRedemptionTrackerHistory(
  db: Db,
  anchorEnd: string = redemptionFixtureWindow().anchorEnd,
): Promise<{ sportSessions: number; prochesCalls: number; diversActs: number; screenChallenges: number }> {
  const anchorStart = addDays(anchorEnd, -89);
  let sportSessions = 0;
  let prochesCalls = 0;
  let diversActs = 0;
  let screenChallenges = 0;

  const goalIds: Record<string, string> = {
    vape: 'g_vape',
    alcool: 'g_alcool',
    sport: 'g_sport',
    porn: 'g_porn',
  };

  for (let i = 0; i < 90; i += 4) {
    const d = addDays(anchorStart, i);
    if (d > anchorEnd) break;
    await confirmGoalDay(db, goalIds.vape!, d, 'success', null, null);
    await confirmGoalDay(db, goalIds.alcool!, d, i % 8 === 0 ? 'partial' : 'success', null, null);
    if (i % 5 === 0) {
      await confirmGoalDay(db, goalIds.porn!, d, 'success', null, null);
    }
  }

  for (let i = 0; i < 90; i += 7) {
    const d = addDays(anchorStart, i + 2);
    if (d > anchorEnd) break;
    const performedAt = new Date(isoAtLocalNoon(d));
    const r = await addSession(db, { session: walkSession('20'), performedAt }, opts(performedAt.toISOString()));
    if (r.ok) sportSessions += 1;
  }

  const contact = await addContact(db, { name: 'Maman fixture' }, opts(isoAtLocalNoon(anchorStart)));
  if (!contact.ok) throw new Error(`proches contact: ${contact.code ?? 'failed'}`);
  for (let i = 0; i < 90; i += 9) {
    const d = addDays(anchorStart, i + 1);
    if (d > anchorEnd) break;
    const calledAt = new Date(isoAtLocalNoon(d));
    const c = await addCall(
      db,
      { contactId: contact.contact.id, calledAt, clientRequestId: createId('fxcall') },
      opts(calledAt.toISOString()),
    );
    if (c.ok) prochesCalls += 1;
  }

  const diversKinds = ['pet_care', 'tidy_corner', 'stretch_break'] as const;
  for (let i = 0; i < 90; i += 11) {
    const d = addDays(anchorStart, i + 3);
    if (d > anchorEnd) break;
    const kind = diversKinds[(i / 11) % diversKinds.length]!;
    const nowIso = isoAtLocalNoon(d);
    const r = await confirmDiversActivity(db, kind, createId('fxdiv'), {
      allowCatalog: true,
      explicitNew: true,
      ...opts(nowIso),
    });
    if (r.ok) diversActs += 1;
  }

  for (let i = 0; i < 90; i += 14) {
    const d = addDays(anchorStart, i + 4);
    if (d > anchorEnd) break;
    const t0 = new Date(isoAtLocalNoon(d));
    const ch = await startChallengeSession(db, 'no_screen', 300);
    if (ch.ok) {
      const done = await completeScreenChallenge(db, ch.session.id, true);
      if (done.ok) screenChallenges += 1;
    }
    if (i % 21 === 0) {
      const pornStart = await startPornMainSession(db, t0);
      if (pornStart.ok) {
        await closePornMainVoluntary(db, opts(t0.toISOString()));
      }
    }
  }

  await confirmGoalDay(db, goalIds.sport!, anchorEnd, 'success', 25, null);

  const anchorEndIso = isoAtLocalNoon(anchorEnd);
  const warmOpts = opts(anchorEndIso);
  await setWeeklyCallGoal(db, 3, warmOpts);
  await getProchesDashboard(db, warmOpts);
  await getDiversDashboard(db, warmOpts);

  return { sportSessions, prochesCalls, diversActs, screenChallenges };
}