import { useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button } from './ui';
import { spacing, useThemedStyles } from './theme';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import { useRouter } from 'expo-router';
import { useAppStore } from '../state/appStore';
import {
  finishQaGateRestoreFromOnboarding,
  useLifestyleQaGateRestore,
} from './useLifestyleQaGateRestore';

type Props = {
  /** Après restauration réussie depuis l’onboarding post-reset. */
  fromOnboarding?: boolean;
};

export function LifestyleQaGateRestoreButton({ fromOnboarding }: Props) {
  const styles = useThemedStyles((colors) => ({
    msg: { color: colors.success, marginTop: spacing.sm },
    err: { color: colors.danger, marginTop: spacing.sm },
  }));
  const runRestore = useLifestyleQaGateRestore(fromOnboarding);
  const refresh = useAppStore((s) => s.refresh);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const execute = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const result = await runRestore();
      if (!result.ok) {
        setErr(result.message);
        return;
      }
      setMsg(result.message);
      if (fromOnboarding) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await finishQaGateRestoreFromOnboarding(result.message, refresh, router);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Restauration impossible');
    } finally {
      setBusy(false);
    }
  };

  if (!isLifestyleQaGateRestoreEnabled()) {
    return null;
  }

  return (
    <>
      <Body muted>Gate QA : restaure la dernière export locale mémorisée (sans sélecteur de fichier).</Body>
      <Button
        label={busy ? 'Restauration…' : 'Restaurer export gate QA'}
        testID="lifestyle-qa-gate-restore"
        accessibilityLabel="Restaurer export gate QA"
        disabled={busy}
        compact
        onPress={() => void execute()}
      />
      {msg ? (
        <View
          testID={msg.includes('conforme') ? 'lifestyle-gate-restore-ok' : 'lifestyle-gate-restore-msg'}
          accessibilityLabel={msg}
        >
          <Text style={styles.msg}>{msg}</Text>
        </View>
      ) : null}
      {err ? (
        <View testID="lifestyle-gate-restore-err" accessibilityLabel={err}>
          <Text style={styles.err}>{err}</Text>
        </View>
      ) : null}
    </>
  );
}