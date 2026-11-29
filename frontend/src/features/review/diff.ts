// Word/token-level LCS diff utility for comparing draft vs. reviewed corpus text.

export interface DiffSegment {
  type: "equal" | "removed" | "added";
  text: string;
}

function tokenize(text: string): string[] {
  return text.split(/(\s+)/).filter((tok) => tok.length > 0);
}

export function computeWordDiff(draftText: string, reviewedText: string): DiffSegment[] {
  if (draftText === reviewedText) {
    return draftText ? [{ type: "equal", text: draftText }] : [];
  }

  const a = tokenize(draftText);
  const b = tokenize(reviewedText);
  const n = a.length;
  const m = b.length;

  // Fallback for very large sections (> 2500 tokens) to keep UI snappy
  if (n * m > 2_500_000) {
    const out: DiffSegment[] = [];
    if (draftText) out.push({ type: "removed", text: draftText });
    if (reviewedText) out.push({ type: "added", text: reviewedText });
    return out;
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      raw.push({ type: "equal", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: "removed", text: a[i] });
      i++;
    } else {
      raw.push({ type: "added", text: b[j] });
      j++;
    }
  }
  while (i < n) {
    raw.push({ type: "removed", text: a[i++] });
  }
  while (j < m) {
    raw.push({ type: "added", text: b[j++] });
  }

  // Merge adjacent segments of the same type
  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    const last = merged[merged.length - 1];
    if (last && last.type === seg.type) {
      last.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}
