import type { Db } from '../../data/db/client';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { addCall, addContact } from '../../domain/services/prochesTrackerService';
import { confirmDiversActivity } from '../../domain/services/diversTrackerService';
import { addSession } from '../../domain/services/sportTrackerService';
import { validateSessionForm } from '../../domain/rules/sport';
import { declareZeroDay } from '../../domain/services/alcoholTrackerService';
import { completeScreenChallenge, startChallengeSession } from '../../domain/services/challengeService';
import { claimPornRewards, startPornMainSession } from '../../domain/services/pornTrackerService';
import { claimVapeRewards, startVapeMainSession } from '../../domain/services/vapeTrackerService';
import { getSharedGoldEarnedToday, utcDayStart } from '../../domain/services/goldDailyCap';
import { REAL_ACTION_BASE_GOLD } from '../../domain/services/realActionRewardPolicy';
import { addDays } from '../../domain/rules/dates';
import { sumGoldLedgerByCategory, type EconomyLedgerBreakdown } from './ledgerBreakdown';

const TZ = 'Europe/Paris';

export type SimProfileId =
  | 'A_occasional'
  | 'B_regular'
  | 'C_invested'
  | 'D_mono_divers'
  | 'D_mono_sport'
  | 'D_mono_proches'
  | 'D_mono_alcohol_zero'
  | 'D_mono_vape'
  | 'D_mono_porn'
  | 'D_mono_screen'
  | 'E_interrupt_7d'
  | 'F_abuse_divers_labels';

export type SqliteSimDayMetrics = {
  date: string;
  goldDelta: number;
  earnedSharedCap: number;
  actions: string[];
};

export type SqliteSimResult = {
  profile: SimProfileId;
  days: number;
  seed: number;
  startDate: string;
  endDate: string;
  totalGold: number;
  bySource: Record<string, number>;
  byCategory: EconomyLedgerBreakdown;
  daily: SqliteSimDayMetrics[];
  rpg: { goldBalance: number };
};

async function goldBySource(db: Db): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ idempotency_key: string; amount: number }>(
    `SELECT idempotency_key, amount FROM wallet_ledger WHERE resource = 'gold' AND amount > 0`,
  );
  const out: Record<string, number> = {};
  for (const r of rows) {
    const key = String(r.idempotency_key);
    let bucket = 'other';
    if (key.startsWith('real-action:')) bucket = 'real_action';
    else if (key.startsWith('renewable:')) bucket = 'renewable';
    else if (key.startsWith('vape:')) bucket = 'vape';
    else if (key.startsWith('porn:')) bucket = 'porn';
    else if (key.startsWith('alcohol:')) bucket = 'alcohol';
    out[bucket] = (out[bucket] ?? 0) + Number(r.amount);
  }
  return out;
}

function opts(now: Date) {
  return { now, timeZone: TZ, dayStartHour: 4 };
}

async function runSport20(db: Db, now: Date, req: string) {
  const v = validateSessionForm({
    activityId: 'walking',
    durationMin: '25',
    distanceKm: '2',
    reps: '',
    freeMetric: 'duration',
    disciplineName: '',
    note: '',
  });
  if (!v.ok) return;
  await addSession(
    db,
    { session: v.value, performedAt: now, outcome: 'free', clientRequestId: req },
    opts(now),
  );
}

