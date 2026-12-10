import { useEffect, useCallback } from 'react';
import { Switch, Text, View } from 'react-native';
import { getDb } from '../data/db/client';
import { playEloriaSfx } from '../domain/services/eloriaFeedback';
import { Body, SectionTitle } from './ui';
import { spacing, useThemedStyles } from './theme';
import { useFeedbackPrefsStore } from '../state/feedbackPrefsStore';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { useMasterpieceThemedStyles } from './masterpiece/semanticTokens';

type Props = { embedded?: boolean };

export function FeedbackPrefsSection({ embedded = false }: Props) {
  const sound = useFeedbackPrefsStore((s) => s.soundEnabled);
  const vib = useFeedbackPrefsStore((s) => s.vibrationEnabled);
  const fx = useFeedbackPrefsStore((s) => s.visualFxEnabled);
  const hydrate = useFeedbackPrefsStore((s) => s.hydrate);
  const setSound = useFeedbackPrefsStore((s) => s.setSound);
  const setVibration = useFeedbackPrefsStore((s) => s.setVibration);
  const setVisualFx = useFeedbackPrefsStore((s) => s.setVisualFx);

  useEffect(() => {
    void (async () => {
      const db = await getDb();
      await hydrate(db);
    })();
  }, [hydrate]);

  const styles = useThemedStyles((colors) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    label: { color: colors.ink, fontWeight: '600', flex: 1, paddingRight: spacing.sm },
    hint: { color: colors.muted, fontSize: 12, marginTop: 2 },
  }));

  const mpStyles = useMasterpieceThemedStyles((_colors, semantic) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: semantic.border.subtle,
    },
    label: { color: semantic.text.primary, fontWeight: '600', flex: 1, paddingRight: spacing.sm },
    hint: { color: semantic.text.secondary, fontSize: 12, marginTop: 2 },
  }));

  const rowStyles = LIFESTYLE_PRODUCT && embedded ? mpStyles : styles;

  const bind = useCallback(
    (apply: (db: Awaited<ReturnType<typeof getDb>>, v: boolean) => Promise<void>, afterOn?: () => void) =>
      (value: boolean) => {
        void (async () => {
          const db = await getDb();
          await apply(db, value);
          if (value) afterOn?.();
        })();
      },
    [],
  );

  const row = (label: string, hint: string, value: boolean, onValueChange: (v: boolean) => void) => (
    <View style={rowStyles.row}>
      <View style={{ flex: 1 }}>
        <Text style={rowStyles.label}>{label}</Text>
        <Text style={rowStyles.hint}>{hint}</Text>
      </View>
      <Switch value={value} onValueChange={onValueChange} accessibilityLabel={label} />
    </View>
  );

  return (
    <View>
      {!embedded ? <SectionTitle accent>Sons et retours</SectionTitle> : null}
      <Body muted>Sons courts Kenney CC0, vibrations légères et flashs combat — respecte « réduire les animations » du système.</Body>
      {row(
        'Sons',
        'Interface et impacts de combat.',
        sound,
        bind(setSound, () => {
          void playEloriaSfx('click');
        }),
      )}
      {row('Vibrations', 'Retour discret sur coups et défense.', vib, bind(setVibration))}
      {row('FX visuels combat', 'Flash d’écran et dégâts flottants.', fx, bind(setVisualFx))}
    </View>
  );
}