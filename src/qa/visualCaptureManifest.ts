/**
 * V1-10E — matrice captures (fixtures QA harness uniquement).
 * A01–A12 : écrans harness · R01–R11 : variantes / états secondaires.
 */
import { type VisualQaScreenId, VISUAL_QA_VIEWPORTS } from './visualFixtures';

export type VisualCaptureId =
  | 'A01'
  | 'A02'
  | 'A03'
  | 'A04'
  | 'A05'
  | 'A06'
  | 'A07'
  | 'A08'
  | 'A09'
  | 'A10'
  | 'A11'
  | 'A12'
  | 'R01'
  | 'R02'
  | 'R03'
  | 'R04'
  | 'R05'
  | 'R06'
  | 'R07'
  | 'R08'
  | 'R09'
  | 'R10'
  | 'R11';

export type VisualCaptureSpec = {
  id: VisualCaptureId;
  label: string;
  screen: VisualQaScreenId;
  /** combat : true = issue victoire simulée */
  combatVictory?: boolean;
  /** overlay récompense global */
  showOverlay?: boolean;
  viewports: readonly { id: string; width: number; height: number }[];
};

/** Largeurs obligatoires 360 & 393 ; 320/412 ajoutées où layout sensible */
const BASE_VP = VISUAL_QA_VIEWPORTS.filter((v) => v.id === 'classic' || v.id === 'tall');
const WIDE_VP = VISUAL_QA_VIEWPORTS.filter(
  (v) => v.id === 'classic' || v.id === 'tall' || v.id === 'narrow' || v.id === 'wide',
);

export const VISUAL_CAPTURE_MATRIX: VisualCaptureSpec[] = [
  { id: 'A01', label: 'Accueil fixture A', screen: 'home', viewports: BASE_VP },
  { id: 'A02', label: 'Inventaire B', screen: 'inventory', viewports: WIDE_VP },
  { id: 'A03', label: 'Personnage C', screen: 'character', viewports: BASE_VP },
  { id: 'A04', label: 'Forge D', screen: 'forge', viewports: BASE_VP },
  { id: 'A05', label: 'Combat tour E', screen: 'combat', combatVictory: false, viewports: WIDE_VP },
  { id: 'A06', label: 'Combat victoire E₂', screen: 'combat', combatVictory: true, viewports: WIDE_VP },
  { id: 'A07', label: 'Habitudes F', screen: 'habits', viewports: BASE_VP },
  { id: 'A08', label: 'Missions G', screen: 'missions', viewports: BASE_VP },
  { id: 'A09', label: 'Chronos H', screen: 'chronos', viewports: BASE_VP },
  { id: 'A10', label: 'Compétences I', screen: 'skills', viewports: WIDE_VP },
  { id: 'A11', label: 'Royaume J1', screen: 'kingdom', viewports: WIDE_VP },
  { id: 'A12', label: 'Campagne J2', screen: 'campaign', viewports: WIDE_VP },
  { id: 'R01', label: 'Royaume hub (regression)', screen: 'kingdom', viewports: BASE_VP },
  { id: 'R02', label: 'Bilan J3', screen: 'bilan', viewports: BASE_VP },
  { id: 'R03', label: 'Forge statique', screen: 'forge', viewports: BASE_VP },
  { id: 'R04', label: 'Chronos étendu', screen: 'chronos', viewports: WIDE_VP },
  { id: 'R05', label: 'Habitudes chips', screen: 'habits', viewports: WIDE_VP },
  { id: 'R06', label: 'Missions', screen: 'missions', viewports: WIDE_VP },
  { id: 'R07', label: 'Inventaire grille', screen: 'inventory', viewports: BASE_VP },
  { id: 'R08', label: 'Personnage fiche', screen: 'character', viewports: WIDE_VP },
  { id: 'R09', label: 'Arbre compétences', screen: 'skills', viewports: BASE_VP },
  { id: 'R10', label: 'Campagne progression', screen: 'campaign', viewports: BASE_VP },
  { id: 'R11', label: 'Overlay récompense', screen: 'combat', showOverlay: true, combatVictory: false, viewports: BASE_VP },
];

export function expectedCapturePaths(rootDir: string): string[] {
  const paths: string[] = [];
  for (const spec of VISUAL_CAPTURE_MATRIX) {
    for (const vp of spec.viewports) {
      paths.push(`${rootDir}/captures/${spec.id}-${vp.id}-${vp.width}x${vp.height}.png`);
    }
  }
  return paths;
}