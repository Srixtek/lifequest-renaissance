import { Platform, Text, View } from 'react-native';
import { useMasterpieceSemanticTokens } from './semanticTokens';

/** Wordmark serif LIFEQUEST — pilotes DA Hautes Terres. */
export function LifeQuestWordmark({ testID = 'lifestyle-wordmark' }: { testID?: string }) {
  const semantic = useMasterpieceSemanticTokens();
  return (
    <View testID={testID} accessibilityRole="header">
      <Text
        style={{
          fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
          fontWeight: '700',
          fontSize: 17,
          letterSpacing: 2,
          color: semantic.accent.reward,
        }}
      >
        LIFEQUEST
      </Text>
    </View>
  );
}