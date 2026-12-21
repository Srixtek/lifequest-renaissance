import { useMemo } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { getThemeColors, THEME_CATALOG, type ThemeColors, type ThemeId } from '../themePalettes';
import { useThemeStore } from '../../state/themeStore';
import { MASTERPIECE_THEME_IDS } from './tokens';
import { useMasterpieceDaVariant } from './da/MasterpieceDaContext';
import { applyHautesTerresNocturneSemantic } from './nocturne/hautesTerresSemantic';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** Rôles couleur MASTERPIECE — indépendants des noms fantasy (`ember`, `emerald`, …). */
export type MasterpieceSemanticTokens = {
  surface: {
    canvas: string;
    elevated: string;
    card: string;
    cardHighlight: string;
    inset: string;
  };
  text: {
    primary: string;
    secondary: string;
    onAccent: string;
  };
  accent: {
    brand: string;
    brandDim: string;
    interactive: string;
    interactiveDim: string;
    reward: string;
    rewardBright: string;
  };
  border: {
    subtle: string;
    strong: string;
    focus: string;
  };
  feedback: {
    success: string;
    warning: string;
    danger: string;
  };
  chart: {
    line: string;
    fillSoft: string;
    gradientStart: string;
    gradientEnd: string;
  };
};

export function buildMasterpieceSemanticTokens(themeId: ThemeId): MasterpieceSemanticTokens {
  const c: ThemeColors = getThemeColors(themeId);
  const shard = THEME_CATALOG[themeId].shards;
  return {
    surface: {
      canvas: c.bg,
      elevated: c.bgElevated,
      card: c.card,
      cardHighlight: c.cardHighlight,
      inset: c.mist,
    },
    text: {
      primary: c.ink,
      secondary: c.muted,
      onAccent: c.bg,
    },
    accent: {
      brand: shard,
      brandDim: c.emeraldDim,
      interactive: c.ember,
      interactiveDim: c.emberDim,
      reward: c.gold,
      rewardBright: c.goldBright,
    },
    border: {
      subtle: c.line,
      strong: c.lineBright,
      focus: shard,
    },
    feedback: {
      success: c.success,
      warning: c.warn,
      danger: c.danger,
    },
    chart: {
      line: c.glow,
      fillSoft: c.glowSoft,
      gradientStart: c.card,
      gradientEnd: c.mist,
    },
  };
}

export function useMasterpieceSemanticTokens(): MasterpieceSemanticTokens {
  const themeId = useThemeStore((s) => s.themeId);
  const daVariant = useMasterpieceDaVariant();
  return useMemo(() => {
    const base = buildMasterpieceSemanticTokens(themeId);
    return daVariant === 'nocturne' ? applyHautesTerresNocturneSemantic(base) : base;
  }, [themeId, daVariant]);
}

/** Styles camp / objectifs — palette + rôles sémantiques (M1). */
export function useMasterpieceThemedStyles<T extends NamedStyles<T>>(
  factory: (colors: ThemeColors, semantic: MasterpieceSemanticTokens) => T,
): T {
  const themeId = useThemeStore((s) => s.themeId);
  const semantic = useMemo(() => buildMasterpieceSemanticTokens(themeId), [themeId]);
  return useMemo(() => {
    const sem = buildMasterpieceSemanticTokens(themeId);
    return StyleSheet.create(factory(getThemeColors(themeId), sem));
    // factory stable par convention (styles statiques au module)
  }, [themeId]);
}

/** Vérifie que les 6 thèmes exposent tous les rôles (Jest / CI). */
export function assertAllMasterpieceSemanticThemes(): void {
  for (const id of MASTERPIECE_THEME_IDS) {
    const t = buildMasterpieceSemanticTokens(id);
    const flat = JSON.stringify(t);
    if (!flat.includes('#') && !flat.includes('rgba')) {
      throw new Error(`semantic tokens invalid for theme ${id}`);
    }
    if (!t.accent.brand || !t.surface.card || !t.text.primary) {
      throw new Error(`semantic tokens incomplete for theme ${id}`);
    }
  }
}