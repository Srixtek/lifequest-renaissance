type RegionSlice = { id: string; stageStart: number; stageEnd: number };

type StageSlice = { stageId: string; number: number };

export function regionIdForStageNumber(regions: RegionSlice[], stageNumber: number): string {
  return (
    regions.find((r) => stageNumber >= r.stageStart && stageNumber <= r.stageEnd)?.id ?? 'forest'
  );
}

export function regionIdForCampaignFight(
  regions: RegionSlice[],
  stages: StageSlice[],
  stageId: string | null | undefined,
  fallbackHighestUnlocked: number,
): string {
  const fromId = stageId ? stages.find((s) => s.stageId === stageId)?.number : undefined;
  const stageNumber = fromId ?? fallbackHighestUnlocked;
  return regionIdForStageNumber(regions, stageNumber);
}