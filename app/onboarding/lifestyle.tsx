import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { Body, BrandTitle, Button, Chip, Field, Screen, Title } from '@/src/design-system/ui';
import { ThemeAppearanceSection } from '@/src/design-system/ThemeAppearanceSection';
import { FeedbackPrefsSection } from '@/src/design-system/FeedbackPrefsSection';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { GOAL_TEMPLATES } from '@/src/data/content/goalTemplates';
import { HABIT_CATEGORIES } from '@/src/data/content/habitCategories';
import { HabitCategoryIcon } from '@/src/design-system/HabitCategoryIcon';
import {
  completeLifestyleOnboarding,
  LIFESTYLE_ONBOARDING_HABIT_TEMPLATE_IDS,
} from '@/src/domain/services/onboardingService';
import { getDb } from '@/src/data/db/client';
import { useAppStore } from '@/src/state/appStore';
import { secureRestoreFromUri, validateBackupOnStaging, parseBackupFile } from '@/src/domain/services/secureRestoreService';
import { isAndroidInternalQaBuild } from '@/src/data/db/dbIdentity';
import {
  isLifestyleQaGateRestoreEnabled,
  setQaGateRestoreDeepLinkActive,
} from '@/src/config/lifestyleQaGate';
import { wasVoluntaryReset } from '@/src/domain/services/lifestyleDataResetService';
import { LifestyleQaGateRestoreButton } from '@/src/design-system/LifestyleQaGateRestoreButton';
import {
  finishQaGateRestoreFromOnboarding,
  useLifestyleQaGateRestore,
} from '@/src/design-system/useLifestyleQaGateRestore';

const TEMPLATE_TO_CATEGORY: Record<string, string> = {
  vape_sessions: 'vape',
  alcohol_limit: 'alcool',
  sport_minutes: 'sport',
  call_family: 'proches',
  screen_free: 'sans_ecran',
  porn_abstinence: 'porn',
  breathing5: 'divers',
};

