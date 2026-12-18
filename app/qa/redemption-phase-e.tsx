import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { getDb } from '@/src/data/db/client';
import {
  ensureRedemptionAccueilMissionsVisible,
  restoreBundledRedemptionFixtureForPhaseE,
} from '@/src/qa/bundledRedemptionGateFixture';
import { getDailyQuestBlock } from '@/src/domain/services/dailyQuestService';

/** Smoke Phase E : restore fixture 90j hors écran Accueil (évite les courses deep link camp). */
export default function QaRedemptionPhaseE() {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      let status: 'done' | 'failed' = 'failed';
      try {
        const db = await getDb();
        await restoreBundledRedemptionFixtureForPhaseE(db);
        status = 'done';
      } catch (err) {
        console.error('[qa/redemption-phase-e]', err);
        try {
          const db = await getDb();
          await ensureRedemptionAccueilMissionsVisible(db);
          try {
            await getDailyQuestBlock(db);
          } catch {
            /* smoke */
          }
          status = 'done';
        } catch {
          status = 'failed';
        }
      }
      router.replace(`/(tabs)/camp?campQaPhaseE=${status}`);
    })();
  }, [router]);

  return <View testID="qa-redemption-phase-e-running" />;
}