import type { Db } from '../../data/db/client';

export type EconomyLedgerCategory =
  | 'sport'
  | 'proches'
  | 'divers'
  | 'screen'
  | 'alcohol'
  | 'vape'
  | 'porn'
  | 'quest_base'
  | 'quest_bonus'
  | 'kingdom'
  | 'forge'
  | 'other';

export type EconomyLedgerBreakdown = Record<EconomyLedgerCategory, number>;

export function categorizeGoldLedgerKey(idempotencyKey: string, reason: string): EconomyLedgerCategory {
  const key = idempotencyKey;
  const r = reason.toLowerCase();
  if (key.startsWith('renewable:')) return 'quest_base';
  if (key.startsWith('real-action:bonus:')) return 'quest_bonus';
  if (key.startsWith('vape:')) return 'vape';
  if (key.startsWith('porn:')) return 'porn';
  if (key.startsWith('alcohol:')) return 'alcohol';
  if (key.includes('alcohol_zero') || r.includes('alcool')) return 'alcohol';
  if (key.startsWith('real-action:')) {
    if (r.includes('sport') || r.includes('marche')) return 'sport';
    if (r.includes('proches') || r.includes('appel')) return 'proches';
    if (r.includes('divers')) return 'divers';
    if (r.includes('screen') || r.includes('écran')) return 'screen';
    return 'other';
  }
  if (r.includes('forge')) return 'forge';
  if (r.includes('upgrade') || r.includes('bâtiment') || r.includes('royaume')) return 'kingdom';
  return 'other';
}

export async function sumGoldLedgerByCategory(db: Db): Promise<EconomyLedgerBreakdown> {
  const rows = await db.getAllAsync<{ idempotency_key: string; amount: number; reason: string }>(
    `SELECT idempotency_key, amount, reason FROM wallet_ledger WHERE resource = 'gold'`,
  );
  const out: EconomyLedgerBreakdown = {
    sport: 0,
    proches: 0,
    divers: 0,
    screen: 0,
    alcohol: 0,
    vape: 0,
    porn: 0,
    quest_base: 0,
    quest_bonus: 0,
    kingdom: 0,
    forge: 0,
    other: 0,
  };
  for (const row of rows) {
    const amt = Number(row.amount);
    if (amt === 0) continue;
    const cat = categorizeGoldLedgerKey(String(row.idempotency_key), String(row.reason ?? ''));
    out[cat] += amt;
  }
  return out;
}