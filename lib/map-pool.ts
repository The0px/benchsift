/**
 * Applique `task` à chaque élément, au plus `limit` à la fois, et rend les résultats dans l'ordre des éléments.
 * Une place libérée est reprise aussitôt : une requête lente ne retient pas les autres, comme le ferait un envoi par lots.
 * Une tâche qui échoue donne `null`.
 * @param onDone -> appelé après chaque tâche avec le nombre de tâches finies
 */
export async function mapPool<Item, Result>(
  items: readonly Item[],
  limit: number,
  task: (item: Item, index: number) => Promise<Result>,
  onDone?: (done: number) => void,
): Promise<Array<Result | null>> {
  const results = new Array<Result | null>(items.length).fill(null);
  let next = 0;
  let done = 0;
  const work = async () => {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = await task(items[index], index);
      } catch {
        results[index] = null;
      }
      onDone?.(++done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, limit), items.length) }, work));
  return results;
}
