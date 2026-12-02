import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { Body } from './ui';
import { FantasyPanel } from './FantasyPanel';
import { spacing, typography, useThemedStyles } from './theme';

type Props = {
  title: string;
  intro: string;
  children: ReactNode;
  accent?: boolean;
  msg?: string | null;
};

/** Enveloppe commune chronos vie réelle (titre + intro + contenu). */
export function ChronoPanelShell({ title, intro, children, accent, msg }: Props) {
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
    msg: { ...typography.caption, color: colors.ember, marginTop: spacing.xs },
  }));

  return (
    <FantasyPanel accent={accent}>
      <Text style={styles.title}>{title}</Text>
      <Body muted>{intro}</Body>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      {children}
    </FantasyPanel>
  );
}