import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { spacing, typography, useThemedStyles } from './theme';
import { habitsCategoryHref } from '../navigation/lifestyleTabPaths';

const QUICK_ACTIONS = [
  { id: 'proches_call', label: 'Appel proche', href: habitsCategoryHref('proches') + '&action=quick_call' },
  { id: 'alcohol_zero', label: 'Jour sans alcool', href: habitsCategoryHref('alcool') + '&action=zero_day' },
  { id: 'walk', label: 'Marche', href: '/tools/challenges?type=walk' },
  { id: 'screen', label: 'Sans écran', href: '/tools/challenges?type=no_screen' },
  { id: 'divers', label: 'Divers', href: habitsCategoryHref('divers') },
  { id: 'vape', label: 'Vape', href: habitsCategoryHref('vape') },
  { id: 'sport', label: 'Sport', href: habitsCategoryHref('sport') },
] as const;

export function LifestyleQuickActions() {
  const styles = useThemedStyles((colors) => ({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.card,
      minHeight: 40,
      justifyContent: 'center',
    },
    label: { ...typography.caption, color: colors.ink, fontWeight: '600' },
  }));
  const router = useRouter();

  return (
    <View style={styles.row}>
      {QUICK_ACTIONS.map((a) => (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          style={({ pressed }) => [styles.chip, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(a.href as never)}
        >
          <Text style={styles.label}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}