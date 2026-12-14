import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Body, Button } from './ui';
import { MasterpieceField } from './masterpiece/MasterpieceField';
import { spacing, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { exportBackup } from '../domain/services/backupService';
import {
  LIFESTYLE_RESET_CONFIRM_PHRASE,
  lifestyleResetConfirmationAccepted,
  voluntaryLifestyleDataReset,
} from '../domain/services/lifestyleDataResetService';
import { markBackupExportedForAchievements } from '../domain/services/lifestyleAchievementService';
import { useAppStore } from '../state/appStore';
import { useRouter } from 'expo-router';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import {
  rememberQaGateDataSnapshot,
  rememberQaGateExportUri,
  rememberQaGatePointsSnapshot,
} from '../domain/services/lifestyleQaGatePersistence';
import { LifestyleQaGateRestoreButton } from './LifestyleQaGateRestoreButton';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { useMasterpieceThemedStyles } from './masterpiece/semanticTokens';

type Props = { embedded?: boolean };

export function DataManagementSettingsSection({ embedded = false }: Props) {
  const styles = useThemedStyles((colors) => ({
    section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
    err: { color: colors.danger, marginTop: spacing.sm },
    msg: { color: colors.success, marginTop: spacing.sm },
    warn: { color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.sm },
  }));
  const mpStyles = useMasterpieceThemedStyles((_colors, semantic) => ({
    err: { color: semantic.feedback.danger, marginTop: spacing.sm },
    msg: { color: semantic.feedback.success, marginTop: spacing.sm },
    warn: { color: semantic.text.secondary, marginTop: spacing.xs, marginBottom: spacing.sm },
  }));
  const feedback = LIFESTYLE_PRODUCT && embedded ? mpStyles : styles;
  const router = useRouter();
  const clearAfterVoluntaryReset = useAppStore((s) => s.clearAfterVoluntaryReset);
  const recoveryBlocked = useAppStore((s) => s.recoveryBlocked);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [exportUri, setExportUri] = useState<string | null>(null);

  const runExport = async (): Promise<boolean> => {
    setBusy(true);
    setErr(null);
    try {
      const db = await getDb();
      const { uri } = await exportBackup(db);
      await markBackupExportedForAchievements(db);
      if (isLifestyleQaGateRestoreEnabled()) {
        await rememberQaGateExportUri(uri);
        const total = useAppStore.getState().lifestylePointsTotal;
        await rememberQaGatePointsSnapshot(total);
        await rememberQaGateDataSnapshot(db);
      }
      setExportUri(uri);
      setMsg(`Sauvegarde exportée : ${uri}`);
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Export impossible');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const runExportPrompt = () => {
    Alert.alert(
      'Exporter une sauvegarde',
      'Un fichier .lqbackup sera créé sur cet appareil. Tu pourras le réimporter plus tard depuis Paramètres.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Exporter', onPress: () => void runExport() },
      ],
    );
  };

  const performReset = async () => {
    if (recoveryBlocked) {
      setErr('Récupération bloquée — résolvez le journal de restauration avant toute réinitialisation.');
      return;
    }
    if (!lifestyleResetConfirmationAccepted(confirm)) {
      setErr(`Tape ${LIFESTYLE_RESET_CONFIRM_PHRASE} pour confirmer.`);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const db = await getDb();
      await voluntaryLifestyleDataReset(db, confirm);
      clearAfterVoluntaryReset();
      setMsg('Données effacées. Configurez à nouveau l’application.');
      setConfirm('');
      setExportUri(null);
      router.replace('/onboarding/lifestyle');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Réinitialisation impossible');
    } finally {
      setBusy(false);
    }
  };

  const confirmResetDialog = () => {
    if (recoveryBlocked) {
      setErr('Récupération bloquée — résolvez le journal de restauration avant toute réinitialisation.');
      return;
    }
    Alert.alert(
      'Tout réinitialiser ?',
      'Toutes les données locales (habitudes, journal, points, succès, chronos) seront effacées. Les sauvegardes déjà exportées sur l’appareil restent disponibles. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Continuer',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Dernière confirmation',
              `Tape ${LIFESTYLE_RESET_CONFIRM_PHRASE} ci-dessous puis appuie sur « Effacer définitivement ».`,
              [{ text: 'Compris' }],
            );
          },
        },
      ],
    );
  };

  const canReset = lifestyleResetConfirmationAccepted(confirm) && !busy && !recoveryBlocked;

  return (
    <>
      {!embedded ? <Text style={styles.section}>Gestion des données</Text> : null}
      <Body muted testID="lifestyle-reset-confirm-hint">
        Exporte une sauvegarde avant d’effacer. Pour tout réinitialiser, tape {LIFESTYLE_RESET_CONFIRM_PHRASE} (majuscules
        et accents optionnels).
      </Body>
      {exportUri ? <Text style={feedback.warn}>Dernière export : {exportUri}</Text> : null}
      <Button
        label="Exporter une sauvegarde"
        testID="lifestyle-export-backup"
        onPress={runExportPrompt}
        disabled={busy}
        compact
      />
      <MasterpieceField
        value={confirm}
        onChangeText={setConfirm}
        onEndEditing={(e) => {
          const t = e.nativeEvent.text?.trim();
          if (t) setConfirm(t);
        }}
        onBlur={(e) => {
          const t = (e.nativeEvent as { text?: string }).text?.trim();
          if (t) setConfirm(t);
        }}
        placeholder={LIFESTYLE_RESET_CONFIRM_PHRASE}
        accessibilityLabel="Confirmation réinitialisation"
        testID="lifestyle-reset-confirm-field"
        autoCapitalize="characters"
        editable={!busy}
      />
      <Button
        label={busy ? 'Réinitialisation…' : 'Effacer définitivement'}
        variant="danger"
        testID="lifestyle-reset-execute"
        onPress={() => void performReset()}
        disabled={!canReset}
      />
      <LifestyleQaGateRestoreButton />
      <Button label="Voir les conséquences" variant="ghost" onPress={confirmResetDialog} disabled={busy} compact />
      {err ? <Text style={feedback.err}>{err}</Text> : null}
      {msg ? (
        <Text
          style={feedback.msg}
          testID={msg.startsWith('Sauvegarde exportée') ? 'lifestyle-backup-export-ack' : undefined}
        >
          {msg}
        </Text>
      ) : null}
    </>
  );
}