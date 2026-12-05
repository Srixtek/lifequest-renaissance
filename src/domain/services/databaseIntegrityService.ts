import type { Db } from '../../data/db/client';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';

export type IntegritySeverity = 'error' | 'warn';

export interface IntegrityIssue {
  code: string;
  message: string;
  severity: IntegritySeverity;
}

export interface IntegrityReport {
  ok: boolean;
  issues: IntegrityIssue[];
  checkedAt: string;
}

export async function runDatabaseIntegrity(db: Db): Promise<IntegrityReport> {
  const issues: IntegrityIssue[] = [];
  const checkedAt = new Date().toISOString();

  const integrityRows = await db.getAllAsync<Record<string, string>>(`PRAGMA integrity_check`);
  for (const row of integrityRows) {
    const msg = String(row.integrity_check ?? Object.values(row)[0] ?? row);
    if (msg !== 'ok') {
      issues.push({ code: 'SQLITE_INTEGRITY', message: msg, severity: 'error' });
    }
  }

  const fkRows = await db.getAllAsync(`PRAGMA foreign_key_check`);
  if (fkRows.length > 0) {
    issues.push({
      code: 'FOREIGN_KEY',
      message: `${fkRows.length} violation(s) FK`,
      severity: 'error',
    });
  }

  const schemaRow = await db.getFirstAsync<{ version: number }>(
    `SELECT MAX(version) AS version FROM schema_migrations`,
  );
  if (!schemaRow?.version) {
    issues.push({ code: 'SCHEMA_EMPTY', message: 'Aucune migration enregistrée', severity: 'error' });
  }

  const profile = await db.getFirstAsync(`SELECT 1 AS ok FROM profiles LIMIT 1`);
  if (!profile) {
    issues.push({ code: 'NO_PROFILE', message: 'Profil absent', severity: 'warn' });
  }

  const char = await db.getFirstAsync(`SELECT 1 AS ok FROM character_progress LIMIT 1`);
  if (!char) {
    issues.push({ code: 'NO_CHARACTER', message: 'Progression héros absente', severity: 'error' });
  }

  const ledgerSum = await db.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM wallet_ledger
     WHERE resource = 'gold'
       AND idempotency_key NOT LIKE 'compensation:debt-repay:%'`,
  );
  const balance = await rpgRepo.getGoldBalance(db);
  if (Number(ledgerSum?.s ?? 0) !== balance) {
    issues.push({
      code: 'ECONOMY_GOLD_MISMATCH',
      message: 'Solde or incohérent avec le ledger',
      severity: 'error',
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  return { ok: !hasError, issues, checkedAt };
}