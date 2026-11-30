import { Text, View } from 'react-native';
import { Body } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { spacing, typography, useThemedStyles } from '../theme';
import { CLASSES } from '../../data/content/classes';
import type { ClassId } from '../../domain/models/types';
import type { KingdomCombatBonuses } from '../../data/content/kingdomBuildings';

type Props = {
  classId: ClassId;
  bonuses: KingdomCombatBonuses | null;
};

const CLASS_TRAITS: Record<ClassId, string[]> = {
  rodeur: ['Frappe rapide en combat (action Attaque).', 'Bonus narration : exploration et patience.'],
  gardien: ['Tenue défensive — action Défendre renforcée.', 'Bonus narration : protection du quotidien.'],
  sage: ['Concentration — repos et régénération en combat.', 'Bonus narration : observation et respiration.'],
  artisan: ['Forge et bâtiments — effets du niveau Forge en bastion.', 'Bonus narration : construction progressive.'],
};

export function HeroCompetencesPanel({ classId, bonuses }: Props) {
  const styles = useThemedStyles((colors) => ({
    section: { ...typography.label, color: colors.gold, marginTop: spacing.md, marginBottom: spacing.sm },
    line: { ...typography.caption, color: colors.ink, marginTop: spacing.xs, fontSize: 14 },
    meta: { ...typography.caption, color: colors.muted, marginTop: 2 },
  }));

  const classDef = CLASSES.find((c) => c.id === classId);
  const traits = CLASS_TRAITS[classId] ?? [];

  return (
    <View>
      <FantasyPanel>
        <Text style={styles.section}>Classe — {classDef?.name ?? classId}</Text>
        <Body>{classDef?.blurb}</Body>
        {traits.map((t) => (
          <Text key={t} style={styles.line}>
            · {t}
          </Text>
        ))}
        <Text style={styles.meta}>Pas de compétences fictives : seules les actions de combat existantes s&apos;appliquent.</Text>
      </FantasyPanel>

      {bonuses ? (
        <FantasyPanel style={{ marginTop: spacing.sm }}>
          <Text style={styles.section}>Bonus bastion (réel)</Text>
          <Text style={styles.line}>Forge niv. {bonuses.forgeLevel} — artisanat et dégâts de forge.</Text>
          <Text style={styles.line}>Remparts niv. {bonuses.rempartsLevel} — réduction passive.</Text>
          <Text style={styles.line}>Entraînement niv. {bonuses.trainingLevel} — précision des actions.</Text>
          <Text style={styles.line}>Bastion niv. {bonuses.bastionLevel} — PV supplémentaires en mêlée.</Text>
        </FantasyPanel>
      ) : (
        <FantasyPanel style={{ marginTop: spacing.sm }}>
          <Body muted>Ouvre le Royaume pour construire des bâtiments et débloquer des bonus de combat.</Body>
        </FantasyPanel>
      )}
    </View>
  );
}