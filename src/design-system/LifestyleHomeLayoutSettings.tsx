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

  const SHORTCUT_OPTIONS = [
    { id: 'objectives', label: 'Objectifs' },
    { id: 'habits', label: 'Habitudes' },
    { id: 'journal', label: 'Journal' },
    { id: 'stats', label: 'Bilan' },
    { id: 'challenges', label: 'Chronos' },
    { id: 'routines', label: 'Routines' },
    { id: 'breathing', label: 'Respiration' },
  ];

  const toggleShortcut = (id: string) => {
    const set = new Set(layout.shortcutIds);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    void persist({ ...layout, shortcutIds: [...set] });
  };

  const setDetail = (detailLevel: 'compact' | 'detailed') => {
    void persist({ ...layout, detailLevel });
  };

  const preview = layout.sectionOrder
    .filter((id) => !layout.hiddenSections.includes(id))
    .map((id) => HOME_SECTION_LABELS[id])
    .join(' → ');

  return (
    <View>
      <Body muted>Ordre des sections Accueil, affichage et raccourcis favoris. Les chronos actifs restent visibles.</Body>
      <Body muted testID="lifestyle-home-layout-preview">
        Aperçu : {preview || '—'} ({layout.detailLevel === 'compact' ? 'compact' : 'détaillé'})
      </Body>
      <View style={{ flexDirection: 'row', gap: spacing.xs, marginVertical: spacing.sm }}>
        <Pressable accessibilityRole="button" style={s.btn} onPress={() => setDetail('compact')}>
          <Text style={s.btnText}>{layout.detailLevel === 'compact' ? '● ' : ''}Compact</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.btn} onPress={() => setDetail('detailed')}>
          <Text style={s.btnText}>{layout.detailLevel === 'detailed' ? '● ' : ''}Détaillé</Text>
        </Pressable>
      </View>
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
      <Text style={s.label}>Raccourcis favoris</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
        {SHORTCUT_OPTIONS.map((opt) => (
          <Pressable
            key={opt.id}
            accessibilityRole="button"
            style={[s.btn, !layout.shortcutIds.includes(opt.id) && s.hidden]}
            onPress={() => toggleShortcut(opt.id)}
          >
            <Text style={s.btnText}>{layout.shortcutIds.includes(opt.id) ? '✓ ' : ''}{opt.label}</Text>
          </Pressable>
        ))}
      </View>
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