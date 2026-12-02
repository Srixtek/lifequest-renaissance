/** Session d'entraînement en cours (combat actif uniquement — pas l'écran résultat). */
export function isTrainingCombatActive(combat: { combatMode: string; active: boolean }): boolean {
  return combat.combatMode === 'training' && combat.active;
}