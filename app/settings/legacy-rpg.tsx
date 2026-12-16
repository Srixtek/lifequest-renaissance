import { Text } from 'react-native';
import { Body, TabScrollView } from '@/src/design-system/ui';
import { CustomHabitForm } from '@/src/design-system/CustomHabitForm';
import { ThemeAppearanceSection } from '@/src/design-system/ThemeAppearanceSection';
import { FeedbackPrefsSection } from '@/src/design-system/FeedbackPrefsSection';
import { BackupSettingsSection } from '@/src/design-system/BackupSettingsSection';
import { spacing, useThemedStyles } from '@/src/design-system/theme';
import { HELP_LINES, HEALTH_GUARDRAIL } from '@/src/data/content/helpLines';
import { useAppStore } from '@/src/state/appStore';
import { DAILY_XP_BUDGET, XP_RULE_VERSION } from '@/src/domain/rules/xp';

export default function SettingsLegacyRpgScreen() {
  const profile = useAppStore((s) => s.profile);
  const refresh = useAppStore((s) => s.refresh);
  const styles = useThemedStyles((colors) => ({
    section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
  }));

  return (
    <TabScrollView safeTop scrollTestID="lifestyle-settings-scroll">
      <Body muted testID="lifestyle-settings-screen">
        {profile?.pseudo} · fuseau {profile?.timezone} · jour à partir de {profile?.dayStartHour}h
      </Body>
      <Text style={styles.section}>Profil</Text>
      <Body muted>Profil via onboarding ou restauration.</Body>
      <Text style={styles.section}>Apparence</Text>
      <ThemeAppearanceSection />
      <Text style={styles.section}>Feedback</Text>
      <FeedbackPrefsSection />
      <BackupSettingsSection />
      <Text style={styles.section}>Créer une habitude</Text>
      <CustomHabitForm onCreated={refresh} />
      <Text style={styles.section}>XP</Text>
      <Body>
        Budget quotidien {DAILY_XP_BUDGET} XP (règles {XP_RULE_VERSION}).
      </Body>
      <Text style={styles.section}>Aide</Text>
      {HELP_LINES.map((h) => (
        <Body key={h.id}>
          {h.name} — {h.phone}
        </Body>
      ))}
      <Body muted>{HEALTH_GUARDRAIL}</Body>
    </TabScrollView>
  );
}