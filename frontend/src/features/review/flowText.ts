const LONG_LINE = 45;

/** The PDF breaks lines in the middle of sentences. Join those for reading; lists and tables stay. */
export function flowText(text: string): string {
  return text.split("\n").reduce((out, line) => {
    const last = out.slice(out.lastIndexOf("\n") + 1).trimEnd();
    const wrapped = last.length >= LONG_LINE || /^[a-z]/.test(line);
    const own = !line.trim() || !last || /[.:;|]$/.test(last) || /^\s*(\d+[.)]|[a-z][.)]|[-•|])\s/.test(line) || line.includes("|");
    return own || !wrapped ? `${out}\n${line}` : `${out.trimEnd()} ${line.trimStart()}`;
  });
}
