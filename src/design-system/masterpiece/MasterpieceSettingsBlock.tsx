import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react-native';
import { MasterpieceCard } from './MasterpieceCard';
import { MasterpieceSectionHeader } from './MasterpieceSectionHeader';

type Props = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  children: ReactNode;
};

/** Section Paramètres Lifestyle — en-tête DS + carte surface. */
export function MasterpieceSettingsBlock({ title, subtitle, icon, children }: Props) {
  return (
    <>
      <MasterpieceSectionHeader title={title} subtitle={subtitle} icon={icon} />
      <MasterpieceCard style={{ marginBottom: 0 }}>{children}</MasterpieceCard>
    </>
  );
}