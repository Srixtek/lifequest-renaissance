import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Body, Button, Field, Screen, Title } from '@/src/design-system/ui';
import { spacing } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import { addJournalEntry } from '@/src/domain/services/toolsService';
import { flushLifestyleAchievementEvaluation } from '@/src/domain/services/lifestyleAchievementEvalSchedule';
import { useAppStore } from '@/src/state/appStore';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { isLifestyleQaGateRestoreEnabled, stashQaJournalCommitBody } from '@/src/config/lifestyleQaGate';

export default function JournalScreen() {
  const today = useAppStore((s) => s.today);
  const [body, setBody] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const params = useLocalSearchParams<{ qaJournalCommit?: string | string[]; qaBody?: string | string[] }>();

  if (LIFESTYLE_PRODUCT) {
    const q = new URLSearchParams();
    const commit = Array.isArray(params.qaJournalCommit) ? params.qaJournalCommit[0] : params.qaJournalCommit;
    const qaBody = Array.isArray(params.qaBody) ? params.qaBody[0] : params.qaBody;
    if (commit) q.set('qaJournalCommit', commit);
    if (qaBody) q.set('qaBody', qaBody);
    if (isLifestyleQaGateRestoreEnabled() && commit === '1' && qaBody) {
      stashQaJournalCommitBody(decodeURIComponent(String(qaBody).replace(/\+/g, ' ')));
    }
    const qs = q.toString();
    return <Redirect href={qs ? `/(tabs)/journal?${qs}` : '/(tabs)/journal'} />;
  }

  return (
    <Screen>
      <Title>Journal</Title>
      <Body muted>Facultatif. Tes notes restent sur cet appareil.</Body>
      <View style={{ height: spacing.md }} />
      <Field
        value={body}
        onChangeText={setBody}
        placeholder="Ce qui s'est passé…"
        multiline
        style={{ minHeight: 140, textAlignVertical: 'top' }}
      />
      <Button
        label="Enregistrer"
        onPress={async () => {
          if (!body.trim()) return;
          const db = await getDb();
          await addJournalEntry(db, today, body.trim(), null);
          await flushLifestyleAchievementEvaluation(db);
          await useAppStore.getState().refresh();
          setBody('');
          setMsg('Entrée enregistrée.');
        }}
      />
      {msg ? <Body muted>{msg}</Body> : null}
    </Screen>
  );
}