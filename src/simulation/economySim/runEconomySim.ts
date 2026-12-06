import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execSync } from 'child_process';
import { migrate } from '../../data/db/client';
import { openNodeSqliteDb } from '../../tests/helpers/nodeSqliteDb';
import { __setPolicyActivatedAtForTests } from '../../domain/services/realActionPolicyActivation';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import {
  buildEconomyReferenceTable,
  CAP_POLICY_SUMMARY,
} from '../../domain/economy/economyBaremReference';
import { compareCapStrategiesForProfile } from '../../domain/economy/capStrategyCompare';
import { porno24hComparison, pornoHypothesisSpaced6h } from './pornoTheoretical';
import { runSqliteProfileSim, type SimProfileId } from './sqliteProfileSim';
import { LATEST_SCHEMA_VERSION } from '../../data/db/client';
import { PORN_DEFAULT_TIER_POLICY } from '../../domain/rules/pornMain';

export type EconomySimManifest = {
  generatedAt: string;
  gitHead: string;
  exportOfficial: boolean;
  spendPolicy: 'none';
  rules: typeof CAP_POLICY_SUMMARY;
  schemaVersion: number;
  pornDefaultTierPolicy: string;
  referenceTableRows: number;
  capCompare: ReturnType<typeof compareCapStrategiesForProfile>;
  porno24h: ReturnType<typeof porno24hComparison>;
  pornoSpaced6h24hNominal: number;
  sqliteProfiles: SimProfileId[];
  durations: number[];
};

export type EconomySimOutputs = {
  manifest: EconomySimManifest;
  sqliteResults: Awaited<ReturnType<typeof runSqliteProfileSim>>[];
};

const DEFAULT_PROFILES: SimProfileId[] = [
  'A_occasional',
  'B_regular',
  'C_invested',
  'D_mono_divers',
  'D_mono_sport',
  'D_mono_proches',
  'D_mono_alcohol_zero',
  'D_mono_vape',
  'D_mono_porn',
  'D_mono_screen',
  'E_interrupt_7d',
  'F_abuse_divers_labels',
];

const DEFAULT_DURATIONS = [7, 30, 90, 365] as const;

function toCsv(rows: Record<string, unknown>[], headers: string[]): string {
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(headers.map((h) => JSON.stringify(r[h] ?? '')).join(','));
  }
  return lines.join('\n');
}

async function setupSimDb() {
  if (!openNodeSqliteDb) throw new Error('sqlite');
  const t = await openNodeSqliteDb();
  await migrate(t.db);
  const POLICY_AT = '2026-01-01T00:00:00.000Z';
  __setPolicyActivatedAtForTests(POLICY_AT);
  await profileRepo.upsertProfile(t.db, {
    id: 'sim-player',
    pseudo: 'Sim',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: 4,
    timezone: 'Europe/Paris',
    createdAt: POLICY_AT,
    onboardingDone: true,
  });
  return t;
}

export async function runEconomySim(opts?: {
  outDir?: string;
  profiles?: SimProfileId[];
  durations?: number[];
  seed?: number;
}): Promise<EconomySimOutputs> {
  const official = process.env.SIM_ECONOMY_OFFICIAL === '1';
  const outDir =
    opts?.outDir ??
    (official
      ? path.join(process.cwd(), 'internal/sim/v1-11e')
      : path.join(os.tmpdir(), `lq-economy-sim-${Date.now()}`));
  let gitHead = 'unknown';
  try {
    gitHead = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    gitHead = 'unknown';
  }
  const profiles = opts?.profiles ?? DEFAULT_PROFILES;
  const durations = opts?.durations ?? [...DEFAULT_DURATIONS];
  const seed = opts?.seed ?? 11_11_11;

  const manifest: EconomySimManifest = {
    generatedAt: new Date().toISOString(),
    gitHead,
    exportOfficial: official,
    spendPolicy: 'none',
    rules: CAP_POLICY_SUMMARY,
    schemaVersion: LATEST_SCHEMA_VERSION,
    pornDefaultTierPolicy: PORN_DEFAULT_TIER_POLICY,
    referenceTableRows: buildEconomyReferenceTable().length,
    capCompare: compareCapStrategiesForProfile(30, 2, 30),
    porno24h: porno24hComparison(),
    pornoSpaced6h24hNominal: pornoHypothesisSpaced6h(24 * 3600),
    sqliteProfiles: profiles,
    durations,
  };

  const sqliteResults: Awaited<ReturnType<typeof runSqliteProfileSim>>[] = [];
  for (const profile of profiles) {
    for (const days of durations) {
      const t = await setupSimDb();
      try {
        const res = await runSqliteProfileSim(t.db, profile, '2026-01-01', days, seed);
        sqliteResults.push(res);
      } finally {
        t.close();
        __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
      }
    }
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(outDir, 'reference-table.json'), JSON.stringify(buildEconomyReferenceTable(), null, 2));
  fs.writeFileSync(path.join(outDir, 'cap-strategy-compare.json'), JSON.stringify(manifest.capCompare, null, 2));
  fs.writeFileSync(path.join(outDir, 'porno-24h.json'), JSON.stringify(manifest.porno24h, null, 2));
  fs.writeFileSync(path.join(outDir, 'sqlite-profiles.json'), JSON.stringify(sqliteResults, null, 2));

  const dailyRows = sqliteResults.flatMap((r) =>
    r.daily.map((d) => ({
      profile: r.profile,
      days: r.days,
      date: d.date,
      goldDelta: d.goldDelta,
      earnedSharedCap: d.earnedSharedCap,
      actions: d.actions.join('|'),
    })),
  );
  fs.writeFileSync(
    path.join(outDir, 'sqlite-daily.csv'),
    toCsv(dailyRows, ['profile', 'days', 'date', 'goldDelta', 'earnedSharedCap', 'actions']),
  );

  const summaryRows = sqliteResults.map((r) => ({
    profile: r.profile,
    days: r.days,
    totalGold: r.totalGold,
    sport: r.byCategory.sport,
    proches: r.byCategory.proches,
    divers: r.byCategory.divers,
    screen: r.byCategory.screen,
    alcohol: r.byCategory.alcohol,
    vape: r.byCategory.vape,
    porn: r.byCategory.porn,
    quest_base: r.byCategory.quest_base,
    quest_bonus: r.byCategory.quest_bonus,
  }));
  fs.writeFileSync(
    path.join(outDir, 'sqlite-summary.csv'),
    toCsv(summaryRows, [
      'profile',
      'days',
      'totalGold',
      'sport',
      'proches',
      'divers',
      'screen',
      'alcohol',
      'vape',
      'porn',
      'quest_base',
      'quest_bonus',
    ]),
  );

  return { manifest, sqliteResults };
}