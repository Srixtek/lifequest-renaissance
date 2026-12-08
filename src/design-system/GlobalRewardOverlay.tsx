import { useEffect, useRef } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, typography, useThemedStyles } from './theme';
import { useRewardNotificationStore } from '../state/rewardNotificationStore';
import { useFeedbackPrefsStore } from '../state/feedbackPrefsStore';
import { playEloriaSfx, vibrateCombatPulse } from '../domain/services/eloriaFeedback';
import { useReduceMotion } from './useReduceMotion';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';

export function GlobalRewardOverlay() {
  const insets = useSafeAreaInsets();
  const visible = useRewardNotificationStore((s) => s.visible);
  const current = useRewardNotificationStore((s) => s.current);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const soundEnabled = useFeedbackPrefsStore((s) => s.soundEnabled);
  const vibrationEnabled = useFeedbackPrefsStore((s) => s.vibrationEnabled);
  const visualFxEnabled = useFeedbackPrefsStore((s) => s.visualFxEnabled);
  const reduceMotion = useReduceMotion();
  const motionReduced = reduceMotion || !visualFxEnabled;

  const lastSoundId = useRef<string | null>(null);

  useEffect(() => {
    if (visible && current?.id && lastSoundId.current !== current.id) {
      lastSoundId.current = current.id;
      if (soundEnabled) void playEloriaSfx('reward');
      if (vibrationEnabled) vibrateCombatPulse('reward');
    }
    if (!visible) lastSoundId.current = null;
  }, [visible, current?.id, soundEnabled, vibrationEnabled]);

  useEffect(() => {
    if (visible) {
      opacity.setValue(0);
      translateY.setValue(motionReduced ? 0 : -12);
      scale.setValue(motionReduced ? 1 : 0.9);
      const motion = [
        Animated.timing(opacity, { toValue: 1, duration: motionReduced ? 120 : 220, useNativeDriver: true }),
      ];
      if (!motionReduced) {
        motion.push(
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 6 }),
          Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 7 }),
        );
      }
      Animated.parallel(motion).start();
    } else {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    }
  }, [visible, current?.id, opacity, translateY, scale, motionReduced]);

  const styles = useThemedStyles((c) => ({
    host: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 9999,
      paddingTop: insets.top + (Platform.OS === 'android' ? spacing.xs : 4),
      paddingHorizontal: spacing.md,
      pointerEvents: 'box-none' as const,
      maxWidth: 360,
      alignSelf: 'center',
      width: '100%',
    },
    card: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.goldDim,
      backgroundColor: c.bgElevated,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      shadowColor: '#000',
      shadowOpacity: motionReduced ? 0.2 : 0.35,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 8,
    },
    row: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: spacing.sm },
    icon: { fontSize: 22, lineHeight: 26 },
    title: { ...typography.subtitle, color: c.ink, flex: 1 },
    gold: { ...typography.body, color: c.goldBright, marginTop: 2, fontWeight: '700' as const },
    bonus: { ...typography.caption, color: c.success, marginTop: 2 },
    meta: { ...typography.caption, color: c.muted, marginTop: 2 },
    warn: { ...typography.caption, color: c.warn, marginTop: 2 },
  }));

  if (!current) return null;

  const base = current.realAction?.baseGold ?? 0;
  const bonus = current.questBonusGold ?? current.realAction?.questBonusGold ?? 0;
  const netGold = current.netGoldTotal ?? base + bonus;
  const lifestylePts = current.lifestylePoints ?? 0;
  const debtAbsorbed = current.debtAbsorbedTotal ?? 0;
  const grossGold = current.grossGoldTotal ?? netGold + debtAbsorbed;
  const cap = current.realAction?.capReached;
  const showZero =
    current.zeroGain ||
    (base <= 0 && bonus <= 0 && !current.shards && !current.xp && !cap && !current.debtGold);

  return (
    <View style={styles.host} pointerEvents="none" accessibilityLiveRegion="polite">
      <Animated.View style={[styles.card, { opacity, transform: [{ translateY }, { scale }] }]}>
        <View style={styles.row}>
          {current.icon ? <Text style={styles.icon}>{current.icon}</Text> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>
              {current.actionLabel}
            </Text>
            {LIFESTYLE_PRODUCT && lifestylePts > 0 ? (
              <Text style={styles.gold}>+{lifestylePts} points motivation</Text>
            ) : null}
            {!LIFESTYLE_PRODUCT && netGold > 0 ? <Text style={styles.gold}>Gain net · +{netGold} or</Text> : null}
            {current.nominalGold != null && current.nominalGold > grossGold ? (
              <Text style={styles.meta}>Nominal · {current.nominalGold} or (brut payé {grossGold})</Text>
            ) : grossGold > netGold && netGold > 0 ? (
              <Text style={styles.meta}>Brut · {grossGold} or</Text>
            ) : null}
            {debtAbsorbed > 0 ? (
              <Text style={styles.warn}>
                Dette · {debtAbsorbed} or absorbé (brut {grossGold})
              </Text>
            ) : null}
            {base > 0 && bonus > 0 ? (
              <Text style={styles.meta}>
                Détail · {base} base + {bonus} bonus
              </Text>
            ) : null}
            {current.shards && current.shards > 0 ? (
              <Text style={styles.bonus}>+{current.shards} éclats</Text>
            ) : null}
            {current.xp && current.xp > 0 ? <Text style={styles.bonus}>+{current.xp} XP</Text> : null}
            {current.debtGold && current.debtGold > 0 ? (
              <Text style={styles.warn}>Dette or · {current.debtGold}</Text>
            ) : null}
            {cap && base <= 0 ? <Text style={styles.warn}>Plafond d'or atteint — action enregistrée</Text> : null}
            {showZero ? (
              <Text style={styles.meta}>{LIFESTYLE_PRODUCT ? 'Action enregistrée' : "Aucun gain d'or"}</Text>
            ) : null}
            {current.nonPaymentReason && showZero ? (
              <Text style={styles.warn}>
                {current.nonPaymentReason === 'cap_reached'
                  ? 'Plafond journalier — pas de versement'
                  : current.nonPaymentReason === 'debt_absorbed_only'
                    ? 'Or absorbé par la dette de compensation'
                    : current.nonPaymentReason === 'policy_inactive'
                      ? 'Politique économique inactive sur cette date'
                      : current.nonPaymentReason === 'duplicate_proof'
                        ? 'Preuve déjà récompensée'
                        : current.nonPaymentReason === 'group_already_paid'
                          ? 'Récompense déjà versée pour ce groupe'
                          : 'Action enregistrée sans récompense'}
              </Text>
            ) : null}
            {current.detail ? (
              <Text style={styles.meta} numberOfLines={2}>
                {current.detail}
              </Text>
            ) : null}
          </View>
        </View>
      </Animated.View>
    </View>
  );
}