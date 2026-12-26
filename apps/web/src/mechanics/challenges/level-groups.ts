export function buildLevelGroups(total: number, current: number) {
  if (!Number.isInteger(total) || total < 1 || total > 100) throw new RangeError("challenge-levels.total");
  if (!Number.isInteger(current) || current < 1 || current > total) throw new RangeError("challenge-levels.current");
  const perGroup = 10;
  const groups = Array.from({ length: Math.ceil(total / perGroup) }, (_, index) => {
    const first = index * perGroup + 1, last = Math.min(total, (index + 1) * perGroup);
    return {
      number: index + 1, first, last,
      levels: Array.from({ length: last - first + 1 }, (_, i) => ({
        number: first + i, special: (first + i) % perGroup === 0, current: first + i === current,
      })),
    };
  });
  return { currentGroup: Math.ceil(current / perGroup), groups };
}
