import { Platform, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { HautesTerresHeroArt } from '../art/HautesTerresHeroArt';
import { hautesTerresRhythm } from './tokens';

export type HautesTerresRoutineSummary = {
  done: number;
  total: number;
  label?: string;
};

type Props = {
  dateLabel: string;
  pseudo: string;
  routineSummary?: HautesTerresRoutineSummary | null;
};

function greetingForHour(hour: number): string {
  return hour >= 5 && hour < 18 ? 'Bonjour' : 'Bonsoir';
}

/** En-tête Accueil DA Les Hautes Terres — paysage + salutation (données réelles uniquement). */
export function HautesTerresHomeHero({ dateLabel, pseudo, routineSummary }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const { width } = useWindowDimensions();
  const compact = width <= 365;
  const heroHeight = compact ? 168 : 172;
  const hour = new Date().getHours();
  const greeting = greetingForHour(hour);
  const routinePct =
    routineSummary && routineSummary.total > 0
      ? Math.min(100, Math.round((routineSummary.done / routineSummary.total) * 100))
      : 0;

  const styles = useThemedStyles(() => ({
    shell: {
      marginHorizontal: -hautesTerresRhythm.screenPaddingH,
      marginBottom: hautesTerresRhythm.sectionGap - 10,
      minHeight: heroHeight,
      paddingHorizontal: compact ? 16 : 18,
      paddingTop: 20,
      paddingBottom: 12,
      justifyContent: 'flex-end',
    },
    content: {
      zIndex: 1,
    },
    tiny: {
      fontSize: 10,
      fontWeight: '600',
      letterSpacing: 1.55,
      textTransform: 'uppercase',
      color: semantic.accent.reward,
    },
    h1: {
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
      fontSize: compact ? 27 : 32,
      letterSpacing: -0.7,
      color: semantic.text.primary,
      marginTop: 7,
      marginBottom: routineSummary ? 14 : 4,
    },
    routineBlock: {
      maxWidth: '52%',
    },
    routineTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: semantic.text.primary,
      marginBottom: 4,
    },
    track: {
      height: 6,
      borderRadius: 8,
      backgroundColor: '#ffffff13',
      overflow: 'hidden',
      marginTop: 2,
    },
    trackFill: {
      height: '100%',
      borderRadius: 8,
      backgroundColor: semantic.accent.reward,
    },
  }));

  return (
    <Animated.View entering={FadeInDown.duration(360)} testID="lifestyle-camp-hero" style={styles.shell}>
      <HautesTerresHeroArt height={heroHeight} />
      <View style={styles.content}>
        <Text style={styles.tiny}>{dateLabel}</Text>
        <Text style={styles.h1}>
          {greeting}, {pseudo}
        </Text>
        {routineSummary && routineSummary.total > 0 ? (
          <View style={styles.routineBlock} testID="lifestyle-camp-hero-routine">
            <Text style={styles.routineTitle}>
              {routineSummary.done} / {routineSummary.total}{' '}
              {routineSummary.label ?? 'étapes du soir'}
            </Text>
            <View style={styles.track}>
              <View style={[styles.trackFill, { width: `${routinePct}%` }]} />
            </View>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}