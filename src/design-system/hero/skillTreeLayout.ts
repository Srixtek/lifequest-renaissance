/** Disposition déterministe : 1 / 2 / 3 / 4-5 / 6 (six nœuds par classe). */
export function pyramidRows<T>(nodes: T[]): T[][] {
  if (nodes.length < 6) {
    const rows: T[][] = [];
    for (let i = 0; i < nodes.length; i += 2) rows.push(nodes.slice(i, i + 2));
    return rows;
  }
  return [[nodes[0]], [nodes[1]], [nodes[2]], [nodes[3], nodes[4]], [nodes[5]]];
}