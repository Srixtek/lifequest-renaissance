import type { ReactNode } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, typography, useThemedStyles } from '../theme';
import { useAppStore } from '@/src/state/appStore';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { isAndroidInternalQaBuild } from '@/src/data/db/dbIdentity';
import { useThemeStore } from '@/src/state/themeStore';
import { LifeQuestWordmark } from '@/src/design-system/masterpiece/LifeQuestWordmark';

type Props = {
  title: ReactNode;
  /** Zone à gauche (ex. bouton retour déjà rendu par le parent). */
  leading?: React.ReactNode;
  /** Wordmark LIFEQUEST (pilotes Hautes Terres). */
  showBrandWordmark?: boolean;
};

/** En-tête compact — étoile points motivation (5 onglets Lifestyle). */
export function TabLifestyleTitleBar({ title, leading, showBrandWordmark }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const points = useAppStore((s) => s.lifestylePointsTotal);
  const themeId = useThemeStore((s) => s.themeId);
  const styles = useThemedStyles((colors) => ({
    wrap: {
      paddingTop: Math.max(insets.top, spacing.xs),
      paddingHorizontal: spacing.lg,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
      flexWrap: 'nowrap',
      minHeight: 48,
    },
    title: { ...typography.subtitle, color: colors.ink, flexGrow: 1, flexShrink: 1, minWidth: 80 },
    chip: {
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      paddingVertical: 4,
      paddingHorizontal: 8,
      minHeight: 44,
      justifyContent: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    points: { ...typography.caption, color: colors.goldBright, fontWeight: '800' },
    trophy: { ...typography.caption, color: colors.ink, fontWeight: '700' },
  }));

  const inCategory = leading != null;

  return (
    <View style={styles.wrap} testID="tab-lifestyle-title-bar">
      {showBrandWordmark ? (
        <View style={{ marginBottom: 4 }}>
          <LifeQuestWordmark />
        </View>
      ) : null}
      <View style={[styles.row, inCategory && { flexWrap: 'wrap' }]}>
        {leading}
        {typeof title === 'string' ? (
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        ) : (
          <View style={[styles.title, { flexDirection: 'row', alignItems: 'center', minWidth: 0, flex: 1 }]} accessibilityRole="header">
            {title}
          </View>
        )}
        {inCategory ? null : (
          <>
            <Pressable
              style={styles.chip}
              accessibilityRole="button"
              accessibilityLabel="Succès"
              onPress={() => router.push('/achievements/lifestyle')}
            >
              <Text style={styles.trophy}>🏆</Text>
            </Pressable>
            <Pressable
              style={styles.chip}
              accessibilityRole="button"
              accessibilityLabel={`Points motivation ${points}`}
              testID="lifestyle-points-total"
              onPress={() => router.push('/points/history')}
            >
              <Text style={styles.points} testID="lifestyle-points-total-text">
                ★ {points}
              </Text>
            </Pressable>
            <Pressable
              style={styles.chip}
              accessibilityRole="button"
              accessibilityLabel="Paramètres"
              testID="lifestyle-settings-gear"
              onPress={() => router.push('/settings')}
            >
              <Text style={styles.trophy}>⚙</Text>
            </Pressable>
            {isAndroidInternalQaBuild() ? (
              <Text
                testID="lifestyle-active-theme-id"
                accessible
                accessibilityLabel={`theme-${themeId}`}
                importantForAccessibility="yes"
                style={{
                  position: 'absolute',
                  width: 1,
                  height: 1,
                  opacity: 0.01,
                  fontSize: 1,
                  color: 'transparent',
                }}
              >
                {themeId}
              </Text>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

export function TabWalletTitleBar({
  title,
  leading,
  showBrandWordmark,
}: Props) {
  if (LIFESTYLE_PRODUCT) {
    return <TabLifestyleTitleBar title={title} leading={leading} showBrandWordmark={showBrandWordmark} />;
  }
  const insets = useSafeAreaInsets();
  const gold = useAppStore((s) => s.goldBalance);
  const shards = useAppStore((s) => s.shardBalance);
  const styles = useThemedStyles((colors) => ({
    wrap: { paddingTop: Math.max(insets.top, spacing.xs) },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginBottom: spacing.sm,
      flexWrap: 'nowrap',
      minHeight: 48,
    },
    title: { ...typography.subtitle, color: colors.ink, flexGrow: 1, flexShrink: 1, minWidth: 80 },
    wallet: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    chip: {
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      paddingVertical: 4,
      paddingHorizontal: 8,
      minHeight: 48,
      justifyContent: 'center',
    },
    gold: { ...typography.caption, color: colors.goldBright, fontWeight: '800' },
    shard: { ...typography.caption, color: colors.success, fontWeight: '800' },
  }));

  const explain = () => {
    Alert.alert(
      'Or et éclats',
      `Or : ${gold} — actions réelles et quêtes.\nÉclats : ${shards} — forge (équipement et potions).\nLes compétences se débloquent avec les points de niveau.\nLes gains nets tiennent compte des plafonds journaliers.`,
    );
  };

  return (
    <View style={styles.wrap} testID="tab-wallet-title-bar">
      <View style={styles.row}>
      {leading}
      {typeof title === 'string' ? (
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      ) : (
        <View style={[styles.title, { flexDirection: 'row', alignItems: 'center', minWidth: 80 }]} accessibilityRole="header">
          {title}
        </View>
      )}
      <View style={styles.wallet} accessibilityRole="summary">
        <Pressable style={styles.chip} onPress={explain} accessibilityLabel={`Or ${gold}`}>
          <Text style={styles.gold}>{gold} or</Text>
        </Pressable>
        <Pressable style={styles.chip} onPress={explain} accessibilityLabel={`Éclats ${shards}`}>
          <Text style={styles.shard}>{shards} éclats</Text>
        </Pressable>
      </View>
    </View>
    </View>
  );
}