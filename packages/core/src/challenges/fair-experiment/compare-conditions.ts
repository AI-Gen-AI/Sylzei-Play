export interface ExperimentCondition {
  readonly id: string;
  readonly options: readonly string[];
}
export type ExperimentSettings = Readonly<Record<string, string>>;
export type ConditionComparison =
  | Readonly<{ kind: "unchanged"; changed: readonly [] }>
  | Readonly<{ kind: "one-difference"; changed: readonly [string] }>
  | Readonly<{ kind: "confounded"; changed: readonly [string, string, ...string[]] }>;

/** Compares settings only. It does not model observations or infer an effect. */
export function compareConditions(
  conditions: readonly ExperimentCondition[],
  first: ExperimentSettings,
  second: ExperimentSettings,
): ConditionComparison {
  const ids = new Set<string>();
  const changed: string[] = [];
  if (!conditions.length) throw new RangeError("fair-experiment.conditions");
  for (const condition of conditions) {
    const { id, options } = condition;
    if (!id || ids.has(id) || options.length === 0 || options.some(value => !value) || new Set(options).size !== options.length) {
      throw new RangeError("fair-experiment.conditions");
    }
    ids.add(id);
    const a = first[id], b = second[id];
    if (!Object.hasOwn(first, id) || !Object.hasOwn(second, id) || a === undefined || b === undefined || !options.includes(a) || !options.includes(b)) {
      throw new RangeError("fair-experiment.settings");
    }
    if (a !== b) changed.push(id);
  }
  if ([...Object.keys(first), ...Object.keys(second)].some(id => !ids.has(id))) throw new RangeError("fair-experiment.settings");
  const [one, two, ...more] = changed;
  if (one === undefined) return { kind: "unchanged", changed: [] };
  if (two === undefined) return { kind: "one-difference", changed: [one] };
  return { kind: "confounded", changed: [one, two, ...more] };
}
