/** A line-by-line comparison for the version history. */
export interface DiffLine { type: "same" | "add" | "del"; text: string }

export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n"), b = after.split("\n");
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const x = a.slice(start, a.length - end), y = b.slice(start, b.length - end);
  const line = (type: DiffLine["type"]) => (text: string): DiffLine => ({ type, text });
  const middle: DiffLine[] = [];
  if (x.length * y.length > 4_000_000) middle.push(...x.map(line("del")), ...y.map(line("add"))); // too long to line up
  else {
    const w = y.length + 1;
    const lcs = new Uint32Array((x.length + 1) * w);
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
      lcs[i * w + j] = x[i] === y[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
    let i = 0, j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) { middle.push({ type: "same", text: x[i] }); i++; j++; }
      else if (i < x.length && (j === y.length || lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) middle.push({ type: "del", text: x[i++] });
      else middle.push({ type: "add", text: y[j++] });
    }
  }
  return [...a.slice(0, start).map(line("same")), ...middle, ...a.slice(a.length - end).map(line("same"))];
}

/** Only the changes, with two lines around each. Null marks a gap. */
export function changesOnly(lines: DiffLine[], around = 2): (DiffLine | null)[] {
  const keep = lines.map((_, i) => lines.slice(Math.max(0, i - around), i + around + 1).some((l) => l.type !== "same"));
  const out: (DiffLine | null)[] = [];
  lines.forEach((l, i) => {
    if (keep[i]) out.push(l);
    else if (out.length && out.at(-1) !== null && keep.indexOf(true, i) !== -1) out.push(null);
  });
  return out;
}
