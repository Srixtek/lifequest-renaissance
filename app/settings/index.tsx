import { Text, View } from 'react-native';
import { Screen } from '@/src/design-system/ui';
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
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { LifestyleSettingsHub } from '@/src/design-system/LifestyleSettingsHub';
import { spacing, useColors } from '@/src/design-system/theme';
import SettingsLegacyRpgScreen from './legacy-rpg';

export default function SettingsScreen() {
  const colors = useColors();
  if (!LIFESTYLE_PRODUCT) {
    return <SettingsLegacyRpgScreen />;
  }

  return (
    <Screen style={{ padding: spacing.md, paddingBottom: spacing.xl * 2 }}>
      <View testID="lifestyle-settings-scroll">
      <Text
        accessibilityRole="header"
        testID="lifestyle-settings-hub-title"
        style={{ fontWeight: '800', fontSize: 20, marginBottom: spacing.sm, color: colors.ink }}
      >
        Paramètres
      </Text>
      <LifestyleSettingsHub
        rows={[
          {
            route: '/settings/profile',
            title: 'Profil',
            subtitle: 'Pseudo, icône, fuseau, début de journée',
            icon: UserRound,
            testID: 'lifestyle-settings-nav-profile',
          },
          {
            route: '/settings/appearance',
            title: 'Apparence',
            subtitle: '6 thèmes immersifs',
            icon: Palette,
            testID: 'lifestyle-settings-nav-appearance',
          },
          {
            route: '/settings/home',
            title: "Personnalisation de l'Accueil",
            subtitle: 'Sections, raccourcis, densité',
            icon: SlidersHorizontal,
            testID: 'lifestyle-settings-nav-home',
          },
          {
            route: '/settings/privacy',
            title: 'Confidentialité',
            subtitle: 'Local, mode discret',
            icon: Shield,
            testID: 'lifestyle-settings-nav-privacy',
          },
          {
            route: '/settings/feedback',
            title: 'Sons & vibrations',
            icon: Volume2,
            testID: 'lifestyle-settings-nav-feedback',
          },
          {
            route: '/settings/backup',
            title: 'Sauvegardes & intégrité',
            icon: Database,
            testID: 'lifestyle-settings-nav-backup',
          },
          {
            route: '/settings/data',
            title: 'Gestion des données',
            subtitle: 'Export & réinitialisation',
            icon: Shield,
            testID: 'lifestyle-settings-nav-data',
          },
          {
            route: '/settings/habit',
            title: 'Créer une habitude',
            icon: PlusCircle,
            testID: 'lifestyle-settings-nav-habit',
          },
          {
            route: '/settings/help',
            title: 'Aide & informations',
            icon: LifeBuoy,
            testID: 'lifestyle-settings-nav-help',
          },
        ]}
      />
      </View>
    </Screen>
  );
}