import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, Button } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import {
  DEFAULT_HOME_LAYOUT,
  HOME_SECTION_LABELS,
  loadHomeLayout,
  resetHomeLayout,
  saveHomeLayout,
  type HomeSectionId,
  type LifestyleHomeLayout,
} from '../domain/services/lifestyleHomeLayoutService';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { useMasterpieceThemedStyles } from './masterpiece/semanticTokens';

export function LifestyleHomeLayoutSettings() {
  const styles = useThemedStyles((colors) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    label: { ...typography.body, color: colors.ink, flex: 1 },
    actions: { flexDirection: 'row', gap: spacing.xs },
    btn: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.line,
      minHeight: 36,
      justifyContent: 'center',
    },
    btnText: { ...typography.caption, color: colors.ink, fontWeight: '700' },
    hidden: { opacity: 0.45 },
  }));
  const mpStyles = useMasterpieceThemedStyles((_colors, semantic) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: semantic.border.subtle,
    },
    label: { ...typography.body, color: semantic.text.primary, flex: 1 },
    actions: { flexDirection: 'row', gap: spacing.xs },
    btn: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      minHeight: 36,
      justifyContent: 'center',
      backgroundColor: semantic.surface.inset,
    },
    btnText: { ...typography.caption, color: semantic.text.primary, fontWeight: '700' },
    hidden: { opacity: 0.45 },
  }));
  const s = LIFESTYLE_PRODUCT ? mpStyles : styles;
  const [layout, setLayout] = useState<LifestyleHomeLayout>(DEFAULT_HOME_LAYOUT);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = await getDb();
    setLayout(await loadHomeLayout(db));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const persist = async (next: LifestyleHomeLayout) => {
    const db = await getDb();
    await saveHomeLayout(db, next);
    setLayout(next);
    setMsg('Disposition enregistrée.');
  };

  const move = (id: HomeSectionId, dir: -1 | 1) => {
    const order = [...layout.sectionOrder];
    const i = order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j]!, order[i]!];
    void persist({ ...layout, sectionOrder: order });
  };

  const toggleHidden = (id: HomeSectionId) => {
    const hidden = new Set(layout.hiddenSections);
    if (hidden.has(id)) hidden.delete(id);
    else hidden.add(id);
    void persist({ ...layout, hiddenSections: [...hidden] });
  };

  return (
    <View>
      <Body muted>Ordre des sections Accueil, affichage et raccourcis favoris.</Body>
      {layout.sectionOrder.map((id) => {
        const hidden = layout.hiddenSections.includes(id);
        return (
          <View key={id} style={[s.row, hidden && s.hidden]}>
            <Text style={s.label}>{HOME_SECTION_LABELS[id]}</Text>
            <View style={s.actions}>
              <Pressable accessibilityRole="button" style={s.btn} onPress={() => move(id, -1)}>
                <Text style={s.btnText}>▲</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={s.btn} onPress={() => move(id, 1)}>
                <Text style={s.btnText}>▼</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={s.btn} onPress={() => toggleHidden(id)}>
                <Text style={s.btnText}>{hidden ? 'Afficher' : 'Masquer'}</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
      <Button
        label="Restaurer la disposition par défaut"
        compact
        onPress={() => {
          void (async () => {
            const db = await getDb();
            setLayout(await resetHomeLayout(db));
            setMsg('Disposition par défaut restaurée.');
          })();
        }}
      />
      {msg ? <Body muted>{msg}</Body> : null}
    </View>
  );
}