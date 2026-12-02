import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { HeroSkillTreeGrid } from './HeroSkillTreeGrid';
import { CompactScreenHeader } from '../ux/CompactScreenHeader';
import { spacing, typography, useThemedStyles } from '../theme';
import type { ClassId } from '../../domain/models/types';
import type { HeroSkillBoard } from '../../domain/services/heroSkillService';
import { ULTIMATE_LABEL, heroSkillNextPointAtLevel } from '../../data/content/heroSkillTree';

type Props = {
  classId: ClassId;
  board: HeroSkillBoard | null;
  busy: boolean;
  onUnlock: (nodeId: string) => Promise<boolean>;
  onConfirmUnlock: (nodeId: string | null) => void;
  pendingUnlock: string | null;
};

export function HeroCompetencesPanel({
  classId,
  board,
  busy,
  onUnlock,
  onConfirmUnlock,
  pendingUnlock,
}: Props) {
  const styles = useThemedStyles((colors) => ({
    section: { ...typography.label, color: colors.gold, marginTop: spacing.md, marginBottom: spacing.sm },
    points: { ...typography.caption, color: colors.copper, marginBottom: spacing.sm },
    nodeTitle: { ...typography.subtitle, fontSize: 14, color: colors.ink },
    nodeDesc: { ...typography.caption, color: colors.muted, marginTop: 2 },
    badge: { ...typography.caption, fontWeight: '700', color: colors.muted, marginTop: 4 },
    meta: { ...typography.caption, color: colors.muted, marginTop: spacing.sm },
    confirmBox: { marginTop: spacing.sm, padding: spacing.sm, borderWidth: 1, borderColor: colors.gold, borderRadius: 8 },
  }));

  const [msg, setMsg] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);

  const handleUnlock = useCallback(
    async (nodeId: string) => {
      setMsg(null);
      return onUnlock(nodeId);
    },
    [onUnlock],
  );

  const pendingNode = pendingUnlock && board ? board.nodes.find((n) => n.id === pendingUnlock) : null;
  const inspectNode = inspectId && board ? board.nodes.find((n) => n.id === inspectId) : null;

  return (
    <View>
      <CompactScreenHeader title="Compétences" subtitle="Arbre de classe — 6 nœuds par voie" />
      <FantasyPanel>
        {board ? (
          <>
            <Text style={styles.points}>
              Points {board.pointsSpent}/{board.pointsBudget} · disponibles {board.pointsAvailable}
            </Text>
            {board.pointsAvailable <= 0 && heroSkillNextPointAtLevel(board.level) != null ? (
              <Text style={styles.meta}>
                Prochain point de compétence : niveau héros {heroSkillNextPointAtLevel(board.level)}
              </Text>
            ) : null}
          </>
        ) : (
          <Body muted>Chargement de l’arbre…</Body>
        )}
        {board?.ultimateUnlocked ? (
          <Text style={styles.badge}>Ultime : {ULTIMATE_LABEL[classId]} débloqué</Text>
        ) : (
          <Text style={styles.badge}>Ultime : {ULTIMATE_LABEL[classId]} (verrouillé)</Text>
        )}
        {board ? (
          <HeroSkillTreeGrid
            board={board}
            onSelect={(nodeId) => {
              const node = board.nodes.find((n) => n.id === nodeId);
              if (!node) return;
              setInspectId(null);
              if (node.state === 'available') onConfirmUnlock(nodeId);
              else setInspectId(nodeId);
            }}
          />
        ) : null}
        {inspectNode && board && !pendingNode ? (
          <View style={styles.confirmBox}>
            <Text style={styles.nodeTitle}>{inspectNode.name}</Text>
            <Text style={styles.nodeDesc}>{inspectNode.description}</Text>
            <Text style={styles.badge}>
              {inspectNode.state === 'acquired'
                ? 'Acquis'
                : inspectNode.state === 'locked'
                  ? (() => {
                      const reqsMet = inspectNode.requires.every(
                        (id) => board.nodes.find((n) => n.id === id)?.state === 'acquired',
                      );
                      const needPoints = board.pointsAvailable < inspectNode.cost;
                      if (reqsMet && needPoints) return 'Verrouillé — points insuffisants';
                      if (!reqsMet) return 'Verrouillé — prérequis manquants';
                      return 'Verrouillé';
                    })()
                  : 'Disponible'}
            </Text>
            {inspectNode.state !== 'acquired' ? (
              <Text style={styles.nodeDesc}>
                Coût : {inspectNode.cost} pt{inspectNode.cost > 1 ? 's' : ''} · effet décrit ci-dessus
              </Text>
            ) : null}
            <Button label="Fermer" variant="ghost" compact onPress={() => setInspectId(null)} />
          </View>
        ) : null}
        {pendingNode ? (
          <View style={styles.confirmBox}>
            <Text style={styles.nodeTitle}>Débloquer « {pendingNode.name} » ?</Text>
            <Text style={styles.nodeDesc}>{pendingNode.description}</Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <Button
                label="Confirmer"
                compact
                disabled={busy}
                onPress={() => {
                  void handleUnlock(pendingNode.id).then((ok) => {
                    if (ok) onConfirmUnlock(null);
                  });
                }}
              />
              <Button label="Annuler" variant="ghost" compact disabled={busy} onPress={() => onConfirmUnlock(null)} />
            </View>
          </View>
        ) : null}
        {msg ? <Text style={styles.meta}>{msg}</Text> : null}
      </FantasyPanel>

    </View>
  );
}