import { Vibration, Platform } from 'react-native';
import { useFeedbackPrefsStore } from '../../state/feedbackPrefsStore';

export type EloriaSfxId = 'hit' | 'click' | 'reward';

const SFX_MODULES = {
  hit: require('../../../assets/sfx/combat_hit.ogg'),
  click: require('../../../assets/sfx/ui_click.ogg'),
  reward: require('../../../assets/sfx/reward_pop.ogg'),
} as const;

let audioReady = false;
/** QA : l’audio ne force pas la lecture en mode silencieux système. */
export const ELORIA_PLAYS_IN_SILENT_MODE = false;

export function eloriaFeedbackSilentRespected(): boolean {
  return ELORIA_PLAYS_IN_SILENT_MODE === false;
}

async function getAudioModule() {
  if (Platform.OS === 'web' || process.env.JEST_WORKER_ID) return null;
  try {
    return await import('expo-audio');
  } catch {
    return null;
  }
}

async function ensureAudio(): Promise<boolean> {
  if (audioReady) return true;
  const mod = await getAudioModule();
  if (!mod) return false;
  try {
    await mod.setAudioModeAsync({ playsInSilentMode: ELORIA_PLAYS_IN_SILENT_MODE, interruptionMode: 'duckOthers' });
    audioReady = true;
    return true;
  } catch {
    return false;
  }
}

export async function playEloriaSfx(id: EloriaSfxId): Promise<void> {
  const { soundEnabled } = useFeedbackPrefsStore.getState();
  if (!soundEnabled || process.env.JEST_WORKER_ID) return;
  const mod = await getAudioModule();
  if (!mod) return;
  if (!(await ensureAudio())) return;
  try {
    const player = mod.createAudioPlayer(SFX_MODULES[id], { keepAudioSessionActive: false });
    player.play();
    setTimeout(() => {
      try {
        player.release();
      } catch {
        /* noop */
      }
    }, 1200);
  } catch {
    /* audio indisponible */
  }
}

export function vibrateCombatPulse(kind: 'hit' | 'defend' | 'reward'): void {
  const { vibrationEnabled } = useFeedbackPrefsStore.getState();
  if (!vibrationEnabled || Platform.OS === 'web' || process.env.JEST_WORKER_ID) return;
  const pattern =
    kind === 'hit' ? [0, 18, 40, 12] : kind === 'defend' ? [0, 8] : [0, 6, 30, 6];
  Vibration.vibrate(pattern);
}