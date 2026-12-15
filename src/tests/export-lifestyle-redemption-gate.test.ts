/**
 * Génère qa/fixtures/lifestyle-redemption-gate.lqbackup (Phase E).
 * Run: JEST_LIFESTYLE_PRODUCT=1 EXPORT_LIFESTYLE_REDEMPTION_GATE=1 npx jest --testPathPatterns=export-lifestyle-redemption-gate --runInBand
 */
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { exportBackupPayload } from '../domain/services/backupService';
import { buildLifestyleMasterpieceSnapshot } from '../domain/services/lifestyleMasterpieceDataSnapshot';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import {
  assertFixtureNonEmpty,
  seedLifestyleRedemptionFixture,
} from './helpers/lifestyleRedemptionFixture';

const runExport = process.env.EXPORT_LIFESTYLE_REDEMPTION_GATE === '1';
const describeIf = runExport && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('export lifestyle redemption gate fixture', () => {
  test('write qa/fixtures/lifestyle-redemption-gate.lqbackup', async () => {
    const t = await openNodeSqliteDb();
    try {
      const stats = await seedLifestyleRedemptionFixture(t.db);
      assertFixtureNonEmpty(stats);
      const snap = await buildLifestyleMasterpieceSnapshot(t.db);
      const { manifest, data } = await exportBackupPayload(t.db, 'lifestyle-redemption-gate');

      const outDir = path.join(process.cwd(), 'qa', 'fixtures');
      fs.mkdirSync(outDir, { recursive: true });

      const zip = new JSZip();
      zip.file('manifest.json', JSON.stringify(manifest, null, 2));
      zip.file('data.json', JSON.stringify(data));
      const buf = Buffer.from(await zip.generateAsync({ type: 'base64' }), 'base64');
      const backupPath = path.join(outDir, 'lifestyle-redemption-gate.lqbackup');
      fs.writeFileSync(backupPath, buf);

      fs.writeFileSync(
        path.join(outDir, 'lifestyle-redemption-gate-meta.json'),
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            stats,
            gateDataSnapshot: snap,
            gatePointsSnapshot: stats.pointsTotal,
            backupBytes: buf.length,
          },
          null,
          2,
        ),
      );

      expect(buf.length).toBeGreaterThan(256);
      expect(stats.pointsTotal).toBeGreaterThan(0);
    } finally {
      t.close();
    }
  });
});