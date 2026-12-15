import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button } from './ui';
import { MasterpieceField } from './masterpiece/MasterpieceField';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { loadProfileAvatarId, saveProfileAvatarId, PROFILE_AVATAR_OPTIONS } from '../domain/services/lifestyleProfileExtrasService';
import { useAppStore } from '../state/appStore';
import { MasterpieceFilterChip } from './masterpiece/MasterpieceFilterChip';

const TIMEZONES = ['Europe/Paris', 'Europe/London', 'America/Montreal', 'UTC'];

export function LifestyleProfileSettings() {
  const profile = useAppStore((s) => s.profile);
  const refresh = useAppStore((s) => s.refresh);
  const [pseudo, setPseudo] = useState(profile?.pseudo ?? '');
  const [timezone, setTimezone] = useState(profile?.timezone ?? 'Europe/Paris');
  const [dayStart, setDayStart] = useState(String(profile?.dayStartHour ?? 4));
  const [avatarId, setAvatarId] = useState('spark');
  const [msg, setMsg] = useState<string | null>(null);
  const styles = useThemedStyles((c) => ({
    label: { ...typography.caption, color: c.muted, marginTop: spacing.md, marginBottom: spacing.xs },
    avatarRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  }));

  const load = useCallback(async () => {
    const db = await getDb();
    setAvatarId(await loadProfileAvatarId(db));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!profile) return;
    setPseudo(profile.pseudo);
    setTimezone(profile.timezone);
    setDayStart(String(profile.dayStartHour));
  }, [profile]);

  const save = async () => {
    if (!profile) return;
    const hour = Math.min(23, Math.max(0, Number.parseInt(dayStart, 10) || 4));
    const db = await getDb();
    await profileRepo.upsertProfile(db, {
      ...profile,
      pseudo: pseudo.trim() || profile.pseudo,
      timezone: TIMEZONES.includes(timezone) ? timezone : profile.timezone,
      dayStartHour: hour,
    });
    await saveProfileAvatarId(db, avatarId);
    await refresh();
    setMsg('Profil enregistré. Les récompenses passées ne sont pas recalculées.');
  };

  return (
    <View testID="lifestyle-settings-profile">
      <Body muted>
        Modifier pseudo, icône, fuseau et heure de début de journée. L&apos;historique des dates enregistrées reste
        inchangé.
      </Body>
      <Text style={styles.label}>Pseudo</Text>
      <MasterpieceField value={pseudo} onChangeText={setPseudo} placeholder="Pseudo" testID="lifestyle-profile-pseudo" />
      <Text style={styles.label}>Icône</Text>
      <View style={styles.avatarRow}>
        {PROFILE_AVATAR_OPTIONS.map((opt) => (
          <MasterpieceFilterChip
            key={opt.id}
            label={opt.label}
            selected={avatarId === opt.id}
            onPress={() => setAvatarId(opt.id)}
          />
        ))}
      </View>
      <Text style={styles.label}>Fuseau</Text>
      <View style={styles.avatarRow}>
        {TIMEZONES.map((tz) => (
          <MasterpieceFilterChip key={tz} label={tz} selected={timezone === tz} onPress={() => setTimezone(tz)} />
        ))}
      </View>
      <Text style={styles.label}>Début de journée (heure locale, 0–23)</Text>
      <MasterpieceField value={dayStart} onChangeText={setDayStart} keyboardType="number-pad" testID="lifestyle-profile-day-start" />
      <View style={{ marginTop: spacing.md }}>
        <Button label="Enregistrer le profil" onPress={() => void save()} testID="lifestyle-profile-save" />
      </View>
      {msg ? <Body muted>{msg}</Body> : null}
    </View>
  );
}