import { ResourceBar } from './ResourceBar';
import { useAppStore } from '@/src/state/appStore';

/** En-tête compact or + éclats, partagé sur les onglets vie réelle. */
export function SharedWalletHeader() {
  const gold = useAppStore((s) => s.goldBalance);
  const shards = useAppStore((s) => s.shardBalance);
  return (
    <ResourceBar
      items={[
        { id: 'gold', label: 'Or', value: gold, accent: 'gold' },
        { id: 'shards', label: 'Éclats', value: shards, accent: 'shard' },
      ]}
    />
  );
}