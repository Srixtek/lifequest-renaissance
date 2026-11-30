import React from 'react';
import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  kicker?: string;
  trailing?: React.ReactNode;
};

export function CompactScreenHeader({ title, subtitle, kicker, trailing }: Props) {
  const styles = useThemedStyles((colors) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    kicker: { ...typography.caption, color: colors.gold, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
    title: { ...typography.title, color: colors.ink, fontSize: 22, marginTop: kicker ? 2 : 0 },
    subtitle: { ...typography.caption, color: colors.muted, marginTop: 4 },
  }));

  return (
    <View style={styles.row}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={3}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}