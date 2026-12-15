import { useCallback, useEffect, useState } from 'react';
import { Text, Alert, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Body, Button } from './ui';
import { spacing, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { isAndroidInternalQaBuild, isVisualQaBuild } from '../data/db/dbIdentity';
import { exportBackup } from '../domain/services/backupService';
import { runDatabaseIntegrity, type IntegrityReport } from '../domain/services/databaseIntegrityService';
import { listAutoBackups, type AutoBackupSlot, autoBackupFileUri } from '../domain/services/autoBackupService';
import {
  parseBackupFile,
  secureRestoreFromUri,
  validateBackupOnStaging,
} from '../domain/services/secureRestoreService';
import { useAppStore } from '../state/appStore';
import { markBackupExportedForAchievements } from '../domain/services/lifestyleAchievementService';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { useMasterpieceSemanticTokens, useMasterpieceThemedStyles } from './masterpiece/semanticTokens';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import {
  rememberQaGateDataSnapshot,
  rememberQaGateExportUri,
  rememberQaGatePointsSnapshot,
} from '../domain/services/lifestyleQaGatePersistence';

type Props = { embedded?: boolean };

export function BackupSettingsSection({ embedded = false }: Props) {
  const styles = useThemedStyles((colors) => ({
    section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
    msg: { color: colors.success, marginTop: spacing.md },
    warn: { color: colors.ember, marginTop: spacing.sm },
    err: { color: colors.danger, marginTop: spacing.sm },
  }));
  const mpStyles = useMasterpieceThemedStyles((_colors, semantic) => ({
    msg: { color: semantic.feedback.success, marginTop: spacing.md },
    warn: { color: semantic.accent.interactive, marginTop: spacing.sm },
    err: { color: semantic.feedback.danger, marginTop: spacing.sm },
  }));
  const feedback = LIFESTYLE_PRODUCT && embedded ? mpStyles : styles;
  const semantic = useMasterpieceSemanticTokens();
  const embeddedText =
    LIFESTYLE_PRODUCT && embedded
      ? { color: semantic.text.primary }
      : undefined;
  const embeddedMuted =
    LIFESTYLE_PRODUCT && embedded
      ? { color: semantic.text.secondary }
      : undefined;

  const refresh = useAppStore((s) => s.refresh);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);
  const [autoSlots, setAutoSlots] = useState<AutoBackupSlot[]>([]);
  const [busy, setBusy] = useState(false);
  const restoreEnabled =
    (!isVisualQaBuild() && !isAndroidInternalQaBuild()) || isLifestyleQaGateRestoreEnabled();

  const runRestore = async (uri: string, previewLabel: string) => {
    setBusy(true);
    setErr(null);
    try {
      const parsed = await parseBackupFile(uri);
      const staging = await validateBackupOnStaging(parsed);
      if (!staging.ok || !staging.preview) {
        setErr(staging.errors.join(' · ') || 'Sauvegarde refusée après validation');
        return;
      }
      Alert.alert(
        'Confirmer la restauration',
        `Profil « ${previewLabel} » · ${staging.preview.goalCount} objectifs · ${staging.preview.xpTotal} XP · un backup de sécurité sera créé avant remplacement.`,
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Restaurer',
            style: 'destructive',
            onPress: async () => {
              setBusy(true);
              try {
                const db = await getDb();
                const result = await secureRestoreFromUri(db, uri);
                if (!result.ok) {
                  setErr(result.message);
                  return;
                }
                setMsg(result.message);
                await refresh();
                await loadStatus();
              } finally {
                setBusy(false);
              }
            },
          },
        ],
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Fichier invalide');
    } finally {
      setBusy(false);
    }
  };

  const loadStatus = useCallback(async () => {
    const db = await getDb();
    setIntegrity(await runDatabaseIntegrity(db));
    setAutoSlots(await listAutoBackups());
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  return (
    <>
      {!embedded ? <Text style={styles.section}>Sauvegardes & intégrité</Text> : null}
      {embeddedMuted ? (
        <Text style={[embeddedMuted, { marginBottom: spacing.sm, lineHeight: 20 }]}>
          Export `.lqbackup` (manifest v2 + SHA-256). Auto-sauvegardes locales : 7 jours, 4 semaines, 3 pré-migration.
          Données uniquement sur l&apos;appareil.
        </Text>
      ) : (
        <Body muted>
          Export `.lqbackup` (manifest v2 + SHA-256). Auto-sauvegardes locales : 7 jours, 4 semaines, 3 pré-migration.
          Données uniquement sur l&apos;appareil.
        </Body>
      )}

      {integrity ? (
        <Text style={[embeddedText, { marginTop: spacing.sm, fontWeight: '600' }]}>
          Intégrité : {integrity.ok ? 'OK' : `${integrity.issues.length} problème(s)`} · vérifié{' '}
          {new Date(integrity.checkedAt).toLocaleString('fr-FR')}
        </Text>
      ) : null}
      {integrity && !integrity.ok ? (
        <Text style={feedback.warn}>{integrity.issues.map((i) => i.message).join(' · ')}</Text>
      ) : null}

      {autoSlots.length > 0 ? (
        embeddedMuted ? (
          <Text style={embeddedMuted}>
            Auto : {autoSlots.slice(0, 3).map((s) => `${s.kind} ${s.createdAt.slice(0, 10)}`).join(' · ')}
            {autoSlots.length > 3 ? ` · +${autoSlots.length - 3}` : ''}
          </Text>
        ) : (
          <Body muted>
            Auto : {autoSlots.slice(0, 3).map((s) => `${s.kind} ${s.createdAt.slice(0, 10)}`).join(' · ')}
            {autoSlots.length > 3 ? ` · +${autoSlots.length - 3}` : ''}
          </Body>
        )
      ) : embeddedMuted ? (
        <Text style={embeddedMuted}>Aucune auto-sauvegarde locale pour l&apos;instant.</Text>
      ) : (
        <Body muted>Aucune auto-sauvegarde locale pour l&apos;instant.</Body>
      )}

      {busy ? (
        embeddedMuted ? (
          <Text style={embeddedMuted}>Opération en cours…</Text>
        ) : (
          <Body muted>Opération en cours…</Body>
        )
      ) : null}

      {LIFESTYLE_PRODUCT && embedded ? <View style={{ height: spacing.xs }} /> : null}

      <Button
        label="Vérifier l'intégrité"
        variant="ghost"
        disabled={busy}
        onPress={async () => {
          setErr(null);
          await loadStatus();
          setMsg('Vérification terminée');
        }}
      />

      <Button
        label="Exporter la sauvegarde"
        testID="lifestyle-backup-export"
        disabled={busy}
        onPress={async () => {
          setErr(null);
          setBusy(true);
          try {
            const db = await getDb();
            const { uri, preview } = await exportBackup(db);
            if (LIFESTYLE_PRODUCT) {
              await markBackupExportedForAchievements(db);
            }
            if (isLifestyleQaGateRestoreEnabled()) {
              await rememberQaGateExportUri(uri);
              await rememberQaGatePointsSnapshot(useAppStore.getState().lifestylePointsTotal);
              await rememberQaGateDataSnapshot(db);
            }
            const ack = `Export ${preview.exportedAt} · ${preview.goalCount} objectifs · ${preview.xpTotal} XP`;
            setMsg(ack);
            if (!isAndroidInternalQaBuild() && (await Sharing.isAvailableAsync())) {
              await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'LifeQuest sauvegarde' });
            }
            await loadStatus();
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Export impossible');
          } finally {
            setBusy(false);
          }
        }}
      />

      <Button
        label={restoreEnabled ? 'Restaurer depuis un fichier' : 'Restauration indisponible (build QA)'}
        variant="ghost"
        disabled={!restoreEnabled || busy}
        onPress={async () => {
          if (!restoreEnabled) return;
          const pick = await DocumentPicker.getDocumentAsync({
            type: ['application/zip', 'application/octet-stream', '*/*'],
            copyToCacheDirectory: true,
          });
          if (pick.canceled || !pick.assets?.[0]?.uri) return;
          const uri = pick.assets[0].uri;
          const parsed = await parseBackupFile(uri).catch((e) => {
            setErr(e instanceof Error ? e.message : 'Fichier invalide');
            return null;
          });
          if (!parsed) return;
          const preview = parsed.data.profiles?.[0]?.pseudo ?? stagingLabel(parsed);
          await runRestore(uri, preview);
        }}
      />

      {autoSlots[0] ? (
        <Button
          label="Restaurer la dernière auto-sauvegarde locale"
          variant="ghost"
          disabled={!restoreEnabled || busy}
          onPress={async () => {
            if (!restoreEnabled) return;
            const uri = autoBackupFileUri(autoSlots[0].filename);
            await runRestore(uri, `auto · ${autoSlots[0].kind}`);
          }}
        />
      ) : null}

      {autoSlots[0] ? (
        <Button
          label="Partager la dernière auto-sauvegarde"
          variant="ghost"
          disabled={busy}
          onPress={async () => {
            const uri = autoBackupFileUri(autoSlots[0].filename);
            if (await Sharing.isAvailableAsync()) {
              await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'LifeQuest auto-sauvegarde' });
            }
          }}
        />
      ) : null}

      {msg ? (
        <Text
          style={feedback.msg}
          testID={msg.startsWith('Export ') ? 'lifestyle-backup-export-ack' : undefined}
        >
          {msg}
        </Text>
      ) : null}
      {err ? <Text style={feedback.err}>{err}</Text> : null}
    </>
  );
}

function stagingLabel(parsed: Awaited<ReturnType<typeof parseBackupFile>>): string {
  const prog = parsed.manifest.progression as { goldBalance?: number } | undefined;
  return prog?.goldBalance != null ? `${prog.goldBalance} or (manifest)` : '—';
}