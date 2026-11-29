import { Text, View } from 'react-native';
import type { RealActionFeedback } from '../domain/services/realActionRewardPolicy';
import { spacing, typography, useThemedStyles } from './theme';

export type RewardFeedbackProps = {
  /** Titre court de l'action (ex. « Marche enregistrée »). */
  actionLabel: string;
  realAction?: RealActionFeedback | null;
  /** Complément hors or (ex. paliers à confirmer). */
  detail?: string | null;
  /** Message informatif sans or (ex. annulation). */
  info?: string | null;
};

/**
 * Bandeau bref après une action réelle : montant crédité, bonus quête séparé, plafond — non bloquant.
 */
export function RewardFeedback({ actionLabel, realAction, detail, info }: RewardFeedbackProps) {
  const styles = useThemedStyles((c) => ({
    wrap: {
      marginTop: spacing.sm,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.goldDim,
      backgroundColor: c.cardHighlight,
    },
    title: { ...typography.subtitle, color: c.gold },
    gold: { ...typography.body, color: c.goldBright, marginTop: 4 },
    bonus: { ...typography.caption, color: c.success, marginTop: 2 },
    cap: { ...typography.caption, color: c.warn, marginTop: 4 },
    detail: { ...typography.caption, color: c.muted, marginTop: 4 },
    info: { ...typography.body, color: c.ink, marginTop: 4 },
  }));

  if (info && !realAction && !detail) {
    return (
      <View style={styles.wrap} accessibilityRole="text">
        <Text style={styles.info}>{info}</Text>
      </View>
    );
  }

  const base = realAction?.baseGold ?? 0;
  const bonus = realAction?.questBonusGold ?? 0;
  const cap = realAction?.capReached;

  return (
    <View style={styles.wrap} accessibilityRole="text">
      <Text style={styles.title}>{actionLabel}</Text>
      {base > 0 ? <Text style={styles.gold}>+{base} or</Text> : null}
      {bonus > 0 ? <Text style={styles.bonus}>Quête · +{bonus} or bonus</Text> : null}
      {cap && base <= 0 ? <Text style={styles.cap}>Plafond d'or du jour atteint — action enregistrée</Text> : null}
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      {info ? <Text style={styles.info}>{info}</Text> : null}
    </View>
  );
}