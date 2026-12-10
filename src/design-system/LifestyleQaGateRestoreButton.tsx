import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { Body, Button } from './ui';
import { spacing, useThemedStyles } from './theme';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import { useLifestyleQaGateRestore } from './useLifestyleQaGateRestore';

type Props = {
  /** Après restauration réussie depuis l’onboarding post-reset. */
  fromOnboarding?: boolean;
  /** Smoke internal QA : lance la restauration sans tap UI. */
  autoRun?: boolean;
};

export function LifestyleQaGateRestoreButton({ fromOnboarding, autoRun }: Props) {
  const styles = useThemedStyles((colors) => ({
    msg: { color: colors.success, marginTop: spacing.sm },
    err: { color: colors.danger, marginTop: spacing.sm },
  }));
  const runRestore = useLifestyleQaGateRestore(fromOnboarding);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const autoStarted = useRef(false);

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
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Restauration impossible');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!autoRun || autoStarted.current || !isLifestyleQaGateRestoreEnabled()) return;
    autoStarted.current = true;
    void execute();
  }, [autoRun]);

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
        <Text
          style={styles.msg}
          testID={msg.includes('conforme') ? 'lifestyle-gate-restore-ok' : 'lifestyle-gate-restore-msg'}
          accessibilityLabel={msg}
        >
          {msg}
        </Text>
      ) : null}
      {err ? (
        <Text style={styles.err} testID="lifestyle-gate-restore-err" accessibilityLabel={err}>
          {err}
        </Text>
      ) : null}
    </>
  );
}