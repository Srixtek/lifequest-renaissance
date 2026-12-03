import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from './theme';
import type { KingdomZone } from './KingdomScene';
import { ProgressBar } from './ProgressBar';
import { BuildingSceneArt } from './art/BuildingSceneArt';
import type { EloriaIconId } from './gameIconRegistry';
import { BUILDING_MAX_LEVEL, KINGDOM_BUILDINGS, type KingdomBuildingId } from '../data/content/kingdomBuildings';
import { previewForgeDamageBonus } from '../domain/combat/combatEngine';

const ZONES: { id: KingdomZone; label: string; hint: string; icon: EloriaIconId }[] = [
  { id: 'bastion', label: 'Bastion', hint: 'Cœur du royaume', icon: 'zone_bastion' },
  { id: 'forge', label: 'Forge', hint: 'Équipement et potions', icon: 'zone_forge' },
  { id: 'remparts', label: 'Remparts', hint: 'Défense passive', icon: 'zone_remparts' },
  { id: 'training', label: 'Entraînement', hint: 'Combat sans or', icon: 'zone_training' },
];

type Props = {
  rempartsLevel: number;
  trainingLevel: number;
  bastionLevel?: number;
  forgeBuildingLevel?: number;
  campaignZone?: string;
  /** Étapes réellement terminées (cleared), pas seulement le curseur de déverrouillage. */
  campaignCleared?: number;
  campaignTotal?: number;
  onZone: (zone: KingdomZone) => void;
  onCampaign: () => void;
};

export function KingdomZoneGrid({
  rempartsLevel,
  trainingLevel,
  bastionLevel = 0,
  forgeBuildingLevel = 0,
  campaignZone,
  campaignCleared = 0,
  campaignTotal = 1,
  onZone,
  onCampaign,
}: Props) {
  const styles = useThemedStyles((colors) => ({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    cell: {
      width: '48%',
      minHeight: 148,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      padding: spacing.xs,
      overflow: 'hidden',
    },
    artWrap: { marginBottom: spacing.xs, alignItems: 'center' },
    label: { ...typography.subtitle, color: colors.ink, fontWeight: '700' },
    hint: { ...typography.caption, color: colors.muted, marginTop: 2 },
    level: { ...typography.caption, color: colors.gold, marginTop: 2, fontWeight: '700' },
    levelBadge: {
      position: 'absolute',
      top: 6,
      right: 6,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.goldDim,
      paddingHorizontal: 6,
      paddingVertical: 2,
      backgroundColor: 'rgba(7,15,14,0.82)',
    },
    levelBadgeText: { ...typography.caption, color: colors.goldBright, fontWeight: '800', fontSize: 10 },
    campaign: {
      marginTop: spacing.sm,
      marginBottom: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.goldDim,
      backgroundColor: colors.cardHighlight,
      padding: spacing.sm,
    },
    campaignRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    campaignTitle: { ...typography.subtitle, color: colors.gold, fontWeight: '700', flex: 1 },
    campaignMeta: { ...typography.caption, color: colors.muted, marginTop: 2 },
  }));

  const levelFor = (id: KingdomZone) => {
    if (id === 'remparts') return rempartsLevel;
    if (id === 'training') return trainingLevel;
    if (id === 'bastion') return bastionLevel;
    if (id === 'forge') return forgeBuildingLevel;
    return null;
  };

  const bonusFor = (id: KingdomZone): string | null => {
    const lv = levelFor(id);
    if (lv == null) return null;
    if (id === 'forge') return `+${previewForgeDamageBonus(lv)} dégâts (niv. ${lv})`;
    if (id === 'bastion' || id === 'remparts' || id === 'training') {
      return KINGDOM_BUILDINGS[id].effectSummary(lv);
    }
    return null;
  };

  const campaignProgress = campaignTotal > 0 ? Math.min(1, campaignCleared / campaignTotal) : 0;

  return (
    <View accessibilityRole="menu">
      <Pressable
        style={({ pressed }) => [styles.campaign, pressed && { opacity: 0.9 }]}
        onPress={onCampaign}
        accessibilityRole="button"
        accessibilityLabel={`Campagne — ${campaignZone?.trim() ? campaignZone : "Forêt d'Eloria"}`}
      >
        <View style={styles.campaignRow}>
          <BuildingSceneArt buildingId="bastion" level={bastionLevel} width={44} height={32} variant="card" />
          <Text style={styles.campaignTitle}>
            Campagne — {campaignZone?.trim() ? campaignZone : "Forêt d'Eloria"}
          </Text>
        </View>
        <Text style={styles.campaignMeta}>
          {campaignZone ?? 'Royaume'} · {campaignCleared} étape{campaignCleared !== 1 ? 's' : ''}{' '}
          terminée{campaignCleared !== 1 ? 's' : ''} / {campaignTotal}
        </Text>
        <ProgressBar progress={campaignProgress} label="Progression campagne" />
      </Pressable>
      <View style={styles.grid}>
        {ZONES.map((z) => (
          <Pressable
            key={z.id}
            style={({ pressed }) => [styles.cell, pressed && { opacity: 0.85 }]}
            onPress={() => onZone(z.id)}
            accessibilityRole="button"
            accessibilityLabel={`${z.label} — ${z.hint}`}
          >
            {(() => {
              const lv = levelFor(z.id) ?? 0;
              const progress = BUILDING_MAX_LEVEL > 0 ? Math.min(1, lv / BUILDING_MAX_LEVEL) : 0;
              return (
                <>
                  <View style={styles.artWrap}>
                    <BuildingSceneArt buildingId={z.id as KingdomBuildingId} level={lv} width={156} height={88} variant="card" />
                  </View>
                  <View style={styles.levelBadge}>
                    <Text style={styles.levelBadgeText}>
                      {lv}/{BUILDING_MAX_LEVEL}
                    </Text>
                  </View>
                  <Text style={styles.label}>{z.label}</Text>
                  <Text style={styles.hint}>{z.hint}</Text>
                  <ProgressBar progress={progress} label={`Niveau ${lv} sur ${BUILDING_MAX_LEVEL}`} height={6} />
                  {bonusFor(z.id) ? <Text style={styles.level}>{bonusFor(z.id)}</Text> : null}
                </>
              );
            })()}
          </Pressable>
        ))}
      </View>
    </View>
  );
}