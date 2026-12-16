import { Text, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { MasterpieceCard } from './MasterpieceCard';

type Props = {
  dateLabel: string;
  pseudo: string;
  tagline?: string;
};

/** En-tête Accueil MASTERPIECE (M2) — date, pseudo, repère visuel DS. */
export function MasterpieceHomeHero({ dateLabel, pseudo, tagline }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: semantic.surface.inset,
      borderWidth: 1,
      borderColor: semantic.border.strong,
    },
    date: { ...typography.caption, color: semantic.text.secondary, textTransform: 'capitalize' },
    pseudo: { ...typography.hero, color: semantic.text.primary, marginTop: 4 },
    tag: { ...typography.caption, color: semantic.text.secondary, marginTop: 4 },
  }));

  return (
    <Animated.View entering={FadeInDown.duration(360)} testID="lifestyle-camp-hero">
      <MasterpieceCard>
        <View style={styles.row}>
          <View style={styles.iconWrap}>
            <CalendarDays size={22} color={semantic.accent.interactive} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.date}>{dateLabel}</Text>
            <Text style={styles.pseudo}>{pseudo}</Text>
            {tagline ? <Text style={styles.tag}>{tagline}</Text> : null}
          </View>
        </View>
      </MasterpieceCard>
    </Animated.View>
  );
}