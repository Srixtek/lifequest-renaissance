/**
 * Silhouettes SVG distinctes par famille d'équipement (V1-10H-R4).
 * Appelées depuis EquipmentItemArt — formes reconnaissables, pas des variantes quasi identiques.
 */
import React from 'react';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme';

type ArtProps = { fill: string; gem?: string };

const STROKE = colors.ink;

export function DaggerArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path
        d="M38 14 L42 46 L34 50 L30 18 Z"
        fill={fill}
        stroke={STROKE}
        strokeWidth="0.65"
      />
      <Path d="M32 44 L36 52 L28 52 Z" fill={fill} opacity={0.9} />
      <Rect x="26" y="50" width="12" height="4" rx="1" fill="#4A4038" />
      {gem ? <Circle cx="36" cy="20" r="2.5" fill={gem} /> : null}
    </>
  );
}

export function SwordArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M32 10 V44" stroke={fill} strokeWidth="5" strokeLinecap="round" />
      <Path d="M32 12 L34 42 L30 42 Z" fill={fill} stroke={STROKE} strokeWidth="0.5" />
      <Rect x="22" y="42" width="20" height="4" rx="1" fill={fill} />
      <Rect x="28" y="46" width="8" height="8" rx="1" fill="#4A4038" stroke={STROKE} strokeWidth="0.4" />
      {gem ? <Circle cx="32" cy="16" r="3" fill={gem} /> : null}
    </>
  );
}

export function BowArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path
        d="M20 46 Q28 12 44 46"
        fill="none"
        stroke={fill}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <Line x1="22" y1="44" x2="42" y2="44" stroke={colors.cardHighlight} strokeWidth="0.8" />
      <Rect x="38" y="40" width="6" height="12" rx="1" fill="#5C4A38" />
      {gem ? <Circle cx="32" cy="24" r="2.5" fill={gem} /> : null}
    </>
  );
}

export function MaceArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Rect x="30" y="26" width="4" height="26" rx="1" fill="#5C4A38" />
      <Circle cx="32" cy="20" r="11" fill={fill} stroke={STROKE} strokeWidth="0.65" />
      <Circle cx="26" cy="16" r="3" fill={fill} stroke={STROKE} strokeWidth="0.4" />
      <Circle cx="38" cy="14" r="3" fill={fill} stroke={STROKE} strokeWidth="0.4" />
      <Circle cx="32" cy="10" r="2.5" fill={fill} stroke={STROKE} strokeWidth="0.4" />
      {gem ? <Circle cx="32" cy="20" r="4" fill={gem} /> : null}
    </>
  );
}

export function LanceArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Line x1="32" y1="8" x2="32" y2="50" stroke={fill} strokeWidth="2.5" strokeLinecap="round" />
      <Path d="M32 8 L36 18 L28 18 Z" fill={fill} stroke={STROKE} strokeWidth="0.5" />
      <Path d="M24 16 L40 20 L24 24 Z" fill={fill} opacity={0.85} />
      <Rect x="28" y="48" width="8" height="6" rx="1" fill="#4A4038" />
      {gem ? <Ellipse cx="32" cy="14" rx="3" ry="2" fill={gem} /> : null}
    </>
  );
}

export function TunicArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M24 16 H40 L44 50 H20 Z" fill={fill} stroke={STROKE} strokeWidth="0.6" />
      <Path d="M24 16 Q32 22 40 16" fill="none" stroke={colors.cardHighlight} strokeWidth="1" />
      <Line x1="32" y1="20" x2="32" y2="48" stroke={colors.cardHighlight} strokeWidth="0.8" opacity={0.45} />
      {gem ? <Circle cx="32" cy="28" r="3" fill={gem} /> : null}
    </>
  );
}

export function CuirassArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M18 18 H46 L50 52 H14 Z" fill={fill} stroke={STROKE} strokeWidth="0.65" />
      <Path d="M18 18 L32 28 L46 18" fill="none" stroke={colors.cardHighlight} strokeWidth="1" />
      <Rect x="28" y="30" width="8" height="14" rx="1" fill={colors.card} opacity={0.35} />
      {gem ? <Ellipse cx="32" cy="32" rx="4" ry="3" fill={gem} /> : null}
    </>
  );
}

export function CloakArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M22 14 Q32 20 42 14 L48 52 Q32 46 16 52 Z" fill={fill} stroke={STROKE} strokeWidth="0.6" />
      <Path d="M28 14 V22 M36 14 V22" stroke={colors.cardHighlight} strokeWidth="0.8" />
      {gem ? <Circle cx="32" cy="24" r="3" fill={gem} /> : null}
    </>
  );
}

