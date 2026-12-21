import { LIFESTYLE_PRODUCT } from './lifestyleProduct';

/** Écrans pilotes DA Nocturne cabinet (checkpoint 2 — validation propriétaire avant rollout). */
export type MasterpieceNocturnePilotScreen = 'camp' | 'habits' | 'bilan';

export function isNocturneCabinetPilot(screen: MasterpieceNocturnePilotScreen): boolean {
  return LIFESTYLE_PRODUCT;
}

export function masterpieceDaVariantFor(
  screen: MasterpieceNocturnePilotScreen,
): 'atelier' | 'nocturne' {
  return isNocturneCabinetPilot(screen) ? 'nocturne' : 'atelier';
}