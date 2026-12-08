import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Body, Button, Field } from './ui';
import { spacing, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { exportBackup } from '../domain/services/backupService';
import {
  LIFESTYLE_RESET_CONFIRM_PHRASE,
  voluntaryLifestyleDataReset,
} from '../domain/services/lifestyleDataResetService';
import { markBackupExportedForAchievements } from '../domain/services/lifestyleAchievementService';
import { useAppStore } from '../state/appStore';
import { useRouter } from 'expo-router';

export function DataManagementSettingsSection() {
  const styles = useThemedStyles((colors) => ({
    section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
    err: { color: colors.danger, marginTop: spacing.sm },
    msg: { color: colors.success, marginTop: spacing.sm },
  }));
  const router = useRouter();
  const refresh = useAppStore((s) => s.refresh);
  const recoveryBlocked = useAppStore((s) => s.recoveryBlocked);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const runExportThenReset = () => {
    Alert.alert(
      'Tout réinitialiser',
      'Un export .lqbackup sera créé, puis toutes les données locales seront effacées. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Exporter puis continuer',
          onPress: () => {
            void (async () => {
              setBusy(true);
              setErr(null);
              try {
                const db = await getDb();
                const { uri } = await exportBackup(db);
                await markBackupExportedForAchievements(db);
                setMsg(`Export créé : ${uri}`);
              } catch (e) {
                setErr(e instanceof Error ? e.message : 'Export impossible');
              } finally {
                setBusy(false);
              }
            })();
          },
        },
      ],
    );
  };

  const runReset = async () => {
    if (recoveryBlocked) {
      setErr('Récupération bloquée — résolvez le journal de restauration avant toute réinitialisation.');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const db = await getDb();
      await voluntaryLifestyleDataReset(db, confirm);
      setMsg('Données effacées. Configurez à nouveau l’application.');
      setConfirm('');
      await refresh();
      router.replace('/onboarding/lifestyle');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Réinitialisation impossible');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Text style={styles.section}>Gestion des données</Text>
      <Body muted>
        Exportez d’abord une sauvegarde si vous souhaitez garder une copie. Pour effacer tout, tapez{' '}
        {LIFESTYLE_RESET_CONFIRM_PHRASE}.
      </Body>
      <Button label="Exporter avant réinitialisation" onPress={runExportThenReset} disabled={busy} compact />
      <Field
        value={confirm}
        onChangeText={setConfirm}
        placeholder={LIFESTYLE_RESET_CONFIRM_PHRASE}
        accessibilityLabel="Confirmation réinitialisation"
        autoCapitalize="characters"
      />
      <Button
        label="Tout réinitialiser"
        onPress={() => void runReset()}
        disabled={busy || confirm.trim() !== LIFESTYLE_RESET_CONFIRM_PHRASE}
      />
      {err ? <Text style={styles.err}>{err}</Text> : null}
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
    </>
  );
}