export function BreastplateArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M20 20 H44 L42 54 H22 Z" fill={fill} stroke={STROKE} strokeWidth="0.65" />
      <Path d="M22 26 H42 M24 34 H40 M26 42 H38" stroke={colors.cardHighlight} strokeWidth="0.7" opacity={0.5} />
      {gem ? <Rect x="28" y="30" width="8" height="6" rx="1" fill={gem} /> : null}
    </>
  );
}

export function GauntletArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M22 22 H42 L44 48 H20 Z" fill={fill} stroke={STROKE} strokeWidth="0.6" />
      <Rect x="24" y="36" width="16" height="14" rx="3" fill={fill} opacity={0.9} stroke={STROKE} strokeWidth="0.5" />
      <Line x1="26" y1="40" x2="38" y2="40" stroke={colors.cardHighlight} strokeWidth="0.8" />
      {gem ? <Circle cx="32" cy="28" r="2.5" fill={gem} /> : null}
    </>
  );
}

export function AmuletArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Ellipse cx="32" cy="40" rx="10" ry="12" fill={fill} stroke={colors.goldDim} strokeWidth="1" />
      <Path d="M32 14 Q38 22 32 28 Q26 22 32 14" fill="none" stroke={colors.goldDim} strokeWidth="1.2" />
      {gem ? <Circle cx="32" cy="38" r="5" fill={gem} /> : <Circle cx="32" cy="38" r="4" fill={colors.card} opacity={0.4} />}
    </>
  );
}

export function TalismanDiscArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Circle cx="32" cy="32" r="16" fill={fill} stroke={colors.goldDim} strokeWidth="1.2" />
      <Path d="M32 18 L36 28 L46 28 L38 34 L41 44 L32 38 L23 44 L26 34 L18 28 L28 28 Z" fill={gem ?? colors.cardHighlight} opacity={0.85} />
    </>
  );
}

export function TrinketArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Circle cx="28" cy="36" r="8" fill={fill} stroke={STROKE} strokeWidth="0.5" />
      <Circle cx="38" cy="30" r="6" fill={fill} stroke={STROKE} strokeWidth="0.5" opacity={0.9} />
      <Line x1="32" y1="18" x2="32" y2="26" stroke={colors.goldDim} strokeWidth="1" />
      {gem ? <Circle cx="28" cy="36" r="3" fill={gem} /> : null}
    </>
  );
}

export function RuneArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Rect x="20" y="18" width="24" height="28" rx="3" fill={fill} stroke={STROKE} strokeWidth="0.6" />
      <Path d="M26 24 H38 M26 32 H38 M26 40 H34" stroke={gem ?? colors.cardHighlight} strokeWidth="1.2" />
    </>
  );
}

export function SealArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Circle cx="32" cy="34" r="14" fill={fill} stroke={colors.goldDim} strokeWidth="1" />
      <Rect x="26" y="14" width="12" height="10" rx="2" fill={colors.goldDim} />
      <Circle cx="32" cy="34" r="7" fill="none" stroke={gem ?? colors.cardHighlight} strokeWidth="1.5" />
    </>
  );
}

export function HoodArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M16 38 Q32 8 48 38 L44 52 H20 Z" fill={fill} stroke={STROKE} strokeWidth="0.6" />
      <Ellipse cx="32" cy="42" rx="10" ry="6" fill={colors.mist} opacity={0.5} />
      {gem ? <Circle cx="32" cy="28" r="2.5" fill={gem} /> : null}
    </>
  );
}

export function HeadbandArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Ellipse cx="32" cy="30" rx="18" ry="14" fill={fill} stroke={STROKE} strokeWidth="0.6" />
      <Rect x="14" y="26" width="36" height="6" rx="2" fill={fill} stroke={colors.goldDim} strokeWidth="0.8" />
      {gem ? <Circle cx="32" cy="26" r="4" fill={gem} /> : null}
    </>
  );
}

export function HelmArt({ fill, gem, visor = false }: ArtProps & { visor?: boolean }) {
  return (
    <>
      <Path d="M18 36 Q32 10 46 36 Z" fill={fill} stroke={STROKE} strokeWidth="0.65" />
      <Rect x="22" y={visor ? 34 : 32} width="20" height={visor ? 6 : 8} rx="2" fill={colors.mist} opacity={0.7} />
      {gem ? <Circle cx="32" cy="22" r="3.5" fill={gem} /> : null}
    </>
  );
}

export function CrownArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M16 38 H48 L44 28 L38 34 L32 24 L26 34 L20 28 Z" fill={fill} stroke={colors.goldDim} strokeWidth="0.8" />
      <Rect x="16" y="38" width="32" height="8" rx="1" fill={fill} />
      {gem ? (
        <>
          <Circle cx="32" cy="30" r="3" fill={gem} />
          <Circle cx="22" cy="32" r="2" fill={gem} opacity={0.8} />
          <Circle cx="42" cy="32" r="2" fill={gem} opacity={0.8} />
        </>
      ) : null}
    </>
  );
}

