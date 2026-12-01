/** Pure responsive geometry, based on the actual inner combat stage width. */
export function computeCombatVisualLayout(sceneWidth: number) {
  if (!Number.isFinite(sceneWidth) || sceneWidth <= 0) throw new Error('Invalid combat scene width');
  const fighterSize = Math.max(52, Math.min(84, Math.floor(sceneWidth * 0.3)));
  const stageHeight = fighterSize + 64;
  return { sceneWidth, fighterSize, stageHeight, requiredHorizontalSpace: fighterSize * 2 + 48 };
}
