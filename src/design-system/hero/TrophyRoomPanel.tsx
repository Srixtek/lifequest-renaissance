import { Text, View } from 'react-native';
import { Body } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { spacing, typography, useThemedStyles } from '../theme';
import { ITEMS } from '../../data/content/items';
import type { InventoryItem } from '../../domain/models/types';
import { TROPHY_ITEM_IDS } from './heroScreenModel';
import { useReduceMotion } from '../useReduceMotion';
import Animated, { FadeIn } from 'react-native-reanimated';

type Props = { inv: InventoryItem[] };

export function TrophyRoomPanel({ inv }: Props) {
  const reduceMotion = useReduceMotion();
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.label, color: colors.gold, marginTop: spacing.md, marginBottom: spacing.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    trophy: {
      flex: 1,
      minWidth: 140,
      borderWidth: 1,
      borderColor: colors.emerald,
      borderRadius: 8,
      padding: spacing.sm,
      backgroundColor: colors.card,
    },
    trophyName: { ...typography.subtitle, color: colors.emeraldBright, fontSize: 14 },
    trophyDesc: { ...typography.caption, color: colors.muted, marginTop: 4 },
  }));

  const trophies = inv.filter((i) => (TROPHY_ITEM_IDS as readonly string[]).includes(i.itemId));

  return (
    <View>
      <Text style={styles.title}>Salle des trophées</Text>
      {trophies.length === 0 ? (
        <FantasyPanel>
          <Body muted>Repousse les boss d&apos;Eloria pour remplir cette salle.</Body>
        </FantasyPanel>
      ) : (
        <View style={styles.row}>
          {trophies.map((t) => {
            const def = ITEMS[t.itemId];
            const card = (
              <View style={styles.trophy}>
                <Text style={styles.trophyName}>{def?.name ?? t.itemId}</Text>
                <Text style={styles.trophyDesc} numberOfLines={3}>
                  {def?.description ?? 'Souvenir de campagne.'}
                </Text>
              </View>
            );
            if (reduceMotion) return <View key={t.id}>{card}</View>;
            return (
              <Animated.View key={t.id} entering={FadeIn.duration(400)} style={{ flex: 1, minWidth: 140 }}>
                {card}
              </Animated.View>
            );
          })}
        </View>
      )}
    </View>
  );
}