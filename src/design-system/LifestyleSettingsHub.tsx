import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from 'lucide-react-native';
import { Body } from './ui';
import { spacing, typography, useColors, useThemedStyles } from './theme';
import { useAppStore } from '../state/appStore';
import { useMasterpieceThemedStyles } from './masterpiece/semanticTokens';

type Row = {
  route: string;
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  testID: string;
};

export function LifestyleSettingsHub({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const profile = useAppStore((s) => s.profile);
  const colors = useColors();
  const mp = useMasterpieceThemedStyles((_c, semantic) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: semantic.border.subtle,
      gap: spacing.sm,
      minHeight: 52,
    },
    textCol: {
      flex: 1,
      minWidth: 0,
      justifyContent: 'center',
    },
    title: {
      ...typography.body,
      color: colors.ink,
      fontWeight: '700',
      fontSize: 16,
      lineHeight: 22,
    },
    sub: { ...typography.caption, color: semantic.text.secondary, marginTop: 2, lineHeight: 18 },
    chev: { color: semantic.text.secondary, flexShrink: 0 },
    iconSlot: { width: 28, alignItems: 'center', flexShrink: 0 },
  }));

  return (
    <View testID="lifestyle-settings-screen">
      <Body muted>
        {profile?.pseudo} · fuseau {profile?.timezone} · jour à partir de {profile?.dayStartHour ?? 4}h
      </Body>
      {rows.map((r) => (
        <Pressable
          key={r.route}
          accessibilityRole="button"
          testID={r.testID}
          onPress={() => router.push(r.route as never)}
          style={mp.row}
        >
          {r.icon ? (
            <View style={mp.iconSlot}>
              <r.icon size={22} color={colors.ink} />
            </View>
          ) : (
            <View style={mp.iconSlot} />
          )}
          <View style={mp.textCol}>
            <Text style={mp.title} numberOfLines={2}>
              {r.title}
            </Text>
            {r.subtitle ? (
              <Text style={mp.sub} numberOfLines={2}>
                {r.subtitle}
              </Text>
            ) : null}
          </View>
          <ChevronRight size={20} color={mp.chev.color} />
        </Pressable>
      ))}
    </View>
  );
}

export function SettingsSubScreen({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
  const styles = useThemedStyles((colors) => ({
    wrap: { paddingBottom: spacing.xl },
  }));
  return (
    <View style={styles.wrap} testID={testID}>
      {children}
    </View>
  );
}