export async function runSqliteProfileSim(
  db: Db,
  profile: SimProfileId,
  startDate: string,
  days: number,
  seed: number,
): Promise<SqliteSimResult> {
  let contactId: string | null = null;
  const daily: SqliteSimDayMetrics[] = [];
  let cursor = startDate;
  for (let d = 0; d < days; d++) {
    const now = new Date(`${cursor}T10:00:00.000Z`);
    const before = await rpgRepo.getGoldBalance(db);
    const actions: string[] = [];
    switch (profile) {
      case 'A_occasional':
        if (d % 3 === 0) {
          await runSport20(db, now, `sim-a-s-${d}`);
          actions.push('sport');
        }
        if (d % 4 === 0) {
          const dash = await confirmDiversActivity(db, 'read_pages', `sim-a-d-${d}`, {
            ...opts(now),
            allowCatalog: true,
          });
          if (dash.ok) actions.push('divers');
        }
        break;
      case 'B_regular':
        await runSport20(db, now, `sim-b-s-${d}`);
        actions.push('sport');
        await confirmDiversActivity(db, 'tidy_corner', `sim-b-d-${d}`, { ...opts(now), allowCatalog: true });
        actions.push('divers');
        if (d % 2 === 0) {
          if (!contactId) {
            const c = await addContact(db, { name: 'Sim' }, opts(now));
            if (c.ok) contactId = c.contact.id;
          }
          if (contactId) {
            await addCall(db, { contactId, calledAt: now }, opts(now));
            actions.push('proches');
          }
        }
        break;
      case 'C_invested':
        await runSport20(db, now, `sim-c-s-${d}`);
        await confirmDiversActivity(db, 'water_plants', `sim-c-d-${d}`, { ...opts(now), allowCatalog: true });
        if (!contactId) {
          const c = await addContact(db, { name: 'Sim' }, opts(now));
          if (c.ok) contactId = c.contact.id;
        }
        if (contactId) await addCall(db, { contactId, calledAt: now }, opts(now));
        if (d > 0 && d % 5 === 0) {
          await declareZeroDay(db, addDays(cursor, -1), opts(now));
          actions.push('alcohol_zero');
        }
        actions.push('sport', 'divers', 'proches');
        break;
      case 'D_mono_divers':
        await confirmDiversActivity(db, 'stretch_break', `sim-dd-${d}`, { ...opts(now), allowCatalog: true });
        actions.push('divers');
        break;
      case 'D_mono_sport':
        await runSport20(db, now, `sim-ds-${d}`);
        actions.push('sport');
        break;
      case 'D_mono_proches':
        if (!contactId) {
          const c = await addContact(db, { name: 'Sim' }, opts(now));
          if (c.ok) contactId = c.contact.id;
        }
        if (contactId) await addCall(db, { contactId, calledAt: now }, opts(now));
        actions.push('proches');
        break;
      case 'D_mono_alcohol_zero': {
        const declareAt = new Date(`${addDays(cursor, 1)}T09:00:00.000Z`);
        await declareZeroDay(db, cursor, opts(declareAt));
        actions.push('alcohol_zero');
        break;
      }
      case 'D_mono_vape':
        if (d % 2 === 0) {
          const vs = await startVapeMainSession(db, now);
          if (vs.ok && 'session' in vs && vs.session) {
            const later = new Date(now.getTime() + 2 * 3600 * 1000);
            await claimVapeRewards(db, { confirmed: true, sessionId: vs.session.id, now: later });
            actions.push('vape_claim');
          }
        }
        break;
      case 'D_mono_porn':
        if (d % 3 === 0) {
          const ps = await startPornMainSession(db, now);
          if (ps.ok && ps.session) {
            const later = new Date(now.getTime() + 2 * 3600 * 1000);
            await claimPornRewards(db, { confirmed: true, sessionId: ps.session.id, now: later });
            actions.push('porn_claim');
          }
        }
        break;
      case 'D_mono_screen':
        if (d % 2 === 0) {
          const ch = await startChallengeSession(db, 'no_screen', 20 * 60);
          if (ch.ok) {
            await completeScreenChallenge(db, ch.session.id, true);
            actions.push('screen');
          }
        }
        break;
      case 'E_interrupt_7d':
        if (d % 14 < 7) {
          await runSport20(db, now, `sim-e-s-${d}`);
          actions.push('sport');
        }
        break;
      case 'F_abuse_divers_labels': {
        await confirmDiversActivity(db, 'custom_other', `sim-f1-${d}`, {
          ...opts(now),
          allowCatalog: true,
          customLabel: `Tâche ${seed}`,
        });
        await confirmDiversActivity(db, 'custom_other', `sim-f2-${d}`, {
          ...opts(now),
          allowCatalog: true,
          customLabel: `Tâche ${seed}`,
        });
        await confirmDiversActivity(db, 'custom_other', `sim-f3-${d}`, {
          ...opts(now),
          allowCatalog: true,
          customLabel: `Autre ${d}`,
        });
        actions.push('divers_abuse');
        break;
      }
      default:
        break;
    }
    const after = await rpgRepo.getGoldBalance(db);
    const earnedSharedCap = await getSharedGoldEarnedToday(db, utcDayStart(now));
    daily.push({
      date: cursor,
      goldDelta: after - before,
      earnedSharedCap,
      actions,
    });
    cursor = addDays(cursor, 1);
  }
  const totalGold = await rpgRepo.getGoldBalance(db);
  const bySource = await goldBySource(db);
  const byCategory = await sumGoldLedgerByCategory(db);
  return {
    profile,
    days,
    seed,
    startDate,
    endDate: addDays(startDate, days - 1),
    totalGold,
    bySource,
    byCategory,
    daily,
    rpg: { goldBalance: totalGold },
  };
}

export const SQLITE_SIM_NOMINALS = {
  sport: REAL_ACTION_BASE_GOLD.sport_achieved,
  divers: REAL_ACTION_BASE_GOLD.divers_activity,
  proches: REAL_ACTION_BASE_GOLD.proches_call,
  alcohol_zero: REAL_ACTION_BASE_GOLD.alcohol_day_respected,
} as const;