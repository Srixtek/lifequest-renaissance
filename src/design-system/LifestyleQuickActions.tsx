import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { spacing, useThemedStyles } from './theme';
import { habitsCategoryHref } from '../navigation/lifestyleTabPaths';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { MasterpieceFilterChip } from './masterpiece/MasterpieceFilterChip';
import { MasterpieceCard } from './masterpiece/MasterpieceCard';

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
  const styles = useThemedStyles(() => ({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  }));
  const router = useRouter();

  const chips = (
    <View style={styles.row} testID="lifestyle-quick-actions">
      {QUICK_ACTIONS.map((a) => (
        <MasterpieceFilterChip
          key={a.id}
          testID={`lifestyle-quick-action-${a.id}`}
          label={a.label}
          onPress={() => router.push(a.href as never)}
        />
      ))}
    </View>
  );

  if (LIFESTYLE_PRODUCT) {
    return <MasterpieceCard style={{ marginBottom: spacing.sm }}>{chips}</MasterpieceCard>;
  }

  return chips;
}