/** Palettes LifeQuest — 6 thèmes fantasy, sémantiques partagées. */

export type ThemeId = 'emeraude' | 'saphir' | 'rubis' | 'obsidienne' | 'amethyste' | 'ambre';

export type ThemeColors = {
  bg: string;
  bgElevated: string;
  mist: string;
  card: string;
  cardHighlight: string;
  ink: string;
  muted: string;
  forest: string;
  emerald: string;
  emeraldBright: string;
  emeraldDim: string;
  copper: string;
  copperDim: string;
  gold: string;
  goldBright: string;
  goldDim: string;
  glow: string;
  glowSoft: string;
  ember: string;
  emberDim: string;
  success: string;
  warn: string;
  danger: string;
  line: string;
  lineBright: string;
};

export const DEFAULT_THEME_ID: ThemeId = 'emeraude';

export const THEME_CATALOG: Record<
  ThemeId,
  { id: ThemeId; label: string; tagline: string; shards: string; preview: [string, string, string] }
> = {
  emeraude: {
    id: 'emeraude',
    label: 'Émeraude',
    tagline: 'Forêt nocturne et lueurs elfiques',
    shards: '#4DAF8C',
    preview: ['#070F0E', '#3D8B72', '#D4B56A'],
  },
  saphir: {
    id: 'saphir',
    label: 'Saphir',
    tagline: 'Abysses glacées et nébuleuses bleues',
    shards: '#5B9BD5',
    preview: ['#060A14', '#2E6BB0', '#8CB4E8'],
  },
  rubis: {
    id: 'rubis',
    label: 'Rubis',
    tagline: 'Forge ardente et braises cramoisies',
    shards: '#E25858',
    preview: ['#140808', '#B54040', '#E8A85A'],
  },
  obsidienne: {
    id: 'obsidienne',
    label: 'Obsidienne',
    tagline: 'Pierre noire et reflets froids',
    shards: '#9BA3B0',
    preview: ['#050506', '#3D4450', '#C9B896'],
  },
  amethyste: {
    id: 'amethyste',
    label: 'Améthyste',
    tagline: 'Grotte cristalline et brumes violettes',
    shards: '#A67FD4',
    preview: ['#0C0814', '#7A4FA8', '#D4B0F0'],
  },
  ambre: {
    id: 'ambre',
    label: 'Ambre',
    tagline: 'Braise douce et miel doré',
    shards: '#E8A43A',
    preview: ['#120E08', '#C17F4A', '#F0D080'],
  },
};

const EMERAUDE: ThemeColors = {
  bg: '#070F0E',
  bgElevated: '#0F2420',
  mist: '#163A34',
  card: '#0D1F1C',
  cardHighlight: '#132A26',
  ink: '#E8F4EF',
  muted: '#8FA89F',
  forest: '#0A1E1B',
  emerald: '#3D8B72',
  emeraldBright: '#4DAF8C',
  emeraldDim: '#2A6352',
  copper: '#C17F4A',
  copperDim: '#8F5A32',
  gold: '#D4B56A',
  goldBright: '#E8CD82',
  goldDim: '#9A7D3E',
  glow: '#5EB89A',
  glowSoft: 'rgba(94, 184, 154, 0.18)',
  ember: '#E0A45A',
  emberDim: '#B8792E',
  success: '#5FAF7A',
  warn: '#D4A017',
  danger: '#C75C5C',
  line: '#243D38',
  lineBright: '#3A5A52',
};

const SAPHIR: ThemeColors = {
  ...EMERAUDE,
  bg: '#060A14',
  bgElevated: '#0E1A2E',
  mist: '#152848',
  card: '#0B1528',
  cardHighlight: '#132040',
  ink: '#E6EEF8',
  muted: '#8A9BB5',
  forest: '#081220',
  emerald: '#2E6BB0',
  emeraldBright: '#5B9BD5',
  emeraldDim: '#1E4A7A',
  copper: '#6B8FC4',
  copperDim: '#4A648E',
  gold: '#8CB4E8',
  goldBright: '#A8CCFF',
  goldDim: '#5A7AA8',
  glow: '#6AA8E8',
  glowSoft: 'rgba(106, 168, 232, 0.18)',
  ember: '#7BB0E8',
  emberDim: '#4A78B0',
  success: '#5A9E88',
  warn: '#D4A84A',
  danger: '#D06068',
  line: '#243048',
  lineBright: '#3A5070',
};

