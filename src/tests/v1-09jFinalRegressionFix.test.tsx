import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { startCombat, getKingdomView } from '../domain/services/kingdomService';
import { useAppStore } from '../state/appStore';
import { registerProgressionEconomySync } from '../domain/services/progressionUiSync';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

let mockDb: unknown;
let mockDbLoadAttempts = 0;
jest.mock('../data/db/client', () => ({
  ...jest.requireActual('../data/db/client'),
  getDb: jest.fn(async () => {
    mockDbLoadAttempts += 1;
    if (mockDbLoadAttempts < 2) throw new Error('base indisponible (test)');
    return mockDb;
  }),
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const ReactRouter = require('react');
  return {
    useRouter: () => ({ push: mockPush, back: jest.fn(), setParams: jest.fn() }),
    useIsFocused: () => true,
    useLocalSearchParams: () => ({}),
    useGlobalSearchParams: () => ({}),
    useFocusEffect: (cb: () => void | (() => void)) => {
      ReactRouter.useEffect(() => {
        const cleanup = cb();
        return cleanup;
      }, [cb]);
    },
  };
});

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../design-system/ThemeProvider';
import KingdomCombatScreen from '@/app/kingdom/combat';
import CampScreen from '@/app/(tabs)/camp';

const describeIf = nodeSqliteAvailable() ? describe : describe.skip;
const suiteUi = nodeSqliteAvailable() ? describe : describe.skip;

describe('V1-09J — garde-fous hooks & FX source', () => {
  test('combat écran — useMemo/useCallback avant early return kingdom', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/kingdom/combat.tsx'), 'utf8');
    const early = src.indexOf('if (!kingdom)');
    expect(early).toBeGreaterThan(0);
    expect(src.indexOf('combatPanelProps = useMemo')).toBeLessThan(early);
    expect(src.indexOf('const onLeave = useCallback')).toBeLessThan(early);
  });

  test('CombatPanel — pas de fallback outcomeReloadSeq', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).not.toMatch(/outcomeReloadSeq/);
    expect(src).toMatch(/floatEnemy/);
    expect(src).toMatch(/setFloatSide\('enemy'\)/);
  });

  test('camp — reload focus stabilisé (getState)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(src).toMatch(/reloadCampOnFocus/);
    expect(src).toMatch(/useAppStore\.getState\(\)/);
    expect(src).not.toMatch(/reloadWhatToDo/);
  });
});

suiteUi('V1-09J — montage écran combat', () => {
  let t: TestDb;
  beforeEach(async () => {
    registerProgressionEconomySync(() => Promise.resolve());
    mockDbLoadAttempts = 0;
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p1', 'Héros', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    await rpgRepo.addGold(t.db, 20, 'seed', '09j-combat', new Date().toISOString());
    await startCombat(t.db);
    mockDb = t.db;
    mockDbLoadAttempts = 0;
  });
  afterEach(() => t.close());

  const wrap = (child: React.ReactElement) => (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>{child}</ThemeProvider>
    </SafeAreaProvider>
  );

  test('erreur chargement → Réessayer → panneau combat', async () => {
    await render(wrap(<KingdomCombatScreen />));
    expect(await screen.findByText('Réessayer')).toBeTruthy();
    fireEvent.press(screen.getByText('Réessayer'));
    await waitFor(() => expect(screen.getByText('Attaquer')).toBeTruthy());
  });
});

suiteUi('V1-09J — accueil refresh loop', () => {
  let t: TestDb;
  let refreshCalls = 0;

  beforeEach(async () => {
    refreshCalls = 0;
    t = await openNodeSqliteDb();
    mockDb = t.db;
    useAppStore.setState({
      profile: {
        id: 'p1',
        pseudo: 'Voyageur',
        classId: 'rodeur',
        tone: 'fantasy',
        dayStartHour: 4,
        timezone: 'Europe/Paris',
        createdAt: '2026-01-01T00:00:00.000Z',
        onboardingDone: true,
      },
      character: {
        level: 2,
        totalXp: 0,
        shards: 0,
        campLevel: 0,
        storyFlagsJson: '{}',
      },
      goals: [],
      todayTracking: {},
      goldBalance: 0,
      ready: true,
      refresh: async () => {
        refreshCalls += 1;
      },
    });
  });
  afterEach(() => t.close());

  test('focus accueil — un seul refresh', async () => {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <ThemeProvider>
          <CampScreen />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    await screen.findByText(/7 habitudes/i);
    await waitFor(() => expect(refreshCalls).toBe(1));
    expect(refreshCalls).toBe(1);
  });
});

describeIf('V1-09J — économie + backup rempli', () => {
  let t: TestDb;
  const NOW = new Date('2026-12-01T10:00:00.000Z');

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p1', 'Test', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
  });
  afterEach(() => t.close());

  test('creditGold — dette partielle puis solde cohérent ledger', async () => {
    await rpgRepo.creditGold(t.db, 2, 'seed', '09j-seed', NOW.toISOString());
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd09j', 'porn:y', 5, 'test', '2026-12-01T10:00:00.000Z')`,
    );
    const ins = await rpgRepo.creditGold(t.db, 8, 'palier', '09j-step', NOW.toISOString());
    expect(ins.status).toBe('inserted');
    if (ins.status === 'inserted') {
      expect(ins.debtSettled).toBe(5);
      expect(ins.netCredited).toBe(3);
    }
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(5);
    const repay = await t.db.getFirstAsync<{ s: number }>(
      `SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger
       WHERE resource='gold' AND idempotency_key LIKE 'compensation:debt-repay:%'`,
    );
    expect(Number(repay?.s)).toBe(5);
  });

  test('migration 034 + export/import royaume + quête — fk_check', async () => {
    await migrate(t.db);
    const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver?.version)).toBeGreaterThanOrEqual(34);
    await rpgRepo.creditGold(t.db, 40, 'seed', '09j-filled', NOW.toISOString());
    await t.db.runAsync(
    `INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
      VALUES ('g09j', 'Marche', 'duration', 'min', 1, 'active', 'sport_minutes', 0, 0, '2026-01-01T00:00:00.000Z', 'sport')`,
  );
    await startCombat(t.db);
    const viewBefore = await getKingdomView(t.db);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.18-qa');
    expect(data.kingdom_combat?.length).toBeGreaterThan(0);
    expect(data.goal_definitions?.length).toBeGreaterThanOrEqual(1);

    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(await rpgRepo.getGoldBalance(t.db));
    const viewAfter = await getKingdomView(t2.db);
    expect(viewAfter.combat.active).toBe(viewBefore.combat.active);
    const fk = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);
    t2.close();
  });
});