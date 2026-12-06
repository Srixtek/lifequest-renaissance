import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { runEconomySim } from '../simulation/economySim/runEconomySim';
import { nodeSqliteAvailable } from './helpers/nodeSqliteDb';

/**
 * Export simulateur V1-11E (SQLite réel, services réels).
 * `npm run sim:economy` exécute ce test en mode complet.
 */
const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-11E — export simulateur économie', () => {
  test('écrit JSON/CSV (manifest, profils, cap, porno)', async () => {
    const full = process.env.SIM_ECONOMY_FULL === '1';
    const outDir =
      process.env.SIM_ECONOMY_OFFICIAL === '1'
        ? path.join(__dirname, '../../internal/sim/v1-11e')
        : path.join(os.tmpdir(), 'lq-economy-jest-export');
    const durations = full ? [7, 30, 90, 365] : [7, 30];
    const profiles = full
      ? undefined
      : (['A_occasional', 'B_regular', 'C_invested', 'F_abuse_divers_labels'] as const);
    const res = await runEconomySim({
      outDir,
      durations,
      profiles: profiles as never,
    });
    expect(res.manifest.referenceTableRows).toBeGreaterThan(10);
    expect(res.sqliteResults.length).toBeGreaterThan(0);
    expect(fs.existsSync(path.join(outDir, 'manifest.json'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'sqlite-summary.csv'))).toBe(true);
  }, fullTimeout());

  function fullTimeout() {
    return process.env.SIM_ECONOMY_FULL === '1' ? 600_000 : 120_000;
  }
});