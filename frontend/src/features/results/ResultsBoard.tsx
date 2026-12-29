/**
 * ResultsBoard: the 110 test questions as one field of small sheets.
 * Choosing a model refills the sheets, another lens carries the same sheets to
 * new groups, and a sheet opens into its question.
 * Every number comes from week4Results.json.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { loadSourceLocator, type SourceLocatorData } from "@/lib/sourceTrail";
import { cn } from "@/lib/utils";
import { Segmented } from "@/components/ui/segmented";
import { fly } from "./sheetFlight";
import { LENSES, arrange, type Lens } from "./boardLenses";
import { questionId } from "../../data/questionText";
import { MARK_LABEL, OUTCOME, QTYPE_LABEL, QTYPE_ORDER, VERSION_LABEL, W4, markOf, systemLabel, type Mark, type W4Question, type W4System } from "../../data/week4";
import type { AskSeed } from "./ResultsPage";


const versionOf = (s: W4System) => s.precision.split(" ")[0];
const familyOf = (s: W4System) => (s.provider === "local" ? systemLabel(s).replace(/ \S+$/, "") : systemLabel(s));
const whole = (v: number) => `${Math.round(v * 100)}%`;

interface Family { name: string; best: W4System; versions: W4System[] }

const FAMILIES: Family[] = Object.values(
  W4.systems.reduce<Record<string, Family>>((all, s) => {
    const name = familyOf(s);
    const family = (all[name] ??= { name, best: s, versions: [] });
    family.versions.push(s);
    if (s.strict.mean > family.best.strict.mean) family.best = s;
    return all;
  }, {}),
).sort((a, b) => b.best.strict.mean - a.best.strict.mean);

const ROWS = QTYPE_ORDER.map((type) => ({ type, questions: W4.questions.filter((q) => q.type === type) }))
  .filter((row) => row.questions.length);
const RIVALS = FAMILIES.map((f) => f.best.key);

const calm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Follows its target without overshoot and stops when it arrives. */
function RollingNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const gap = value - current.current;
      const next = calm() || Math.abs(gap) < 0.5 ? value : current.current + gap * (1 - Math.exp(-(now - last) / 95));
      last = now;
      current.current = next;
      setShown(Math.round(next));
      if (next !== value) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span aria-hidden className="tabular-nums">{shown}</span>;
}

