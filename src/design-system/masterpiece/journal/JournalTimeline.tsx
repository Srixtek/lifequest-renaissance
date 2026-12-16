import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Footprints,
  Star,
  Target,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';
import type { JournalTimelineEvent } from '@/src/domain/services/journalDayAggregateService';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

function iconForKind(kind: JournalTimelineEvent['kind']): LucideIcon {
  switch (kind) {
    case 'note':
      return BookOpen;
    case 'tracker':
      return Footprints;
    case 'mission':
      return Target;
    case 'routine':
      return ClipboardList;
    case 'achievement':
      return CheckCircle2;
    case 'points':
    case 'correction':
      return Star;
    default:
      return Timer;
  }
}

function formatTime(at?: string): string {
  if (!at) return '';
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

type Props = {
  events: JournalTimelineEvent[];
  testID?: string;
};

export function JournalTimeline({ events, testID = 'journal-timeline' }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    wrap: {
      marginTop: spacing.sm,
      marginLeft: spacing.xs,
      paddingLeft: spacing.md,
      borderLeftWidth: 2,
      borderLeftColor: semantic.accent.interactive,
    },
    row: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: semantic.border.subtle,
    },
    time: { ...typography.caption, color: semantic.text.secondary, width: 44 },
    iconBox: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: semantic.surface.inset,
    },
    body: { flex: 1 },
    title: { ...typography.body, color: semantic.text.primary, fontWeight: '600' },
    sub: { ...typography.caption, color: semantic.text.secondary, marginTop: 2 },
    stars: { ...typography.caption, color: semantic.accent.reward, fontWeight: '700', marginTop: 2 },
    detail: { ...typography.caption, color: semantic.text.secondary, marginTop: spacing.xs },
  }));

  const [openId, setOpenId] = useState<string | null>(null);

  if (events.length === 0) {
    return (
      <Text style={styles.sub} testID={testID}>
        Aucun événement pour cette journée.
      </Text>
    );
  }

  return (
    <View testID={testID} style={styles.wrap}>
      {events.map((e) => {
        const Icon = iconForKind(e.kind);
        const open = openId === e.id;
        return (
          <Pressable
            key={e.id}
            style={styles.row}
            accessibilityRole="button"
            testID={e.kind === 'note' && e.subtitle ? 'lifestyle-journal-timeline-note' : undefined}
            accessibilityLabel={
              e.kind === 'note' && e.subtitle ? `Note, ${e.subtitle}` : `${e.title}${e.subtitle ? `, ${e.subtitle}` : ''}`
            }
            onPress={() => setOpenId(open ? null : e.id)}
          >
            <Text style={styles.time}>{formatTime(e.at)}</Text>
            <View style={styles.iconBox}>
              <Icon size={16} color={semantic.accent.interactive} />
            </View>
            <View style={styles.body}>
              <Text style={styles.title}>{e.title}</Text>
              {e.subtitle ? <Text style={styles.sub}>{e.subtitle}</Text> : null}
              {e.stars ? <Text style={styles.stars}>+{e.stars} ★</Text> : null}
              {open && e.related.length > 0 ? (
                <Text style={styles.detail}>{e.related.join(' · ')}</Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}