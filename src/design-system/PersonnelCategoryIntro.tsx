import { Text } from 'react-native';
import { spacing, typography, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';

/** En-tête court pour la catégorie Personnel (chrono pornographie). */
export function PersonnelCategoryIntro() {
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.ink },
  }));

  return (
    <FantasyPanel>
      <Text style={styles.title}>Sans pornographie</Text>
    </FantasyPanel>
  );
}