export function BootArt({ fill, gem, variant = 0 }: ArtProps & { variant?: number }) {
  const tall = variant % 2 === 0;
  return (
    <>
      <Path
        d={
          tall
            ? 'M26 14 H38 L40 38 H28 Z M24 44 Q32 50 40 44 L38 38 H26 Z'
            : 'M28 18 H36 L38 36 H26 Z M26 40 Q32 46 38 40 L36 36 H28 Z'
        }
        fill={fill}
        stroke={STROKE}
        strokeWidth="0.6"
      />
      {variant > 3 ? <Path d="M28 28 H36" stroke={colors.cardHighlight} strokeWidth="1" /> : null}
      {gem ? <Rect x="30" y={tall ? 20 : 22} width="4" height="4" rx="1" fill={gem} /> : null}
    </>
  );
}

export function GreavesArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M24 12 H40 L42 44 H22 Z" fill={fill} stroke={STROKE} strokeWidth="0.65" />
      <Rect x="24" y="36" width="16" height="12" rx="2" fill={fill} opacity={0.9} stroke={STROKE} strokeWidth="0.5" />
      {gem ? <Circle cx="32" cy="24" r="3" fill={gem} /> : null}
    </>
  );
}

export function SandalArt({ fill, gem }: ArtProps) {
  return (
    <>
      <Path d="M22 38 Q32 28 42 38 L40 46 H24 Z" fill={fill} stroke={STROKE} strokeWidth="0.6" />
      <Path d="M28 32 V44 M36 32 V44" stroke={colors.goldDim} strokeWidth="1" />
      {gem ? <Circle cx="32" cy="34" r="2.5" fill={gem} /> : null}
    </>
  );
}

/** Rendu par libellé `family` du catalogue (equipmentCatalogArtMap). */
export function EquipmentFamilyArt({
  family,
  fill,
  gem,
  bootVariant = 0,
}: {
  family: string;
  fill: string;
  gem?: string;
  bootVariant?: number;
}) {
  switch (family) {
    case 'dague courte':
      return <DaggerArt fill={fill} gem={gem} />;
    case 'épée longue':
      return <SwordArt fill={fill} gem={gem} />;
    case 'arc courbé':
      return <BowArt fill={fill} gem={gem} />;
    case 'masse lourde':
      return <MaceArt fill={fill} gem={gem} />;
    case 'lance':
      return <LanceArt fill={fill} gem={gem} />;
    case 'tunique':
      return <TunicArt fill={fill} gem={gem} />;
    case 'cuirasse':
      return <CuirassArt fill={fill} gem={gem} />;
    case 'manteau':
      return <CloakArt fill={fill} gem={gem} />;
    case 'plastron':
      return <BreastplateArt fill={fill} gem={gem} />;
    case 'gantelet':
      return <GauntletArt fill={fill} gem={gem} />;
    case 'amulette':
      return <AmuletArt fill={fill} gem={gem} />;
    case 'talisman':
      return <TalismanDiscArt fill={fill} gem={gem} />;
    case 'breloque':
      return <TrinketArt fill={fill} gem={gem} />;
    case 'rune':
      return <RuneArt fill={fill} gem={gem} />;
    case 'sceau':
      return <SealArt fill={fill} gem={gem} />;
    case 'capuche':
      return <HoodArt fill={fill} gem={gem} />;
    case 'bandeau':
      return <HeadbandArt fill={fill} gem={gem} />;
    case 'chaperon':
      return <HoodArt fill={fill} gem={gem} />;
    case 'heaume':
      return <HelmArt fill={fill} gem={gem} />;
    case 'casque':
      return <HelmArt fill={fill} gem={gem} visor />;
    case 'couronne':
      return <CrownArt fill={fill} gem={gem} />;
    case 'visière':
      return <HelmArt fill={fill} gem={gem} visor />;
    case 'diadème':
      return <CrownArt fill={fill} gem={gem} />;
    case 'bottes':
    case 'bottes forge':
    case 'bottes écailles':
      return <BootArt fill={fill} gem={gem} variant={bootVariant} />;
    case 'souliers':
    case 'mocassins':
      return <BootArt fill={fill} gem={gem} variant={1} />;
    case 'grèves':
      return <GreavesArt fill={fill} gem={gem} />;
    case 'sandales':
      return <SandalArt fill={fill} gem={gem} />;
    case 'sabots':
      return <BootArt fill={fill} gem={gem} variant={3} />;
    default:
      return <SwordArt fill={fill} gem={gem} />;
  }
}