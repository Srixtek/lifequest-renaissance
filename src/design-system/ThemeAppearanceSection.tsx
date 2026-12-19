import { Pressable, Text, View } from 'react-native';
import { THEME_CATALOG, type ThemeId, radius, spacing, useColors, useThemedStyles } from './theme';
import { Body, Button, SectionTitle } from './ui';
import { useThemeStore } from '../state/themeStore';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { useMasterpieceThemedStyles } from './masterpiece/semanticTokens';
import { useNarrowGridCellWidth } from './masterpiece/useNarrowGridCellWidth';

const THEME_ORDER: ThemeId[] = ['emeraude', 'saphir', 'rubis', 'obsidienne', 'amethyste', 'ambre'];

type Props = { embedded?: boolean };

export function ThemeAppearanceSection({ embedded = false }: Props) {
  const themeCardWidth = useNarrowGridCellWidth('47%');
  const themeId = useThemeStore((s) => s.themeId);
  const setTheme = useThemeStore((s) => s.setTheme);
  const resetTheme = useThemeStore((s) => s.resetTheme);
  const current = useColors();
  const styles = useThemedStyles((colors) => ({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    card: {
      width: themeCardWidth,
      borderRadius: radius.lg,
      borderWidth: 2,
      padding: spacing.md,
      backgroundColor: colors.card,
    },
    cardSelected: { borderColor: colors.gold },
    cardIdle: { borderColor: colors.line },
    label: { color: colors.ink, fontWeight: '700', fontSize: 16 },
    tag: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 16 },
    swatchRow: { flexDirection: 'row', gap: 6, marginTop: spacing.sm },
    swatch: { flex: 1, height: 10, borderRadius: 4 },
    badge: {
      marginTop: spacing.sm,
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.sm,
      backgroundColor: colors.mist,
    },
    badgeText: { color: colors.gold, fontSize: 11, fontWeight: '700' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  }));

  const mpStyles = useMasterpieceThemedStyles((colors, semantic) => ({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    card: {
      width: themeCardWidth,
      borderRadius: radius.lg,
      borderWidth: 2,
      padding: spacing.md,
      backgroundColor: semantic.surface.card,
    },
    cardSelected: { borderColor: semantic.accent.reward },
    cardIdle: { borderColor: semantic.border.subtle },
    label: { color: semantic.text.primary, fontWeight: '700', fontSize: 16 },
    tag: { color: semantic.text.secondary, fontSize: 12, marginTop: 4, lineHeight: 16 },
    swatchRow: { flexDirection: 'row', gap: 6, marginTop: spacing.sm },
    swatch: { flex: 1, height: 10, borderRadius: 4 },
    badge: {
      marginTop: spacing.sm,
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.sm,
      backgroundColor: semantic.surface.inset,
    },
    badgeText: { color: semantic.accent.rewardBright, fontSize: 11, fontWeight: '700' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  }));

  const useMp = LIFESTYLE_PRODUCT && embedded;
  const s = useMp ? mpStyles : styles;

  return (
    <View>
      {!embedded ? <SectionTitle accent>Apparence</SectionTitle> : null}
      <Body muted>Palette immersive — appliquée tout de suite dans l&apos;app. Sauvegardée avec tes paramètres.</Body>
      <View style={s.grid}>
        {THEME_ORDER.map((id) => {
          const meta = THEME_CATALOG[id];
          const selected = id === themeId;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={meta.label}
              testID={`theme-pick-${id}`}
              onPress={() => void setTheme(id)}
              style={[s.card, selected ? s.cardSelected : s.cardIdle]}
            >
              <Text style={s.label}>{meta.label}</Text>
              <Text style={s.tag}>{meta.tagline}</Text>
              <View style={s.swatchRow}>
                {meta.preview.map((hex, i) => (
                  <View key={i} style={[s.swatch, { backgroundColor: hex }]} />
                ))}
              </View>
              {selected ? (
                <View style={s.badge} testID={`theme-active-${id}`}>
                  <Text style={s.badgeText}>Actif</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Body muted>
        Aperçu rapide : texte {useMp ? 'principal' : current.ink}, accent{' '}
        {useMp ? 'récompense' : current.emeraldBright}.
      </Body>
      <View style={s.actions}>
        <Button label="Réinitialiser (Émeraude)" variant="secondary" onPress={() => void resetTheme()} />
      </View>
    </View>
  );
}