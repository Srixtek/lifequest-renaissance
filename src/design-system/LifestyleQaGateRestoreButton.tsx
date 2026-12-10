import { useState } from 'react';
import { Text } from 'react-native';
import { Body, Button } from './ui';
import { spacing, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import { getQaGateExportUri, restoreQaGateLastExport } from '../domain/services/lifestyleQaGatePersistence';
import { useAppStore } from '../state/appStore';
import { useRouter } from 'expo-router';

type Props = {
  /** Après restauration réussie depuis l’onboarding post-reset. */
  fromOnboarding?: boolean;
};

export function LifestyleQaGateRestoreButton({ fromOnboarding }: Props) {
  const styles = useThemedStyles((colors) => ({
    msg: { color: colors.success, marginTop: spacing.sm },
    err: { color: colors.danger, marginTop: spacing.sm },
  }));
  const refresh = useAppStore((s) => s.refresh);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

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
        onPress={async () => {
          setBusy(true);
          setErr(null);
          setMsg(null);
          try {
            const uri = await getQaGateExportUri();
            if (!uri) {
              setErr('Aucune export en mémoire — exporte d’abord depuis Paramètres.');
              return;
            }
            const db = await getDb();
            const result = await restoreQaGateLastExport(db);
            if (!result.ok) {
              setErr(result.message);
              return;
            }
            setMsg(result.message);
            await refresh();
            if (fromOnboarding) {
              if (isLifestyleQaGateRestoreEnabled() && result.message.includes('conforme')) {
                await new Promise((resolve) => setTimeout(resolve, 1200));
              }
              router.replace('/(tabs)/camp');
            }
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Restauration impossible');
          } finally {
            setBusy(false);
          }
        }}
      />
      {msg ? (
        <Text
          style={styles.msg}
          testID={msg.includes('conforme') ? 'lifestyle-gate-restore-ok' : undefined}
          accessibilityLabel={msg}
        >
          {msg}
        </Text>
      ) : null}
      {err ? <Text style={styles.err}>{err}</Text> : null}
    </>
  );
}