export function ResultsBoard({ onAsk }: { onAsk?: (seed: AskSeed) => void }) {
  const [system, setSystem] = useState<W4System>(FAMILIES[0].best);
  const [openId, setOpenId] = useState<string | null>(null);
  const [lens, setLens] = useState<Lens>("type");
  const { rows, finding } = useMemo(() => arrange(lens, system.key, RIVALS), [lens, system]);
  const order = useMemo(() => rows.flatMap((row) => row.questions), [rows]);
  const [cursor, setCursor] = useState(order[0].qid);
  const field = useRef<HTMLDivElement>(null);
  const family = FAMILIES.find((f) => f.versions.includes(system))!;

  const totals = useMemo(() => {
    const t: Record<Mark, number> = { benar: 0, kurang: 0, salah: 0 };
    for (const q of W4.questions) t[markOf(q, system.key)] += 1;
    return t;
  }, [system]);

  const cell = (qid: string) => field.current?.querySelector<HTMLButtonElement>(`[data-qid="${qid}"]`);

  const regroup = (change: () => void) => {
    if (calm() || !field.current || typeof field.current.animate !== "function") change();
    else fly(field.current, () => flushSync(change));
  };
  const pick = (next: W4System) => (lens === "cause" ? regroup(() => setSystem(next)) : setSystem(next));

  const moveCursor = (e: React.KeyboardEvent) => {
    const r = rows.findIndex((row) => row.questions.some((q) => q.qid === cursor));
    const c = rows[r].questions.findIndex((q) => q.qid === cursor);
    const at = order.findIndex((q) => q.qid === cursor);
    const row = e.key === "ArrowDown" ? rows[r + 1] : e.key === "ArrowUp" ? rows[r - 1] : undefined;
    const next = e.key === "ArrowRight" ? order[at + 1]
      : e.key === "ArrowLeft" ? order[at - 1]
        : row?.questions[Math.min(c, row.questions.length - 1)];
    if (!next) return;
    e.preventDefault();
    setCursor(next.qid);
    cell(next.qid)?.focus();
  };

  const close = () => {
    if (openId) setCursor(openId);
    flushSync(() => setOpenId(null)); // the field is inert until this lands
    if (openId) cell(openId)?.focus({ preventScroll: true });
  };

  return (
    <div>
      <div className="results-stage">
        <div>
          <p className="font-editorial text-[clamp(1.6rem,2.4vw,2.1rem)] leading-[1.25] text-slate-900">
            <span className="sr-only" role="status">{totals.benar} dari 110 soal dijawab benar oleh {systemLabel(system)}</span>
            <span aria-hidden>
              <span className="block text-[clamp(5rem,9vw,7.5rem)] leading-[0.95] tracking-[-0.04em]"><RollingNumber value={totals.benar} /></span>
              dari 110 soal dijawab benar
            </span>
          </p>
          <p className="mt-2 text-[15px] text-slate-500">
            {system.provider === "local" ? "Berjalan di komputer sendiri." : "Berjalan lewat internet."}
          </p>

          <ul aria-label="Pilih model" className="mt-6 border-t border-[var(--edge)]">
            {FAMILIES.map((f) => {
              const active = f === family;
              const score = (active ? system : f.best).strict.mean;
              return (
                <li key={f.name} className="border-b border-[var(--edge)]">
                  <button type="button" aria-pressed={active} aria-label={`${f.name}, ${whole(score)} benar`}
                    onClick={() => { if (!active) pick(f.best); }} className="rank-row">
                    <span className="truncate">{f.name}</span>
                    <span aria-hidden className="rank-track"><span style={{ transform: `scaleX(${score})` }} /></span>
                    <span className="text-right tabular-nums">{whole(score)}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-1 text-[14px]">
            {family.versions.length > 1 ? (
              <>
                <span className="mr-2 text-slate-500">Versi</span>
                {family.versions.map((s) => (
                  <button key={s.key} type="button" aria-pressed={s === system} title={versionOf(s)}
                    onClick={() => pick(s)} className="version-button">
                    {VERSION_LABEL[versionOf(s)] ?? versionOf(s)}
                  </button>
                ))}
              </>
            ) : <span className="text-slate-500">Hanya ada satu versi yang diuji.</span>}
          </div>
        </div>

        <div className="min-w-0">
        <div className="mb-7" inert={!!openId}>
          <Segmented ariaLabel="Kelompokkan lembar" size="md" value={lens} options={LENSES}
            onChange={(next) => regroup(() => setLens(next))} />
          <p key={lens} className="results-finding font-editorial" aria-live="polite">{finding}</p>
        </div>
        <div ref={field} className="results-field" data-open={openId ? "" : undefined}>
          <div className="results-rows" inert={!!openId} onKeyDown={moveCursor}>
            {rows.map((row) => {
              const right = row.questions.filter((q) => markOf(q, system.key) === "benar").length;
              return (
                <div key={`${lens}-${row.key}`} role="group" aria-label={row.label} className="results-row">
                  <p>{row.label}</p>
                  <div className="results-cells">
                    {row.questions.map((q, i) => {
                      const mark = markOf(q, system.key);
                      return (
                        <button key={q.qid} type="button" data-qid={q.qid} data-mark={mark} className="sheet-cell"
                          tabIndex={q.qid === cursor ? 0 : -1} title={questionId(q.qid) ?? q.question}
                          aria-label={`${q.question} ${MARK_LABEL[mark]}`}
                          style={{ "--late": `${i * 9}ms` } as React.CSSProperties}
                          onClick={() => { setCursor(q.qid); setOpenId(q.qid); }} />
                      );
                    })}
                  </div>
                  <p className="tabular-nums">
                    {lens === "type" ? <>{right}<span className="text-slate-500"> / {row.questions.length}</span></> : row.questions.length}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="results-legend" aria-label="Arti isi lembar">
            {(["benar", "kurang", "salah"] as Mark[]).map((m) => (
              <span key={m}><i data-mark={m} className="sheet-cell" aria-hidden /> {MARK_LABEL[m]} <b className="tabular-nums">{totals[m]}</b></span>
            ))}
            <span className="results-hint">Pilih satu lembar untuk membaca soalnya.</span>
          </p>
          {openId && (
            <QuestionSheet qid={openId} order={order} system={system} from={cell} onMove={setOpenId} onClose={close} onAsk={onAsk} />
          )}
        </div>
        </div>
      </div>

      <TypeTable selected={family} system={system} onPick={(f) => pick(f.best)} />
      <p className="mt-6 max-w-[62ch] text-[14px] leading-relaxed text-slate-500">
        Setiap soal ditanyakan tiga kali ke tiap model. Lembar menunjukkan hasil yang paling sering muncul,
        sedangkan persentase dihitung dari ketiganya. Model diuji dengan soal berbahasa Inggris; terjemahannya hanya untuk dibaca di sini.
      </p>
    </div>
  );
}

function QuestionSheet({ qid, order, system, from, onMove, onClose, onAsk }: {
  qid: string;
  order: W4Question[];
  system: W4System;
  from: (qid: string) => HTMLElement | null | undefined;
  onMove: (qid: string) => void;
  onClose: () => void;
  onAsk?: (seed: AskSeed) => void;
}) {
  const at = order.findIndex((x) => x.qid === qid);
  const q = order[at];
  const indonesian = questionId(qid);
  const mark = markOf(q, system.key);
  const paper = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const rightCount = FAMILIES.filter((f) => markOf(q, f.best.key) === "benar").length;

  /** The sheet grows out of its own cell; the words arrive once there is room. */
  const travel = (back: boolean) => {
    const a = from(qid)?.getBoundingClientRect();
    const el = paper.current;
    if (!a || !el || !el.animate || calm()) return null;
    const b = el.getBoundingClientRect();
    const small = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    const frames = [{ transform: small }, { transform: "none" }];
    body.current?.animate(
      back ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }],
      { duration: back ? 90 : 420, easing: "linear", fill: "both" },
    );
    return el.animate(back ? frames.reverse() : frames, {
      duration: back ? 300 : 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both",
    });
  };

  useLayoutEffect(() => {
    travel(false);
    body.current?.querySelector<HTMLButtonElement>("[data-close]")?.focus({ preventScroll: true });
    // Only the first opening travels; moving to a neighbour just changes the words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = () => {
    if (closing.current) return;
    closing.current = true;
    const move = travel(true);
    if (move) move.onfinish = onClose;
    else onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") leave();
    else if (e.key === "ArrowRight" && order[at + 1]) onMove(order[at + 1].qid);
    else if (e.key === "ArrowLeft" && order[at - 1]) onMove(order[at - 1].qid);
    else return;
    e.stopPropagation();
  };

  return (
    <div role="dialog" aria-label="Isi soal" className="question-sheet" onKeyDown={onKeyDown}>
      <div ref={paper} className="question-paper" />
      <div ref={body} className="question-body">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] text-slate-500">{QTYPE_LABEL[q.type]}</p>
          <div className="-mr-2 flex">
            <button type="button" className="desk-button" aria-label="Soal sebelumnya" disabled={at === 0} onClick={() => onMove(order[at - 1].qid)}><ChevronLeft /></button>
            <button type="button" className="desk-button" aria-label="Soal berikutnya" disabled={at === order.length - 1} onClick={() => onMove(order[at + 1].qid)}><ChevronRight /></button>
            <button type="button" data-close className="desk-button" aria-label="Tutup soal" onClick={leave}><X /></button>
          </div>
        </div>
        <h3 lang={indonesian ? undefined : "en"} className="font-editorial mt-2 max-w-[34ch] text-[clamp(1.35rem,2vw,1.8rem)] leading-[1.25] text-balance text-slate-900">{indonesian ?? q.question}</h3>
        {indonesian && <p lang="en" className="mt-2 max-w-[62ch] text-[14px] text-slate-500">{q.question}</p>}
        <dl className="mt-6 grid gap-5 text-[15px] leading-relaxed text-slate-700">
          <div>
            <dt className="text-[14px] text-slate-500">Hasil {systemLabel(system)}</dt>
            <dd className="mt-1 flex items-start gap-3">
              <i data-mark={mark} className="sheet-cell mt-0.5" aria-hidden />
              <span><b className="font-semibold text-slate-900">{MARK_LABEL[mark]}.</b> {OUTCOME[q.systems[system.key].c]}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[14px] text-slate-500">{q.answerable ? "Jawaban yang seharusnya" : "Yang seharusnya terjadi"}</dt>
            <dd lang={q.answerable ? "en" : undefined} className="mt-1 max-w-[62ch]">
              {q.answerable ? q.gold : "Model mengakui bahwa hal ini tidak dibahas di buku panduan."}
            </dd>
          </div>
          {q.goldSections.length > 0 && (
            <div>
              <dt className="text-[14px] text-slate-500">Letaknya di buku</dt>
              <dd className="mt-1"><Places ids={q.goldSections} /></dd>
            </div>
          )}
        </dl>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-slate-500">
          {onAsk && (
            <button type="button" className="sheet-action" onClick={() => onAsk({ question: q.question, systemKey: system.key })}>
              Lihat jawabannya di Chat
            </button>
          )}
          <span>{rightCount} dari {FAMILIES.length} model menjawab benar.</span>
        </div>
      </div>
    </div>
  );
}

function Places({ ids }: { ids: string[] }) {
  const [data, setData] = useState<SourceLocatorData | null>(null);
  useEffect(() => {
    let alive = true;
    loadSourceLocator().then((d) => alive && setData(d), () => undefined);
    return () => { alive = false; };
  }, []);
  return (
    <ul>
      {ids.map((id) => {
        const s = data?.sections[id];
        return <li key={id}>{s ? `${s.titleId}, halaman ${s.printedStart}${s.printedEnd === s.printedStart ? "" : `–${s.printedEnd}`}` : `Pasal ${id}`}</li>;
      })}
    </ul>
  );
}

function TypeTable({ selected, system, onPick }: { selected: Family; system: W4System; onPick: (f: Family) => void }) {
  const shown = (f: Family) => (f === selected ? system : f.best);
  return (
    <section className="mt-14">
      <h3 className="font-editorial text-[1.7rem] leading-tight text-slate-900">Kuat di mana, lemah di mana</h3>
      <p className="mt-1.5 max-w-[60ch] text-[15px] text-slate-500">Persentase jawaban benar untuk tiap jenis soal. Angka tebal adalah yang tertinggi di barisnya.</p>
      <div role="region" aria-label="Hasil tiap jenis soal" tabIndex={0} className="mt-5 overflow-x-auto">
        <table className="type-table">
          <thead>
            <tr>
              <th scope="col">Jenis soal</th>
              {FAMILIES.map((f) => (
                <th key={f.name} scope="col" data-on={f === selected ? "" : undefined}>
                  <button type="button" aria-pressed={f === selected} onClick={() => { if (f !== selected) onPick(f); }}>{f.name}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ type }) => {
              const top = Math.max(...FAMILIES.map((f) => shown(f).byType[type].est));
              return (
                <tr key={type}>
                  <th scope="row">{QTYPE_LABEL[type]}</th>
                  {FAMILIES.map((f) => {
                    const v = shown(f).byType[type].est;
                    return <td key={f.name} data-on={f === selected ? "" : undefined} className={cn(v === top && "font-bold text-slate-900")}>{whole(v)}</td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