const RUBIS: ThemeColors = {
  ...EMERAUDE,
  bg: '#140808',
  bgElevated: '#281010',
  mist: '#3A1818',
  card: '#1F0C0C',
  cardHighlight: '#2C1414',
  ink: '#F8ECEC',
  muted: '#B59898',
  forest: '#1A0808',
  emerald: '#B54040',
  emeraldBright: '#E25858',
  emeraldDim: '#802828',
  copper: '#D07050',
  copperDim: '#9A4830',
  gold: '#E8A85A',
  goldBright: '#F0C078',
  goldDim: '#A87840',
  glow: '#E87868',
  glowSoft: 'rgba(232, 120, 104, 0.18)',
  ember: '#F0B060',
  emberDim: '#C08040',
  success: '#6AA870',
  warn: '#E0B030',
  danger: '#E04040',
  line: '#402828',
  lineBright: '#604040',
};

const OBSIDIENNE: ThemeColors = {
  ...EMERAUDE,
  bg: '#050506',
  bgElevated: '#12141A',
  mist: '#1E222A',
  card: '#0E1014',
  cardHighlight: '#181C24',
  ink: '#ECEEF2',
  muted: '#8E939C',
  forest: '#0A0B0E',
  emerald: '#5C6470',
  emeraldBright: '#9BA3B0',
  emeraldDim: '#3D4450',
  copper: '#A89878',
  copperDim: '#786858',
  gold: '#C9B896',
  goldBright: '#E0D0B0',
  goldDim: '#908060',
  glow: '#B0B8C4',
  glowSoft: 'rgba(176, 184, 196, 0.14)',
  ember: '#D0C0A0',
  emberDim: '#988870',
  success: '#6A9878',
  warn: '#D0A838',
  danger: '#C86868',
  line: '#2A2E36',
  lineBright: '#404650',
};

const AMETHYSTE: ThemeColors = {
  ...EMERAUDE,
  bg: '#0C0814',
  bgElevated: '#1A1028',
  mist: '#2A1840',
  card: '#140E20',
  cardHighlight: '#201430',
  ink: '#F0E8F8',
  muted: '#A898B8',
  forest: '#100818',
  emerald: '#7A4FA8',
  emeraldBright: '#A67FD4',
  emeraldDim: '#583878',
  copper: '#B878C8',
  copperDim: '#885898',
  gold: '#D4B0F0',
  goldBright: '#E8C8FF',
  goldDim: '#9880B8',
  glow: '#C088E0',
  glowSoft: 'rgba(192, 136, 224, 0.18)',
  ember: '#D0A0E8',
  emberDim: '#9870B0',
  success: '#68A888',
  warn: '#E0B048',
  danger: '#D05888',
  line: '#302848',
  lineBright: '#483868',
};

const AMBRE: ThemeColors = {
  ...EMERAUDE,
  bg: '#120E08',
  bgElevated: '#241A0E',
  mist: '#3A2810',
  card: '#1A1408',
  cardHighlight: '#2A2010',
  ink: '#F8F0E4',
  muted: '#B0A090',
  forest: '#140E06',
  emerald: '#C17F4A',
  emeraldBright: '#E8A43A',
  emeraldDim: '#986030',
  copper: '#D89848',
  copperDim: '#A07030',
  gold: '#F0D080',
  goldBright: '#FFE8A8',
  goldDim: '#B89850',
  glow: '#F0B858',
  glowSoft: 'rgba(240, 184, 88, 0.2)',
  ember: '#F0C060',
  emberDim: '#C09038',
  success: '#78A868',
  warn: '#E8C030',
  danger: '#D06848',
  line: '#403020',
  lineBright: '#604838',
};

export const THEME_PALETTES: Record<ThemeId, ThemeColors> = {
  emeraude: EMERAUDE,
  saphir: SAPHIR,
  rubis: RUBIS,
  obsidienne: OBSIDIENNE,
  amethyste: AMETHYSTE,
  ambre: AMBRE,
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return value != null && value in THEME_PALETTES;
}

export function getThemeColors(id: ThemeId): ThemeColors {
  return THEME_PALETTES[id] ?? THEME_PALETTES.emeraude;
}