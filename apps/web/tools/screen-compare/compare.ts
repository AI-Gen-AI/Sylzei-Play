type Pixels = {width: number; height: number; data: Uint8ClampedArray};
type Diff = {kind: "size"} | {kind: "equal"} | {kind: "changed"; count: number; mask: Uint8ClampedArray};
type Pair = {name: string; kind: "paired" | "missing" | "added"};

export function pairScreens(approved: readonly string[], candidate: readonly string[]): Pair[] {
  const approvalSet = new Set(approved), candidateSet = new Set(candidate);
  return [...new Set([...approved, ...candidate])].sort().map(name => ({
    name, kind: !approvalSet.has(name) ? "added" : !candidateSet.has(name) ? "missing" : "paired",
  }));
}

export function comparePixels(approved: Pixels, candidate: Pixels): Diff {
  if (approved.width !== candidate.width || approved.height !== candidate.height) return {kind: "size"};
  const length = approved.width * approved.height * 4;
  if (approved.data.length !== length || candidate.data.length !== length) throw new RangeError("Búfer RGBA incompleto");
  let mask: Uint8ClampedArray | undefined, count = 0;
  for (let i = 0; i < length; i += 4) {
    if (approved.data[i] === candidate.data[i] && approved.data[i+1] === candidate.data[i+1] &&
        approved.data[i+2] === candidate.data[i+2] && approved.data[i+3] === candidate.data[i+3]) continue;
    mask ??= candidate.data.slice();
    mask[i]=255; mask[i+1]=0; mask[i+2]=122; mask[i+3]=255;
    count++;
  }
  return mask ? {kind: "changed", count, mask} : {kind: "equal"};
}
