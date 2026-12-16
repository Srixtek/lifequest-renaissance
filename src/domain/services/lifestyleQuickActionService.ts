import { Alert } from 'react-native';
import { getDb } from '../../data/db/client';
import { declareZeroDay } from './alcoholTrackerService';
import { alcoholLogicalDate } from '../rules/alcohol';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import { startChallengeSession } from './challengeService';
import { getActiveChallenge } from './challengeService';
import type { ActivityIntent } from './dailyQuestNavigation';

export type QuickActionResult = { ok: true; message: string } | { ok: false; message: string };

export async function quickAlcoholZeroDay(): Promise<QuickActionResult> {
  const db = await getDb();
  const profile = await profileRepo.getProfile(db);
  const today = alcoholLogicalDate(new Date(), profile?.timezone, profile?.dayStartHour ?? 4);
  const r = await declareZeroDay(db, today);
  if (r.ok) {
    return {
      ok: true,
      message: r.alreadyDeclared ? 'Ce jour était déjà confirmé sans alcool.' : 'Jour sans alcool enregistré.',
    };
  }
  if (r.code === 'has_consumption') {
    return { ok: false, message: 'Des consommations sont déjà enregistrées ce jour-là.' };
  }
  return { ok: false, message: 'Impossible de confirmer ce jour.' };
}

export async function quickStartWalk(): Promise<QuickActionResult> {
  const db = await getDb();
  const existing = await getActiveChallenge(db, 'sport');
  if (existing?.sportActivityId === 'walking') {
    return { ok: false, message: 'Une marche est déjà en cours.' };
  }
  const r = await startChallengeSession(db, 'sport', 30 * 60, { sportActivityId: 'walking' });
  if (r.ok) return { ok: true, message: 'Marche démarrée — chrono lancé.' };
  return { ok: false, message: 'Impossible de démarrer la marche (chrono sport déjà actif ?).' };
}

export function prochesCallIntent(): ActivityIntent {
  return { target: 'proches', action: 'call', nonce: Date.now() };
}

export function diversPickIntent(): ActivityIntent {
  return { target: 'divers', action: 'pick', nonce: Date.now() };
}

export function confirmAlcoholZero(onConfirm: () => void) {
  Alert.alert(
    'Jour sans alcool',
    'Confirmer que tu n’as pas consommé d’alcool aujourd’hui ? (Une absence de saisie ne compte pas comme jour sobre.)',
    [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Confirmer', onPress: onConfirm },
    ],
  );
}