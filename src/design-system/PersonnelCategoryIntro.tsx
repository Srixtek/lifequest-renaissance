import { StyleSheet, Text, View } from 'react-native';
import { Body } from './ui';
import { colors, spacing, typography } from './theme';
import { FantasyPanel } from './FantasyPanel';

/** Rappel neutre en tête de la catégorie Personnel (régulation / masturbation). */
export function PersonnelCategoryIntro() {
  return (
    <FantasyPanel>
      <Text style={styles.title}>Régulation personnelle</Text>
      <Body muted>
        Objectifs facultatifs : observer, réduire ou viser l'abstinence — à toi de choisir. Formulation neutre, hors
        jugement. Un jour non renseigné n'est ni réussite ni échec : déclare seulement quand tu le souhaites.
      </Body>
      <View style={styles.secondary}>
        <Body muted>
          Tu peux aussi utiliser les défis chronométrés (onglet Défis chrono) pour les habitudes compatibles.
        </Body>
      </View>
    </FantasyPanel>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
  secondary: { marginTop: spacing.sm },
});