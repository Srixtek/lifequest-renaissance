import { useCallback, useEffect, useState } from 'react';
import { Text, Alert } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Body, Button } from './ui';
import { spacing, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { isAndroidInternalQaBuild, isVisualQaBuild } from '../data/db/dbIdentity';
import { exportBackup } from '../domain/services/backupService';
import { runDatabaseIntegrity, type IntegrityReport } from '../domain/services/databaseIntegrityService';
import { listAutoBackups, type AutoBackupSlot, autoBackupFileUri } from '../domain/services/autoBackupService';
import { parseBackupFile, secureRestoreFromUri } from '../domain/services/secureRestoreService';
import { useAppStore } from '../state/appStore';

export function BackupSettingsSection() {
  const styles = useThemedStyles((colors) => ({
    section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
    msg: { color: colors.success, marginTop: spacing.md },
    warn: { color: colors.ember, marginTop: spacing.sm },
    err: { color: colors.danger, marginTop: spacing.sm },
  }));

  const refresh = useAppStore((s) => s.refresh);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);
  const [autoSlots, setAutoSlots] = useState<AutoBackupSlot[]>([]);
  const restoreEnabled = !isVisualQaBuild() && !isAndroidInternalQaBuild();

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
      <Text style={styles.section}>Sauvegardes & intégrité</Text>
      <Body muted>
        Export `.lqbackup` (manifest v2 + SHA-256). Auto-sauvegardes locales : 7 jours, 4 semaines, 3 pré-migration.
        Données uniquement sur l&apos;appareil.
      </Body>

      {integrity ? (
        <Body>
          Intégrité : {integrity.ok ? 'OK' : `${integrity.issues.length} problème(s)`} · vérifié{' '}
          {new Date(integrity.checkedAt).toLocaleString('fr-FR')}
        </Body>
      ) : null}
      {integrity && !integrity.ok ? (
        <Text style={styles.warn}>{integrity.issues.map((i) => i.message).join(' · ')}</Text>
      ) : null}

      {autoSlots.length > 0 ? (
        <Body muted>
          Auto : {autoSlots.slice(0, 3).map((s) => `${s.kind} ${s.createdAt.slice(0, 10)}`).join(' · ')}
          {autoSlots.length > 3 ? ` · +${autoSlots.length - 3}` : ''}
        </Body>
      ) : (
        <Body muted>Aucune auto-sauvegarde locale pour l&apos;instant.</Body>
      )}

      <Button
        label="Vérifier l'intégrité"
        variant="ghost"
        onPress={async () => {
          setErr(null);
          await loadStatus();
          setMsg('Vérification terminée');
        }}
      />

      <Button
        label="Exporter la sauvegarde"
        onPress={async () => {
          setErr(null);
          const db = await getDb();
          const { uri, preview } = await exportBackup(db);
          setMsg(`Export ${preview.exportedAt} · ${preview.goalCount} objectifs · ${preview.xpTotal} XP`);
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'LifeQuest sauvegarde' });
          }
          await loadStatus();
        }}
      />

      <Button
        label={restoreEnabled ? 'Restaurer depuis un fichier' : 'Restauration indisponible (build QA)'}
        variant="ghost"
        disabled={!restoreEnabled}
        onPress={async () => {
          if (!restoreEnabled) return;
          setErr(null);
          const pick = await DocumentPicker.getDocumentAsync({
            type: ['application/zip', 'application/octet-stream', '*/*'],
            copyToCacheDirectory: true,
          });
          if (pick.canceled || !pick.assets?.[0]?.uri) return;
          const uri = pick.assets[0].uri;
          try {
            const parsed = await parseBackupFile(uri);
            const preview = parsed.data.profiles?.[0]?.pseudo ?? '—';
            Alert.alert(
              'Confirmer la restauration',
              `Profil « ${preview} » · or manifest ${String(parsed.manifest.progression ? (parsed.manifest.progression as { goldBalance: number }).goldBalance : '?')} · un backup de sécurité sera créé avant remplacement.`,
              [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Restaurer',
                  style: 'destructive',
                  onPress: async () => {
                    const db = await getDb();
                    const result = await secureRestoreFromUri(db, uri);
                    if (!result.ok) {
                      setErr(result.message);
                      return;
                    }
                    setMsg(result.message);
                    await refresh();
                    await loadStatus();
                  },
                },
              ],
            );
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Fichier invalide');
          }
        }}
      />

      {autoSlots[0] ? (
        <Button
          label="Partager la dernière auto-sauvegarde"
          variant="ghost"
          onPress={async () => {
            const uri = autoBackupFileUri(autoSlots[0].filename);
            if (await Sharing.isAvailableAsync()) {
              await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'LifeQuest auto-sauvegarde' });
            }
          }}
        />
      ) : null}

      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      {err ? <Text style={styles.err}>{err}</Text> : null}
    </>
  );
}