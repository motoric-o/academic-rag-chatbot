/** Three ways to arrange the same 110 sheets. Each lens states what it shows in one sentence. */

import { CODE_TO_CLASS, QTYPE_LABEL, QTYPE_ORDER, W4, markOf, type W4Question } from "../../data/week4";

export type Lens = "type" | "cause" | "hard";

export interface Row {
  key: string;
  label: string;
  questions: W4Question[];
}

export const LENSES: { value: Lens; label: string }[] = [
  { value: "type", label: "Jenis soal" },
  { value: "cause", label: "Salahnya di mana" },
  { value: "hard", label: "Soal tersulit" },
];

const CAUSES = {
  right: "Dijawab benar",
  search: "Bagian bukunya tidak ditemukan",
  partial: "Bagiannya ketemu, jawabannya belum lengkap",
  denied: "Bagiannya ketemu, model bilang tidak ada",
  wrong: "Bagiannya ketemu, jawabannya salah",
  invented: "Tidak ada di buku, model mengarang",
  form: "Cara menulis jawabannya tidak sesuai aturan",
} as const;
export type Cause = keyof typeof CAUSES;

/** Where one answer went wrong: while searching the book, or while the model was answering. */
export function causeOf(q: W4Question, system: string): Cause {
  if (markOf(q, system) === "benar") return "right";
  if (q.answerable && q.evidence === false) return "search";
  switch (CODE_TO_CLASS[q.systems[system].c]) {
    case "partial": return "partial";
    case "over_abstention": return "denied";
    case "noncontract_abstention": return q.answerable ? "denied" : "form";
    case "false_answer": return "invented";
    case "incorrect": return "wrong";
    default: return "form";
  }
}

const group = (keys: readonly string[], label: (k: string) => string, of: (q: W4Question) => string): Row[] =>
  keys.map((key) => ({ key, label: label(key), questions: W4.questions.filter((q) => of(q) === key) }))
    .filter((row) => row.questions.length);

/** `rivals`: one version of every model, used to tell hard questions from easy ones. */
export function arrange(lens: Lens, system: string, rivals: string[]): { rows: Row[]; finding: string } {
  if (lens === "cause") {
    const rows = group(Object.keys(CAUSES), (k) => CAUSES[k as Cause], (q) => causeOf(q, system));
    const inBook = W4.questions.filter((q) => q.answerable);
    const found = inBook.filter((q) => q.evidence).length;
    const missed = rows.find((r) => r.key === "search")?.questions.length ?? 0;
    const wrong = W4.questions.length - (rows.find((r) => r.key === "right")?.questions.length ?? 0);
    return {
      rows,
      finding: `Bagian buku yang tepat ditemukan untuk ${found} dari ${inBook.length} soal. ${
        wrong ? `Dari ${wrong} jawaban yang belum benar, ${wrong - missed} terjadi saat model menjawab, bukan saat mencari.` : ""}`,
    };
  }
  if (lens === "hard") {
    const right = (q: W4Question) => rivals.filter((key) => markOf(q, key) === "benar").length;
    const rows = group(
      rivals.map((_, i) => String(rivals.length - i)).concat("0"),
      (k) => (k === "0" ? "Tidak ada model yang benar" : Number(k) === rivals.length ? `Semua ${k} model benar` : `${k} model benar`),
      (q) => String(right(q)),
    );
    const none = rows.find((r) => r.key === "0")?.questions.length ?? 0;
    const all = rows.find((r) => r.key === String(rivals.length))?.questions.length ?? 0;
    return {
      rows,
      finding: `${none} soal tidak bisa dijawab benar oleh satu model pun, dan hanya ${all} yang dijawab benar oleh semuanya.`,
    };
  }
  const rows = group(QTYPE_ORDER, (k) => QTYPE_LABEL[k], (q) => q.type);
  const share = (r: Row) => r.questions.filter((q) => markOf(q, system) === "benar").length / r.questions.length;
  const weakest = rows.reduce((low, r) => (share(r) < share(low) ? r : low));
  return { rows, finding: `Paling lemah di ${weakest.label.toLowerCase()}: ${Math.round(share(weakest) * 100)}% dijawab benar.` };
}
