import { StyleSheet, Text, View } from 'react-native';
import { Body } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';

/** Rappel neutre en tête de la catégorie Personnel (chrono pornographie / régulation masturbation). */
export function PersonnelCategoryIntro() {
  const styles = useThemedStyles((colors) => ({
  title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
  secondary: { marginTop: spacing.sm },
}));

  return (
    <FantasyPanel>
      <Text style={styles.title}>Régulation personnelle</Text>
      <Body muted>
        Chrono pornographie et objectifs masturbation sont distincts et facultatifs. Formulation neutre, hors jugement.
        Un jour non renseigné n'est ni réussite ni échec : déclare seulement quand tu le souhaites.
      </Body>
      <View style={styles.secondary}>
        <Body muted>
          Tu peux aussi utiliser les défis chronométrés (onglet Défis chrono) pour les habitudes compatibles.
        </Body>
      </View>
    </FantasyPanel>
  );
}
