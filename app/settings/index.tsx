import { Text } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import {
  Database,
  LifeBuoy,
  Palette,
  PlusCircle,
  Shield,
  SlidersHorizontal,
  UserRound,
  Volume2,
} from 'lucide-react-native';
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
import { MasterpieceSettingsBlock } from '@/src/design-system/masterpiece/MasterpieceSettingsBlock';

function LifestyleSection({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <MasterpieceSettingsBlock title={title} subtitle={subtitle} icon={icon}>
      {children}
    </MasterpieceSettingsBlock>
  );
}

export default function SettingsScreen() {
  const profile = useAppStore((s) => s.profile);
  const refresh = useAppStore((s) => s.refresh);

  const profileLine = (
    <Body muted testID="lifestyle-settings-screen">
      {profile?.pseudo} · fuseau {profile?.timezone} · jour à partir de {profile?.dayStartHour}h
    </Body>
  );

  const profilBody = (
    <Body muted>
      Pseudo, fuseau et heure de début de journée : modifiables via les paramètres système de l&apos;app (à venir dans
      une future version dédiée) ou via restauration de sauvegarde. La progression n&apos;est pas effacée.
    </Body>
  );

  const habitBlock = (
    <>
      <Body muted>
        Une habitude à toi, rangée dans la catégorie de ton choix. Les modèles guidés restent dans l&apos;onglet
        Habitudes.
      </Body>
      <CustomHabitForm onCreated={refresh} />
    </>
  );

  const aideBlock = (
    <>
      {HELP_LINES.map((h) => (
        <Body key={h.id}>
          {h.name} — {h.phone} ({h.hours})
        </Body>
      ))}
      <Body muted>{HEALTH_GUARDRAIL}</Body>
    </>
  );

  if (LIFESTYLE_PRODUCT) {
    return (
      <TabScrollView safeTop scrollTestID="lifestyle-settings-scroll">
        {profileLine}
        <LifestyleSection title="Profil" icon={UserRound}>
          {profilBody}
        </LifestyleSection>
        <LifestyleSection title="Apparence" subtitle="6 thèmes immersifs" icon={Palette}>
          <ThemeAppearanceSection embedded />
        </LifestyleSection>
        <LifestyleSection title={"Personnalisation de l'Accueil"} icon={SlidersHorizontal}>
          <LifestyleHomeLayoutSettings />
        </LifestyleSection>
        <LifestyleSection title="Feedback" icon={Volume2}>
          <FeedbackPrefsSection embedded />
        </LifestyleSection>
        <LifestyleSection title="Sauvegardes & intégrité" icon={Database}>
          <BackupSettingsSection embedded />
        </LifestyleSection>
        <LifestyleSection title="Gestion des données" subtitle="Export & réinitialisation" icon={Shield}>
          <DataManagementSettingsSection embedded />
        </LifestyleSection>
        <LifestyleSection title="Créer une habitude" icon={PlusCircle}>
          {habitBlock}
        </LifestyleSection>
        <LifestyleSection title="Aide" icon={LifeBuoy}>
          {aideBlock}
        </LifestyleSection>
      </TabScrollView>
    );
  }

  const styles = useThemedStyles((colors) => ({
    section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
  }));

  return (
    <TabScrollView safeTop scrollTestID="lifestyle-settings-scroll">
      {profileLine}
      <Text style={styles.section}>Profil</Text>
      {profilBody}
      <Text style={styles.section}>Apparence</Text>
      <ThemeAppearanceSection />
      <Text style={styles.section}>Feedback</Text>
      <FeedbackPrefsSection />
      <BackupSettingsSection />
      <Text style={styles.section}>Créer une habitude</Text>
      {habitBlock}
      <Text style={styles.section}>XP</Text>
      <Body>
        Budget quotidien {DAILY_XP_BUDGET} XP (règles {XP_RULE_VERSION}). Les jours non renseignés ne rapportent rien.
        Ledger immuable + clés d&apos;idempotence.
      </Body>
      <Text style={styles.section}>Aide</Text>
      {aideBlock}
    </TabScrollView>
  );
}