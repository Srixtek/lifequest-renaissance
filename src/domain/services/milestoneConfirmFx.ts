import { useFeedbackPrefsStore } from '../../state/feedbackPrefsStore';
import { playEloriaSfx, vibrateCombatPulse } from './eloriaFeedback';

/** Micro-retour palier validé avec succès (indépendant de l’overlay récompense). */
export function playMilestoneConfirmFx(reduceMotion?: boolean): void {
  const { soundEnabled, vibrationEnabled, visualFxEnabled } = useFeedbackPrefsStore.getState();
  const motionOk = visualFxEnabled && !reduceMotion;
  if (soundEnabled && motionOk) void playEloriaSfx('click');
  if (vibrationEnabled) vibrateCombatPulse('reward');
}