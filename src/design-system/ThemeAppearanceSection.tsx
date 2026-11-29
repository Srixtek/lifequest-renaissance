import { Pressable, Text, View } from 'react-native';
import { THEME_CATALOG, type ThemeId, radius, spacing, useColors, useThemedStyles } from './theme';
import { Body, Button, SectionTitle } from './ui';
import { useThemeStore } from '../state/themeStore';

const THEME_ORDER: ThemeId[] = ['emeraude', 'saphir', 'rubis', 'obsidienne', 'amethyste', 'ambre'];

export function ThemeAppearanceSection() {
  const themeId = useThemeStore((s) => s.themeId);
  const setTheme = useThemeStore((s) => s.setTheme);
  const resetTheme = useThemeStore((s) => s.resetTheme);
  const current = useColors();
  const styles = useThemedStyles((colors) => ({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    card: {
      width: '47%',
      minWidth: 150,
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

  return (
    <View>
      <SectionTitle accent>Apparence</SectionTitle>
      <Body muted>Palette immersive — appliquée tout de suite dans l&apos;app. Sauvegardée avec tes paramètres.</Body>
      <View style={styles.grid}>
        {THEME_ORDER.map((id) => {
          const meta = THEME_CATALOG[id];
          const selected = id === themeId;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => void setTheme(id)}
              style={[styles.card, selected ? styles.cardSelected : styles.cardIdle]}
            >
              <Text style={styles.label}>{meta.label}</Text>
              <Text style={styles.tag}>{meta.tagline}</Text>
              <View style={styles.swatchRow}>
                {meta.preview.map((hex, i) => (
                  <View key={i} style={[styles.swatch, { backgroundColor: hex }]} />
                ))}
              </View>
              {selected ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Actif</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Body muted>Aperçu rapide : texte {current.ink}, accent {current.emeraldBright}.</Body>
      <View style={styles.actions}>
        <Button label="Réinitialiser (Émeraude)" variant="secondary" onPress={() => void resetTheme()} />
      </View>
    </View>
  );
}