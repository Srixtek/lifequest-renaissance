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
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { DataManagementSettingsSection } from '@/src/design-system/DataManagementSettingsSection';
import { LifestyleHomeLayoutSettings } from '@/src/design-system/LifestyleHomeLayoutSettings';

export default function SettingsScreen() {
  const styles = useThemedStyles((colors) => ({
  section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
}));

  const profile = useAppStore((s) => s.profile);
  const refresh = useAppStore((s) => s.refresh);

  return (
    <TabScrollView safeTop scrollTestID="lifestyle-settings-scroll">
        <Body muted testID="lifestyle-settings-screen">
          {profile?.pseudo} · fuseau {profile?.timezone} · jour à partir de {profile?.dayStartHour}h
        </Body>

        <Text style={styles.section}>Profil</Text>
        <Body muted>
          Pseudo, fuseau et heure de début de journée : modifiables via les paramètres système de l&apos;app (à venir
          dans une future version dédiée) ou via restauration de sauvegarde. La progression n&apos;est pas effacée.
        </Body>

        <Text style={styles.section}>Apparence</Text>
        <ThemeAppearanceSection />

        {LIFESTYLE_PRODUCT ? (
          <>
            <Text style={styles.section}>Personnalisation de l&apos;Accueil</Text>
            <LifestyleHomeLayoutSettings />
          </>
        ) : null}

        <Text style={styles.section}>Feedback</Text>
        <FeedbackPrefsSection />

        <BackupSettingsSection />

        {LIFESTYLE_PRODUCT ? <DataManagementSettingsSection /> : null}

        <Text style={styles.section}>Créer une habitude</Text>
        <Body muted>
          Une habitude à toi, rangée dans la catégorie de ton choix. Les modèles guidés restent dans l&apos;onglet
          Habitudes.
        </Body>
        <CustomHabitForm onCreated={refresh} />

        {!LIFESTYLE_PRODUCT ? (
          <>
            <Text style={styles.section}>XP</Text>
            <Body>
              Budget quotidien {DAILY_XP_BUDGET} XP (règles {XP_RULE_VERSION}). Les jours non renseignés ne
              rapportent rien. Ledger immuable + clés d'idempotence.
            </Body>
          </>
        ) : null}

        <Text style={styles.section}>Aide</Text>
        {HELP_LINES.map((h) => (
          <Body key={h.id}>
            {h.name} — {h.phone} ({h.hours})
          </Body>
        ))}
        <Body muted>{HEALTH_GUARDRAIL}</Body>
    </TabScrollView>
  );
}