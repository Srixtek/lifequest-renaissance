/** Jours calendaires restants dans une fenêtre incluant today et weekEnd (dates YYYY-MM-DD). */
export function daysRemainingInclusive(today: string, periodEnd: string): number {
  const start = new Date(`${today}T12:00:00`);
  const end = new Date(`${periodEnd}T12:00:00`);
  const diff = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return Math.max(0, diff + 1);
}