/**
 * Config partagée captures V1-10E-R (manifest, Playwright, qa:visual).
 */
import { type VisualQaScreenId, VISUAL_QA_VIEWPORTS } from './visualFixtures';

export type VisualCaptureKind = 'production-route' | 'production-component' | 'placeholder';

export type VisualRenderType = 'fullPage' | 'viewport' | 'scroll-section';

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
  | 'R11'
  | 'SC01'
  | 'SC02'
  | 'SC03'
  | 'SC04'
  | 'SC05'
  | 'SC06'
  | 'C01'
  | 'C02'
  | 'C03'
  | 'C04';

export type VisualCaptureSpec = {
  id: VisualCaptureId;
  label: string;
  screen: VisualQaScreenId;
  captureKind: VisualCaptureKind;
  renderType: VisualRenderType;
  /** testID Playwright pour scroll-section */
  scrollMarker?: string;
  combatVictory?: boolean;
  showOverlay?: boolean;
  /** variante classe personnage */
  classId?: 'rodeur' | 'gardien' | 'sage' | 'artisan';
  viewports: readonly { id: string; width: number; height: number }[];
  mandatoryProduction?: boolean;
};

const BASE_VP = VISUAL_QA_VIEWPORTS.filter((v) => v.id === 'classic' || v.id === 'tall');
const WIDE_VP = VISUAL_QA_VIEWPORTS.filter(
  (v) => v.id === 'narrow' || v.id === 'classic' || v.id === 'tall' || v.id === 'wide',
);

/** Écrans obligatoirement production-component ou production-route (qa:visual rejette placeholder). */
export const MANDATORY_PRODUCTION_SCREENS: VisualQaScreenId[] = [
  'inventory',
  'character',
  'combat',
  'skills',
  'kingdom',
  'campaign',
];

export const VISUAL_CAPTURE_MATRIX: VisualCaptureSpec[] = [
  { id: 'A01', label: 'Accueil', screen: 'home', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'A02', label: 'Inventaire', screen: 'inventory', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP, mandatoryProduction: true },
  { id: 'A03', label: 'Personnage', screen: 'character', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'A04', label: 'Forge', screen: 'forge', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'A05', label: 'Combat tour', screen: 'combat', captureKind: 'production-component', renderType: 'fullPage', combatVictory: false, viewports: WIDE_VP, mandatoryProduction: true },
  { id: 'A06', label: 'Combat victoire', screen: 'combat', captureKind: 'production-component', renderType: 'fullPage', combatVictory: true, viewports: WIDE_VP, mandatoryProduction: true },
  { id: 'A07', label: 'Habitudes', screen: 'habits', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'A08', label: 'Missions', screen: 'missions', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'A09', label: 'Chronos', screen: 'chronos', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'A10', label: 'Compétences', screen: 'skills', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP, mandatoryProduction: true },
  { id: 'A11', label: 'Royaume', screen: 'kingdom', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP, mandatoryProduction: true },
  { id: 'A12', label: 'Campagne', screen: 'campaign', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP, mandatoryProduction: true },
  { id: 'R01', label: 'Royaume hub', screen: 'kingdom', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP },
  { id: 'R02', label: 'Bilan', screen: 'bilan', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'R03', label: 'Forge détail', screen: 'forge', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP },
  { id: 'R04', label: 'Chronos étendu', screen: 'chronos', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP },
  { id: 'R05', label: 'Habitudes chips', screen: 'habits', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP },
  { id: 'R06', label: 'Missions quêtes', screen: 'missions', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP },
  { id: 'R07', label: 'Inventaire grille', screen: 'inventory', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP },
  { id: 'R08', label: 'Personnage fiche', screen: 'character', captureKind: 'production-component', renderType: 'fullPage', viewports: WIDE_VP },
  { id: 'R09', label: 'Arbre compétences', screen: 'skills', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP },
  { id: 'R10', label: 'Campagne progression', screen: 'campaign', captureKind: 'production-component', renderType: 'fullPage', viewports: BASE_VP },
  { id: 'R11', label: 'Overlay récompense', screen: 'combat', captureKind: 'production-component', renderType: 'fullPage', showOverlay: true, combatVictory: false, viewports: BASE_VP },
  { id: 'SC01', label: 'Forge bas', screen: 'forge', captureKind: 'production-component', renderType: 'scroll-section', scrollMarker: 'visual-qa-marker-forge-bottom', viewports: BASE_VP },
  { id: 'SC02', label: 'Héros 5 slots', screen: 'character', captureKind: 'production-component', renderType: 'scroll-section', scrollMarker: 'visual-qa-marker-hero-slots', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'SC03', label: '6 compétences', screen: 'skills', captureKind: 'production-component', renderType: 'scroll-section', scrollMarker: 'visual-qa-marker-skills-6', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'SC04', label: '4 bâtiments', screen: 'kingdom', captureKind: 'production-component', renderType: 'scroll-section', scrollMarker: 'visual-qa-marker-kingdom-buildings', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'SC05', label: 'Bilan records', screen: 'bilan', captureKind: 'production-component', renderType: 'scroll-section', scrollMarker: 'visual-qa-marker-bilan-grid', viewports: BASE_VP, mandatoryProduction: true },
  { id: 'SC06', label: 'Actions combat', screen: 'combat', captureKind: 'production-component', renderType: 'scroll-section', scrollMarker: 'visual-qa-marker-combat-actions', viewports: BASE_VP, combatVictory: false, mandatoryProduction: true },
  { id: 'C01', label: 'Classe gardien', screen: 'character', captureKind: 'production-component', renderType: 'viewport', classId: 'gardien', viewports: BASE_VP },
  { id: 'C02', label: 'Classe sage', screen: 'character', captureKind: 'production-component', renderType: 'viewport', classId: 'sage', viewports: BASE_VP },
  { id: 'C03', label: 'Classe artisan', screen: 'character', captureKind: 'production-component', renderType: 'viewport', classId: 'artisan', viewports: BASE_VP },
  { id: 'C04', label: 'Classe rodeur', screen: 'character', captureKind: 'production-component', renderType: 'viewport', classId: 'rodeur', viewports: BASE_VP },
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

export function captureFilename(spec: VisualCaptureSpec, vp: { id: string; width: number; height: number }): string {
  return `${spec.id}-${vp.id}-${vp.width}x${vp.height}.png`;
}