export default function LifestyleOnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const refresh = useAppStore((s) => s.refresh);
  const params = useLocalSearchParams<{ qaStep?: string; qaRestore?: string }>();
  const qaStepParam = Array.isArray(params.qaStep) ? params.qaStep[0] : params.qaStep;
  const qaRestoreParam = Array.isArray(params.qaRestore) ? params.qaRestore[0] : params.qaRestore;
  const initialOnboardingStep =
    isLifestyleQaGateRestoreEnabled() && qaStepParam === 'restore' ? 2 : 0;
  const recoveryBlocked = useAppStore((s) => s.recoveryBlocked);
  const styles = useThemedStyles((colors) => ({
    stepLabel: { ...typography.caption, color: colors.muted, marginBottom: spacing.xs },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    habitCard: {
      width: '47%',
      padding: spacing.sm,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
    },
    habitCardOn: { borderColor: colors.ember, backgroundColor: colors.mist },
    err: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
    gateOk: { ...typography.caption, color: colors.success, marginTop: spacing.sm },
  }));
  const runQaGateRestore = useLifestyleQaGateRestore(true);
  const qaGateAutoRan = useRef(false);
  const [step, setStep] = useState(initialOnboardingStep);
  const [pseudo, setPseudo] = useState('');
  const [dayStartHour, setDayStartHour] = useState('4');
  const [selected, setSelected] = useState<string[]>([...LIFESTYLE_ONBOARDING_HABIT_TEMPLATE_IDS]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const [gateRestoreMsg, setGateRestoreMsg] = useState<string | null>(null);
  const [gateRestoreErr, setGateRestoreErr] = useState<string | null>(null);
  const [gateRestorePending, setGateRestorePending] = useState(false);

  const habitOptions = useMemo(
    () =>
      LIFESTYLE_ONBOARDING_HABIT_TEMPLATE_IDS.map((tid) => {
        const tpl = GOAL_TEMPLATES.find((t) => t.id === tid);
        const catId = TEMPLATE_TO_CATEGORY[tid];
        const cat = HABIT_CATEGORIES.find((c) => c.id === catId);
        return { tid, tpl, cat };
      }),
    [],
  );

  const toggle = (tid: string) => {
    setSelected((prev) => (prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]));
  };

  const goToRestoreStep = useCallback(() => {
    setStep(2);
  }, []);

  useEffect(() => {
    if (qaStepParam === 'restore' || qaRestoreParam === '1') {
      setQaGateRestoreDeepLinkActive(true);
      qaGateAutoRan.current = false;
      goToRestoreStep();
    }
  }, [qaStepParam, qaRestoreParam, goToRestoreStep]);

  useEffect(() => {
    return () => {
      setQaGateRestoreDeepLinkActive(false);
    };
  }, []);

  useEffect(() => {
    const qaFromUrl = (url: string) => {
      const parsed = Linking.parse(url);
      const raw = parsed.queryParams?.qaStep;
      const stepQa = Array.isArray(raw) ? raw[0] : raw;
      return stepQa === 'restore' || url.includes('lifestyle/restore');
    };
    const onUrl = ({ url }: { url: string }) => {
      if (!qaFromUrl(url)) return;
      router.replace('/onboarding/lifestyle?qaStep=restore&qaRestore=1');
      qaGateAutoRan.current = false;
      goToRestoreStep();
    };
    const sub = Linking.addEventListener('url', onUrl);
    void Linking.getInitialURL().then((url) => {
      if (url && qaFromUrl(url)) goToRestoreStep();
    });
    return () => sub.remove();
  }, [goToRestoreStep, router]);

  useEffect(() => {
    if (step !== 2 || qaGateAutoRan.current || !isLifestyleQaGateRestoreEnabled()) return;
    qaGateAutoRan.current = true;
    void (async () => {
      const db = await getDb();
      const voluntary = await wasVoluntaryReset(db);
      const shouldRun =
        qaRestoreParam === '1' || qaStepParam === 'restore' || voluntary;
      if (!shouldRun) {
        qaGateAutoRan.current = false;
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 700));
      setGateRestoreErr(null);
      setGateRestoreMsg(null);
      setGateRestorePending(true);
      try {
        const result = await runQaGateRestore();
        if (result.ok) {
          setGateRestoreMsg(result.message);
          await new Promise((resolve) => setTimeout(resolve, 500));
          await finishQaGateRestoreFromOnboarding(result.message, refresh, router);
        } else {
          setGateRestoreErr(result.message);
        }
      } catch (e) {
        setGateRestoreErr(e instanceof Error ? e.message : 'Restauration gate impossible');
      } finally {
        setGateRestorePending(false);
      }
    })();
  }, [step, qaRestoreParam, qaStepParam, runQaGateRestore, refresh, router]);

  const finish = async () => {
    if (recoveryBlocked) {
      setError('Récupération bloquée — exportez une sauvegarde avant de continuer.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const hour = Number(dayStartHour);
      if (!Number.isFinite(hour) || hour < 0 || hour > 23) {
        setError('Heure de début de journée invalide (0–23).');
        return;
      }
      const db = await getDb();
      await completeLifestyleOnboarding(db, {
        pseudo,
        dayStartHour: hour,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        templateIds: selected,
      });
      await refresh();
      router.replace('/(tabs)/camp');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const pickRestore = async () => {
    if (isAndroidInternalQaBuild() && !isLifestyleQaGateRestoreEnabled()) {
      setError('Restauration désactivée sur le build internal QA.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (pick.canceled || !pick.assets?.[0]?.uri) return;
      const parsed = await parseBackupFile(pick.assets[0].uri);
      const staging = await validateBackupOnStaging(parsed);
      if (!staging.ok) {
        setError(staging.errors.join(' · '));
        return;
      }
      const db = await getDb();
      const result = await secureRestoreFromUri(db, pick.assets[0].uri);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setRestoreMsg(result.message);
      await refresh();
      router.replace('/(tabs)/camp');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Restauration impossible');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={{ paddingTop: Math.max(insets.top, spacing.lg), flex: 1 }}>
      <View testID="lifestyle-onboarding-screen" style={{ flex: 1 }}>
      <ScrollView
        testID="lifestyle-onboarding-scroll"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: spacing.md }}
        showsVerticalScrollIndicator={false}
      >
        <BrandTitle subtitle="Hors ligne · données sur cet appareil · pas de compte." />
        <Text style={styles.stepLabel}>Étape {step + 1} / 3</Text>

        {step === 0 ? (
          <>
            <Title>Profil</Title>
            <Field value={pseudo} onChangeText={setPseudo} placeholder="Pseudo" accessibilityLabel="Pseudo" />
            <View style={{ height: spacing.md }} />
            <Body muted>Fuseau : {Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'}</Body>
            <Field
              value={dayStartHour}
              onChangeText={setDayStartHour}
              placeholder="4"
              keyboardType="number-pad"
              accessibilityLabel="Heure de début de journée"
            />
            <Body muted>La journée commence à cette heure (souvent 4h).</Body>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Title>Habitudes (facultatif)</Title>
            <Body muted>Choisis les 7 catégories à activer — tu pourras les ajuster plus tard.</Body>
            <View style={styles.grid}>
              {habitOptions.map(({ tid, tpl, cat }) => (
                <Pressable
                  key={tid}
                  accessibilityRole="button"
                  onPress={() => toggle(tid)}
                  style={[styles.habitCard, selected.includes(tid) && styles.habitCardOn]}
                >
                  {cat ? <HabitCategoryIcon categoryId={cat.id} size={24} color={cat.color} /> : null}
                  <Text style={{ ...typography.caption, marginTop: 4 }}>{tpl?.title ?? tid}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {step === 2 ? (
          <View testID="lifestyle-onboarding-restore-step">
            <Title>Apparence & sauvegarde</Title>
            {gateRestorePending ? (
              <View
                testID="lifestyle-gate-restore-pending"
                accessibilityLabel="Restauration gate QA en cours"
              />
            ) : null}
            {gateRestoreMsg ? (
              <View
                testID={
                  gateRestoreMsg.includes('conforme') ? 'lifestyle-gate-restore-ok' : undefined
                }
                accessibilityLabel={gateRestoreMsg}
              >
                <Text style={styles.gateOk}>{gateRestoreMsg}</Text>
              </View>
            ) : null}
            {gateRestoreErr ? (
              <View testID="lifestyle-gate-restore-err" accessibilityLabel={gateRestoreErr}>
                <Text style={styles.err}>{gateRestoreErr}</Text>
              </View>
            ) : null}
            <ThemeAppearanceSection />
            <FeedbackPrefsSection />
            <Body muted>Tu peux restaurer une sauvegarde .lqbackup maintenant ou plus tard dans Paramètres.</Body>
            <Button label="Restaurer une sauvegarde" onPress={() => void pickRestore()} disabled={busy} compact />
            {restoreMsg ? <Body muted>{restoreMsg}</Body> : null}
          </View>
        ) : null}

        {error ? <Text style={styles.err}>{error}</Text> : null}
      </ScrollView>
      <View style={{ paddingBottom: Math.max(insets.bottom, spacing.md) }}>
        {step === 2 && isLifestyleQaGateRestoreEnabled() ? (
          <View
            testID="lifestyle-qa-gate-restore-block"
            accessibilityLabel="Bloc restauration gate QA"
          >
            <LifestyleQaGateRestoreButton fromOnboarding />
          </View>
        ) : null}
        {step < 2 ? (
          <Button
            label="Continuer"
            testID="lifestyle-onboarding-continue"
            onPress={() => setStep((s) => s + 1)}
            disabled={busy}
          />
        ) : (
          <Button
            label="Commencer"
            testID="lifestyle-onboarding-begin"
            onPress={() => void finish()}
            disabled={busy}
          />
        )}
        {step > 0 ? (
          <View style={{ marginTop: spacing.sm }}>
            <Chip label="Retour" onPress={() => setStep((s) => s - 1)} />
          </View>
        ) : null}
      </View>
      </View>
    </Screen>
  );
}