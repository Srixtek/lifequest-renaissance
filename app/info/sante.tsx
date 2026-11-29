import { Text, StyleSheet } from 'react-native';
import { Body, TabScrollView } from '@/src/design-system/ui';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { HEALTH_GUARDRAIL, HELP_LINES } from '@/src/data/content/helpLines';

export default function SanteInfoScreen() {
  const styles = useThemedStyles((colors) => ({
  title: { ...typography.title, color: colors.ink, marginBottom: spacing.sm },
  section: { ...typography.subtitle, color: colors.ember, marginTop: spacing.lg, marginBottom: spacing.xs },
}));

  return (
    <TabScrollView>
      <Text style={styles.title}>Infos santé</Text>
      <Body muted>
        LifeQuest t&apos;aide à suivre tes choix ; ce n&apos;est pas un avis médical. En cas de doute, parle à un
        professionnel de santé.
      </Body>
      <Text style={styles.section}>Garde-fous généraux</Text>
      <Body>{HEALTH_GUARDRAIL}</Body>
      <Text style={styles.section}>Nicotine (vape)</Text>
      <Body>
        Aides validées (ex. 39 89). Aucune abstinence automatique : tu déclares tes séances. Les paliers servent de
        repères motivationnels, pas de prescription.
      </Body>
      <Text style={styles.section}>Alcool</Text>
      <Body>
        Un arrêt brutal peut être dangereux — parles-en à un médecin ({HELP_LINES[1].phone}). Verre standard FR = 10 g
        d&apos;alcool pur.
      </Body>
    </TabScrollView>
  );
}
