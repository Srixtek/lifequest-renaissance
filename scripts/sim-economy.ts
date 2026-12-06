#!/usr/bin/env npx tsx
/**
 * Simulateur économie V1-11E — règles réelles + SQLite Node.
 * Usage : npm run sim:economy [-- --out internal/sim/v1-11e]
 */
import { runEconomySim } from '../src/simulation/economySim/runEconomySim';

async function main() {
  const outIdx = process.argv.indexOf('--out');
  const outDir = outIdx >= 0 ? process.argv[outIdx + 1] : undefined;
  const { manifest, sqliteResults } = await runEconomySim({ outDir });
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        ok: true,
        outDir: outDir ?? 'internal/sim/v1-11e',
        profiles: manifest.sqliteProfiles.length,
        runs: sqliteResults.length,
        capStrategyRetained: 'B_progressive_shared',
        porno24h: manifest.porno24h,
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});