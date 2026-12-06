/** Clés économiques Divers (V1-11E) — alignées preuves quêtes sans bloquer explicitNew catalogue. */

export function normalizeDiversCustomLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Comptage plafond journalier : custom_other par libellé, sinon par activityId. */
export function diversDailyLimitScope(activityId: string, customLabel: string | null | undefined): string {
  if (activityId === 'custom_other') {
    const n = normalizeDiversCustomLabel(customLabel ?? '');
    return n ? `custom_other:${n}` : 'custom_other:__empty__';
  }
  return activityId;
}

/**
 * Groupe real_action : une récompense par libellé custom / jour ;
 * pour le catalogue, une par occurrence (explicitNew) jusqu'à la limite journalière.
 */
export function diversRealActionEvidenceGroup(
  localDate: string,
  activityId: string,
  customLabel: string | null | undefined,
  occurrenceIndex: number,
): string {
  if (activityId === 'custom_other') {
    const n = normalizeDiversCustomLabel(customLabel ?? '');
    return `divers:${localDate}:custom:${n || '__empty__'}`;
  }
  if (occurrenceIndex <= 0) return `divers:${localDate}:${activityId}`;
  return `divers:${localDate}:${activityId}:${occurrenceIndex + 1}`;
}