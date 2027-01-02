/** The same things in any order, each with its original place. */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): (readonly [T, number])[] {
  const out = list.map((item, i) => [item, i] as const);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
