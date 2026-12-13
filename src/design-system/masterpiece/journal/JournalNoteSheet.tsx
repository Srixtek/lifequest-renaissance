import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { MasterpieceField } from '../MasterpieceField';
import { Button } from '../../ui';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  visible: boolean;
  localDate: string;
  busy: boolean;
  initialBody?: string;
  editId?: string | null;
  onClose: () => void;
  onSave: (body: string) => Promise<void | boolean>;
  onDelete?: () => Promise<void>;
};

export function JournalNoteSheet({
  visible,
  localDate,
  busy,
  initialBody = '',
  editId,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const [body, setBody] = useState(initialBody);
  const [saveAck, setSaveAck] = useState<string | null>(null);
  const draftRef = useRef(initialBody);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const styles = useThemedStyles(() => ({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: semantic.surface.card,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      padding: spacing.md,
      maxHeight: '85%',
    },
    title: { ...typography.subtitle, color: semantic.text.primary, fontWeight: '800' },
    hint: { ...typography.caption, color: semantic.text.secondary, marginTop: 4, marginBottom: spacing.sm },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  }));

  useEffect(() => {
    if (visible) {
      setBody(initialBody);
      draftRef.current = initialBody;
      setSaveAck(null);
    }
  }, [visible, initialBody]);

  const normalizeDraft = (raw: string) => raw.trim().replace(/,+$/g, '');

  const captureNative = (raw?: string) => {
    if (typeof raw === 'string' && raw.length > 0) {
      const t = normalizeDraft(raw);
      draftRef.current = t;
      setBody(t);
      return t;
    }
    return normalizeDraft(draftRef.current || body);
  };

  const persistDraft = async (nativeText?: string) => {
    const text = captureNative(nativeText);
    if (!text) return;
    try {
      const result = await onSave(text);
      if (result === false) {
        setSaveAck('Enregistrement impossible.');
        return;
      }
      setSaveAck('Entrée enregistrée.');
      setTimeout(() => {
        setSaveAck(null);
        onClose();
      }, 900);
    } catch {
      setSaveAck('Enregistrement impossible.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{editId ? 'Modifier la note' : 'Ajouter une note'}</Text>
          <Text style={styles.hint} testID="lifestyle-journal-note-day-hint">
            Journée : {localDate}
          </Text>
          <MasterpieceField
            key={`${localDate}:${editId ?? 'new'}:${initialBody}`}
            nativeInputRef={inputRef}
            defaultValue={initialBody}
            onChangeText={(t) => {
              setBody(t);
              draftRef.current = t;
            }}
            onEndEditing={(e) => {
              captureNative(e.nativeEvent.text);
            }}
            onBlur={(e) => {
              captureNative((e.nativeEvent as { text?: string }).text);
            }}
            placeholder="Ce qui s'est passé…"
            testID="lifestyle-journal-body"
            multiline
            blurOnSubmit
            returnKeyType="done"
            onSubmitEditing={(e) => {
              void persistDraft(e.nativeEvent.text);
            }}
            style={{ minHeight: 120, textAlignVertical: 'top' }}
          />
          <View style={styles.actions}>
            <Button
              label="Enregistrer"
              testID="lifestyle-journal-save"
              disabled={busy}
              onPress={() => {
                const run = async () => {
                  inputRef.current?.blur();
                  await new Promise((r) => setTimeout(r, 450));
                  await persistDraft();
                };
                void run();
              }}
            />
            <Button label="Fermer" variant="ghost" onPress={onClose} disabled={busy} />
            {saveAck ? (
              <Text style={styles.hint} testID="lifestyle-journal-save-ack">
                {saveAck}
              </Text>
            ) : null}
            {editId && onDelete ? (
              <Button label="Supprimer" variant="secondary" disabled={busy} onPress={() => void onDelete()} />
            ) : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}