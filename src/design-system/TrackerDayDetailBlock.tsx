import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Body } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import {
  loadTrackerDayDetail,
  type TrackerDayDetailCategory,
  type TrackerDayDetailLine,
} from '@/src/domain/services/trackerDayDetailService';

type Props = {
  category: TrackerDayDetailCategory;
  localDate: string;
  timeZone?: string;
  dayStartHour?: number;
  refreshToken?: number | string;
  title?: string;
};

export function TrackerDayDetailBlock({
  category,
  localDate,
  timeZone,
  dayStartHour,
  refreshToken,
  title = 'Jour sélectionné',
}: Props) {
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.label, color: colors.gold, marginTop: spacing.sm, marginBottom: spacing.xs },
    line: { marginTop: spacing.xs },
    primary: { ...typography.body, color: colors.ink },
    secondary: { ...typography.caption, color: colors.muted, marginTop: 2 },
    struck: { textDecorationLine: 'line-through' as const, opacity: 0.65 },
    err: { ...typography.caption, color: colors.ember, marginTop: spacing.xs },
  }));

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [lines, setLines] = useState<TrackerDayDetailLine[]>([]);
  const [emptyLabel, setEmptyLabel] = useState('');
  const genRef = useRef(0);

  useEffect(() => {
    const gen = ++genRef.current;
    setStatus('loading');
    void loadTrackerDayDetail(category, localDate, { timeZone, dayStartHour })
      .then((detail) => {
        if (gen !== genRef.current) return;
        setLines(detail.lines);
        setEmptyLabel(detail.emptyLabel);
        setStatus('ready');
      })
      .catch(() => {
        if (gen !== genRef.current) return;
        setStatus('error');
      });
  }, [category, localDate, timeZone, dayStartHour, refreshToken]);

  return (
    <View>
      <Text style={styles.title}>
        {title} · {localDate}
      </Text>
      {status === 'loading' ? <Body muted>Chargement…</Body> : null}
      {status === 'error' ? <Text style={styles.err}>Impossible de charger ce jour.</Text> : null}
      {status === 'ready' && lines.length === 0 ? <Body muted>{emptyLabel}</Body> : null}
      {status === 'ready'
        ? lines.map((l) => (
            <View key={l.id} style={styles.line}>
              <Text style={[styles.primary, l.struck && styles.struck]}>{l.primary}</Text>
              {l.secondary ? <Text style={styles.secondary}>{l.secondary}</Text> : null}
            </View>
          ))
        : null}
    </View>
  );
}