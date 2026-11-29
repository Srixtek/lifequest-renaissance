import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { REAL_ACTION_POLICY_VERSION } from './realActionRewardPolicy';

type Conn = Db | SqlRunner;

/**
 * Activation persistante et versionnée (table `real_action_policy_versions`, migration 022).
 * La date est celle de l'introduction effective de la politique sur CET appareil : aucune constante arbitraire.
 */

let activationOverride: string | null = null;

/** Tests Jest : force la borne d'activation (prioritaire sur la base). `null` rétablit la lecture en base. */
export function __setPolicyActivatedAtForTests(iso: string | null): void {
  activationOverride = iso;
}

export interface PolicyActivation {
  version: number;
  activatedAt: string;
}

async function ensureActivationRow(conn: Conn): Promise<void> {
  const now = new Date().toISOString();
  await conn.runAsync(
    `INSERT OR IGNORE INTO real_action_policy_versions (version, activated_at, created_at) VALUES (?, ?, ?)`,
    REAL_ACTION_POLICY_VERSION,
    now,
    now,
  );
  await conn.runAsync(
    `INSERT OR IGNORE INTO real_action_policy_versions (version, activated_at, created_at)
     SELECT 2, ?, ? WHERE (SELECT COUNT(*) FROM real_action_policy_versions WHERE version = 2) = 0`,
    now,
    now,
  );
}

export async function getPolicyActivations(conn: Conn): Promise<PolicyActivation[]> {
  if (activationOverride) return [{ version: REAL_ACTION_POLICY_VERSION, activatedAt: activationOverride }];
  let rows = await conn.getAllAsync<{ version: number; activated_at: string }>(
    `SELECT version, activated_at FROM real_action_policy_versions ORDER BY version ASC`,
  );
  if (rows.length === 0) {
    await ensureActivationRow(conn);
    rows = await conn.getAllAsync<{ version: number; activated_at: string }>(
      `SELECT version, activated_at FROM real_action_policy_versions ORDER BY version ASC`,
    );
  }
  return rows.map((r) => ({ version: Number(r.version), activatedAt: String(r.activated_at) }));
}

/** Version de politique en vigueur à cet instant (`null` : politique pas encore introduite → aucune récompense de base). */
export async function policyVersionAt(conn: Conn, iso: string): Promise<number | null> {
  const all = await getPolicyActivations(conn);
  let found: number | null = null;
  for (const a of all) {
    if (iso >= a.activatedAt) found = a.version;
  }
  return found;
}

export async function isPolicyActiveAt(conn: Conn, iso: string): Promise<boolean> {
  return (await policyVersionAt(conn, iso)) != null;
}

/** Date d'activation de la première version : borne « avant = historique figé ». */
export async function firstPolicyActivationAt(conn: Conn): Promise<string> {
  const all = await getPolicyActivations(conn);
  return all[0]!.activatedAt;
}

/**
 * Mission acceptée avant l'activation : elle conserve ses conditions d'origine (paiement intégral à la réclamation,
 * jamais de bonus ×2 calculé sur une base qui n'existait pas).
 */
export async function isLegacyQuestAcceptance(conn: Conn, acceptedAt: string | null | undefined): Promise<boolean> {
  if (!acceptedAt) return true;
  return !(await isPolicyActiveAt(conn, acceptedAt));
}
