import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { pyramidRows } from '../design-system/hero/skillTreeLayout';
import { KingdomZoneGrid } from '../design-system/KingdomZoneGrid';
import { RpgScreenHeader } from '../design-system/ux/RpgScreenHeader';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { migrate } from '../data/db/client';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { screenFreeMonthVisualsForDb } from '../domain/services/trackerMonthVisualsService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';
import { useAppStore } from '../state/appStore';

const wrap = (node: React.ReactElement) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 393, height: 852 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    }}
  >
    <ThemeProvider>{node}</ThemeProvider>
  </SafeAreaProvider>
);

describe('V1-10C — headers', () => {
  test('TabWalletTitleBar — une ligne, cibles 48dp', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ux/TabWalletTitleBar.tsx'), 'utf8');
    expect(src).toMatch(/flexWrap:\s*'nowrap'/);
    expect(src).toMatch(/minHeight:\s*48/);
  });

  test('RpgScreenHeader — chevron retour', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ux/RpgScreenHeader.tsx'), 'utf8');
    expect(src).toMatch(/accessibilityLabel="Retour"/);
    expect(src).toMatch(/‹/);
  });

  test('CategoryHeader — chevron habitudes', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CategoryHeader.tsx'), 'utf8');
    expect(src).toMatch(/nav_back/);
    expect(src).toMatch(/Retour aux habitudes/);
  });

  test('forge — header fixe + scroll contenu', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/kingdom/forge.tsx'), 'utf8');
    expect(src).toMatch(/RpgScreenHeader/);
    expect(src).toMatch(/accessibilityLabel="forge-scroll"/);
    expect(src).not.toMatch(/color: '#d4a843'/);
  });

  test('7 catégories + royaume — portefeuille unique', () => {
    const kingdom = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/adventure.tsx'), 'utf8');
    expect(kingdom).toMatch(/TabWalletTitleBar/);
    expect(kingdom).not.toMatch(/ResourceBar/);
    for (const king of [
      'arena.tsx',
      'bastion.tsx',
      'campaign.tsx',
      'combat.tsx',
      'forge.tsx',
      'remparts.tsx',
      'training.tsx',
    ]) {
      const src = fs.readFileSync(path.join(__dirname, `../../app/kingdom/${king}`), 'utf8');
      expect(src).toMatch(/RpgScreenHeader/);
    }
    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/CategoryHeader/);
    expect(goals).toMatch(/TabWalletTitleBar title="Quêtes"/);
  });
});

describe('V1-10C — trackerMonthVisuals dayStartHour', () => {
  test('abstinence — profil dayStartHour si param absent', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../domain/services/trackerMonthVisualsService.ts'),
      'utf8',
    );
    expect(src).toMatch(/dayStartHour == null \? await profileRepo\.getProfile/);
    expect(src).not.toMatch(/dayStartHour = 4,\n\): Promise/);
  });
});

const dbSuite = nodeSqliteAvailable() ? describe : describe.skip;

dbSuite('V1-10C — calendrier sans écran jour logique', () => {
  test('session nocturne — dayStartHour profil 6', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(`UPDATE profiles SET timezone = 'Europe/Paris', day_start_hour = 6 WHERE id = 1`);
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('sf-night', 'no_screen', 'completed', '2026-06-14T23:30:00.000Z', '2026-06-15T01:00:00.000Z', 5400, 1, '2026-06-15T01:00:00.000Z', '2026-06-15T01:00:00.000Z')`,
    );
    const map = await screenFreeMonthVisualsForDb(t.db, '2026-06-14', '2026-06-16');
    expect(map['2026-06-14']).toBe('success');
    expect(map['2026-06-15']).toBeUndefined();
    t.close();
  });
});

describe('V1-10C — calendrier accessibilité', () => {
  test('MonthlyCalendar — libellé état jour', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/MonthlyCalendar.tsx'), 'utf8');
    expect(src).toMatch(/bilanDayAccessibilityLabel/);
  });
});

describe('V1-10C — divers 3/3', () => {
  test('ActivityCard bloqué', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/DiversTracker.tsx'), 'utf8');
    expect(src).toMatch(/label="Bloqué"/);
    expect(src).toMatch(/Choisir une activité/);
  });
});

describe('V1-10C — proches reward chain', () => {
  test('notifyRealActionReward sur appel', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ProchesTracker.tsx'), 'utf8');
    expect(src).toMatch(/notifyRealActionReward\(\{ icon: '💛', actionLabel: 'Appel enregistré'/);
  });
});

describe('V1-10C — RPG finitions', () => {
  test('pyramide 1-2-3 / 4-5 / 6', () => {
    expect(pyramidRows([1, 2, 3, 4, 5, 6])).toEqual([[1], [2], [3], [4, 5], [6]]);
  });

  test('KingdomZoneGrid — titre campagne dynamique', async () => {
    await render(
      wrap(
        <KingdomZoneGrid
          rempartsLevel={1}
          trainingLevel={1}
          campaignZone="Forêt brumeuse"
          campaignCleared={2}
          campaignTotal={10}
          onZone={() => undefined}
          onCampaign={() => undefined}
        />,
      ),
    );
    expect(screen.getByText(/Campagne — Forêt brumeuse/)).toBeTruthy();
  });

  test('BuildingUpgradeCard factorisé', () => {
    expect(fs.existsSync(path.join(__dirname, '../design-system/kingdom/BuildingUpgradeCard.tsx'))).toBe(true);
    for (const f of ['bastion.tsx', 'remparts.tsx', 'forge.tsx', 'training.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, `../../app/kingdom/${f}`), 'utf8');
      expect(src).toMatch(/BuildingUpgradeCard/);
    }
    const bastion = fs.readFileSync(path.join(__dirname, '../../app/kingdom/bastion.tsx'), 'utf8');
    expect(bastion).not.toMatch(/KingdomScene/);
    expect(bastion).toMatch(/buildingId="bastion"/);
  });

  test('sans écran — barre paliers', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ScreenFreeTracker.tsx'), 'utf8');
    expect(src).toMatch(/ScreenFreeMilestoneBar/);
  });
});

dbSuite('V1-10C — QA19 backup restore (schéma 034)', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver?.version)).toBeGreaterThanOrEqual(34);
  });
  afterEach(() => t.close());

  test('export / import conserve or et éclats', async () => {
    await rpgRepo.creditGold(t.db, 99, 'v10c', 'seed', '2026-06-01T00:00:00.000Z');
    await rpgRepo.addShards(t.db, 5, 'v10c', 'seed-sh');
    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const shardsBefore = (await rpgRepo.getCharacter(t.db)).shards;
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect((await rpgRepo.getCharacter(t2.db)).shards).toBe(shardsBefore);
    t2.close();
  });
});

describe('V1-10C — bilan unités stables', () => {
  test('evolutionSeriesUnit exporté', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/bilanAdvancedService.ts'), 'utf8');
    expect(src).toMatch(/export function evolutionSeriesUnit/);
  });
});

describe('V1-10C — wallet header rendu', () => {
  beforeEach(() => {
    useAppStore.setState({ goldBalance: 12, shardBalance: 3 });
  });

  test('RpgScreenHeader affiche portefeuille', async () => {
    await render(wrap(<RpgScreenHeader title="Bastion" onBack={() => undefined} />));
    expect(screen.getByLabelText('Or 12')).toBeTruthy();
    expect(screen.getByLabelText('Éclats 3')).toBeTruthy();
  });
});