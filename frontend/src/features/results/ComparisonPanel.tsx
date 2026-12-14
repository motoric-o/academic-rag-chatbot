/**
 * ComparisonPanel — model-comparison scenarios E1 (parameter ladder), E2
 * (quantization) and E3 (local vs hosted), plus answer-efficiency view.
 * Each scenario states what varies, what is held fixed, and a data-derived reading.
 *
 * Owner: Member D (Week 4).
 */

import { useState } from "react";
import { Cloud, Cpu, FlaskConical, Lock, Ruler } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { W4, pct, systemLabel, type W4System } from "../../data/week4";
import { E5Heatmap } from "./Heatmap";

type Scn = "e1" | "e2" | "e3" | "eff";

const by = (k: string) => W4.systems.find((s) => s.key === k) as W4System;

const FIXED = [
  "Cache retrieval beku yang sama (BM25 + BAAI/bge-m3, RRF k=60, chunk 384 token; 5 passage disimpan, 4 teratas diumpankan)",
  "Prompt rag_v1 & kontrak keluaran identik (Sources: [n] / NOT_FOUND)",
  "Decoding greedy (temperature 0), max 256 token baru, thinking Qwen3 dimatikan",
  "110 soal test terkunci (SHA-256 cocok), 3 ulangan per soal",
];

const SCENARIOS: Record<
  Exclude<Scn, "eff">,
  {
    rq: string;
    title: string;
    varies: string;
    systems: string[];
    read: () => string;
  }
> = {
  e1: {
    rq: "RQ1",
    title: "E1 · Tangga parameter Qwen3 (0.6B → 8B)",
    varies:
      "Hanya jumlah parameter. L-uniform = semua 4-bit NF4 (bisa diulang di RTX 3070); L-best = presisi tertinggi yang dijalankan per ukuran.",
    systems: [
      "qwen3-0.6b-4bit",
      "qwen3-1.7b-4bit",
      "qwen3-4b-4bit",
      "qwen3-8b-4bit",
      "qwen3-0.6b-fp16",
      "qwen3-1.7b-fp16",
      "qwen3-4b-fp16",
      "qwen3-8b-8bit",
    ],
    read: () => {
      const a = by("qwen3-0.6b-4bit"),
        d = by("qwen3-8b-4bit"),
        c = by("qwen3-4b-4bit");
      return `Strict naik tajam dari ${pct(a.strict.mean, 0)} (0.6B) ke ${pct(c.strict.mean, 0)} (4B), lalu melandai ke ${pct(d.strict.mean, 0)} (8B): lonjakan terbesar ada di bawah 4B, di atasnya CI 4B dan 8B beririsan. Dengan hanya 4 titik ini adalah tren empiris, bukan "scaling law".`;
    },
  },
  e2: {
    rq: "RQ2",
    title: "E2 · Kuantisasi fp16 vs 8-bit vs 4-bit",
    varies:
      "Hanya presisi bobot pada ukuran yang sama (bitsandbytes: LLM.int8 untuk 8-bit, NF4 untuk 4-bit).",
    systems: [
      "qwen3-0.6b-fp16",
      "qwen3-0.6b-4bit",
      "qwen3-1.7b-fp16",
      "qwen3-1.7b-8bit",
      "qwen3-1.7b-4bit",
      "qwen3-4b-fp16",
      "qwen3-4b-8bit",
      "qwen3-4b-4bit",
      "qwen3-8b-fp16",
      "qwen3-8b-8bit",
      "qwen3-8b-4bit",
    ],
    read: () => {
      const d = (hi: string, lo: string) =>
        by(hi).strict.mean - by(lo).strict.mean;
      return `Kerugian 4-bit dibanding fp16: 0.6B ${(d("qwen3-0.6b-fp16", "qwen3-0.6b-4bit") * 100).toFixed(1)} poin, 1.7B ${(d("qwen3-1.7b-fp16", "qwen3-1.7b-4bit") * 100).toFixed(1)}, 4B ${(d("qwen3-4b-fp16", "qwen3-4b-4bit") * 100).toFixed(1)}, 8B ${(d("qwen3-8b-fp16", "qwen3-8b-4bit") * 100).toFixed(1)} poin. Pada 0.6B, versi 4-bit hampir selalu menjawab NOT_FOUND (abstain berlebihan ${pct(by("qwen3-0.6b-4bit").classes.over_abstention / 330, 0)} jawaban); pada 1.7B CI selisih berpasangan fp16–4-bit tidak memuat nol tetapi tidak signifikan setelah koreksi Holm, dan mulai 4B CI selisihnya memuat nol (inkonklusif).`;
    },
  },
  e3: {
    rq: "RQ3",
    title: "E3 · Lokal (Qwen3 8B) vs hosted open-weight (Groq)",
    varies:
      "Model, layanan, dan presisi berubah bersamaan (deskriptif). GPT-OSS adalah MoE: parameter total ≠ aktif; reasoning-nya tidak bisa dimatikan penuh.",
    systems: [
      "qwen3-8b-4bit",
      "qwen3-8b-8bit",
      "qwen3-8b-fp16",
      "gpt-oss-20b",
      "gpt-oss-120b",
      "qwen3.8-27b",
    ],
    read: () => {
      const q27 = by("qwen3.8-27b"),
        g120 = by("gpt-oss-120b"),
        q8 = by("qwen3-8b-fp16");
      return `Qwen3.8 27B memimpin (${pct(q27.strict.mean, 1)}). GPT-OSS-120B (${pct(g120.strict.mean, 1)}) tidak lebih baik dari Qwen3 8B lokal (${pct(q8.strict.mean, 1)}) walau 14× lebih besar — parameter AKTIF (5.1B) lebih menjelaskan hasil daripada parameter total. GPT-OSS juga paling sering abstain berlebihan dan paling tidak stabil antar-ulangan.`;
    },
  },
};

export function ComparisonPanel() {
  const [scn, setScn] = useState<Scn>("e1");
  return (
    <div className="@container space-y-5">
      <Segmented
        ariaLabel="Skenario perbandingan"
        value={scn}
        onChange={setScn}
        size="sm"
        options={[
          { value: "e1", label: "E1 · Parameter" },
          { value: "e2", label: "E2 · Kuantisasi" },
          { value: "e3", label: "E3 · Lokal vs Hosted" },
          { value: "eff", label: "Efisiensi jawaban" },
        ]}
      />
      {scn !== "eff" ? <ScenarioBlock id={scn} /> : <EfficiencyBlock />}
      <E5Heatmap />
    </div>
  );
}

function ScenarioBlock({ id }: { id: Exclude<Scn, "eff"> }) {
  const sc = SCENARIOS[id];
  const systems = sc.systems.map(by);
  const [selected, setSelected] = useState<W4System>();
  const active = selected && systems.includes(selected)
    ? selected
    : systems.reduce((best, s) => s.strict.mean > best.strict.mean ? s : best);
  const chart = { active, onSelect: setSelected };
  return (
    <div className="grid grid-cols-1 gap-4 @min-[54rem]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div key={id} className="frost animate-rise space-y-4 rounded-3xl p-5">
        <div>
          <span className="rounded-md bg-blue-100 px-1.5 py-0.5 text-[10.5px] font-bold text-blue-700">
            {sc.rq}
          </span>
          <h3 className="mt-2 text-lg leading-snug font-semibold tracking-tight text-slate-900">
            {sc.title}
          </h3>
        </div>
        <Block icon={<FlaskConical />} title="Yang diubah">
          {sc.varies}
        </Block>
        <Block icon={<Lock />} title="Tetap di semua sistem">
          <ul className="list-disc space-y-0.5 pl-4">
            {FIXED.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </Block>
      </div>

      <div className="frost flex min-w-0 flex-col justify-between gap-5 rounded-3xl p-5">
        <div>
          {id === "e1" && <LadderChart {...chart} />}
          {id === "e2" && <QuantBars {...chart} />}
          {id === "e3" && <HostedBars systems={systems} {...chart} />}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-[var(--inset-bg)] px-3 py-2 text-xs">
            <select
              aria-label="Konfigurasi pada grafik"
              value={active.key}
              onChange={(event) => setSelected(by(event.target.value))}
              className="min-h-7 max-w-full cursor-pointer rounded-md bg-[var(--inset-bg)] pr-1 font-semibold text-slate-800"
            >
              {systems.map((s) => <option key={s.key} value={s.key}>{systemLabel(s)}</option>)}
            </select>
            <output className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <strong>Strict {pct(active.strict.mean)}</strong>
              <span className="text-[11px] text-slate-500">CI 95% [{pct(active.strict.ci_low)}–{pct(active.strict.ci_high)}]</span>
            </output>
          </div>
        </div>
        <div className="rounded-2xl bg-blue-50/70 p-3 text-[12.5px] leading-relaxed text-slate-700 ring-1 ring-blue-200/60 dark:bg-blue-500/10">
          <p className="mb-1 text-[10.5px] font-semibold tracking-wide text-blue-700 uppercase">
            Bacaan data
          </p>
          {sc.read()}
        </div>
      </div>
      <ScenarioTable systems={systems} {...chart} />
    </div>
  );
}

function Block({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase [&_svg]:size-3.5">
        {icon}
        {title}
      </p>
      <div className="text-[12.5px] leading-relaxed text-slate-600">
        {children}
      </div>
    </div>
  );
}

/* ---------------- charts (plain SVG, theme-safe colours) ---------------- */

const W = 560;
const H = 240;
const PAD = { l: 49, r: 16, t: 14, b: 34 };
const yPos = (v: number) => PAD.t + (1 - v) * (H - PAD.t - PAD.b);

function YGrid() {
  return (
    <>
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => (
        <g key={v}>
          <line
            x1={PAD.l}
            x2={W - PAD.r}
            y1={yPos(v)}
            y2={yPos(v)}
            stroke="currentColor"
            className={v === 0.8 ? "text-emerald-600/55" : "text-slate-900/8"}
            strokeDasharray={v === 0.8 ? "4 3" : undefined}
          />
          <text
            x={PAD.l - 6}
            y={yPos(v) + 3}
            textAnchor="end"
            className="fill-slate-500 text-[11px]"
          >
            {v * 100}%
          </text>
        </g>
      ))}
    </>
  );
}

type ChartSelection = { active: W4System; onSelect: (system: W4System) => void };

function mark(s: W4System, { active, onSelect }: ChartSelection) {
  return {
    className: "plot-mark",
    "data-active": s === active,
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") onSelect(s); },
    onClick: () => onSelect(s),
  };
}

function LadderChart(chart: ChartSelection) {
  const sizes = [0.6, 1.7, 4, 8.2];
  const lx = (p: number) =>
    PAD.l +
    ((Math.log10(p) - Math.log10(0.5)) / (Math.log10(10) - Math.log10(0.5))) *
      (W - PAD.l - PAD.r);
  const series = [
    {
      name: "L-uniform (4-bit)",
      color: "var(--chart-1)",
      keys: [
        "qwen3-0.6b-4bit",
        "qwen3-1.7b-4bit",
        "qwen3-4b-4bit",
        "qwen3-8b-4bit",
      ],
    },
    {
      name: "L-best",
      color: "var(--chart-2)",
      keys: [
        "qwen3-0.6b-fp16",
        "qwen3-1.7b-fp16",
        "qwen3-4b-fp16",
        "qwen3-8b-8bit",
      ],
    },
  ];
  return (
    <figure className="@container/chart">
      <figcaption className="mb-2 text-xs font-semibold text-slate-700">
        Strict correctness vs ukuran (sumbu x log)
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full @max-md/chart:[&_text]:text-[15px]"
        role="img"
        aria-label="Grafik tangga parameter"
      >
        <YGrid />
        {sizes.map((p) => (
          <text
            key={p}
            x={lx(p)}
            y={H - 12}
            textAnchor="middle"
            className="fill-slate-500 text-[11px]"
          >
            {p}B
          </text>
        ))}
        {series.map((s, si) => {
          const pts = s.keys.map((k, i) => ({
            x: lx(sizes[i]) + (si ? 6 : -6),
            sys: by(k),
          }));
          return (
            <g key={s.name} className="plot-line">
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth={2.2}
                points={pts
                  .map((p) => `${p.x},${yPos(p.sys.strict.mean)}`)
                  .join(" ")}
              />
              {pts.map((p) => (
                <g key={p.sys.key} {...mark(p.sys, chart)}>
                  <rect x={p.x - (si ? 6 : 42)} y={PAD.t} width={48} height={yPos(0) - PAD.t} fill="transparent" />
                  {chart.active === p.sys && (
                    <line x1={p.x} x2={p.x} y1={PAD.t} y2={yPos(0)} stroke={s.color} strokeDasharray="3 3" strokeOpacity={0.55} />
                  )}
                  <line
                    x1={p.x}
                    x2={p.x}
                    y1={yPos(p.sys.strict.ci_low)}
                    y2={yPos(p.sys.strict.ci_high)}
                    stroke={s.color}
                    strokeOpacity={0.45}
                    strokeWidth={5}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={p.x}
                    cy={yPos(p.sys.strict.mean)}
                    r={4.2}
                    fill={chart.active === p.sys ? s.color : "var(--frost-bg)"}
                    stroke={s.color}
                    strokeWidth={2.2}
                  />
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      <Legend items={series.map((s) => ({ label: s.name, color: s.color }))} />
    </figure>
  );
}

function BarMark({ system, x, width, color, chart }: {
  system: W4System;
  x: number;
  width: number;
  color: string;
  chart: ChartSelection;
}) {
  const { strict } = system;
  return (
    <g {...mark(system, chart)}>
      <rect x={x} y={PAD.t} width={width} height={yPos(0) - PAD.t} fill="transparent" />
      <g className="plot-bar">
        <rect
          x={x} y={yPos(strict.mean)} width={width} height={yPos(0) - yPos(strict.mean)}
          rx={4} fill={color}
        />
        <line
          x1={x + width / 2} x2={x + width / 2}
          y1={yPos(strict.ci_low)} y2={yPos(strict.ci_high)}
          className="stroke-slate-900/70" strokeWidth={1.4}
        />
      </g>
    </g>
  );
}

function QuantBars(chart: ChartSelection) {
  const groups = [
    { size: "0.6B", keys: ["qwen3-0.6b-fp16", null, "qwen3-0.6b-4bit"] },
    {
      size: "1.7B",
      keys: ["qwen3-1.7b-fp16", "qwen3-1.7b-8bit", "qwen3-1.7b-4bit"],
    },
    { size: "4B", keys: ["qwen3-4b-fp16", "qwen3-4b-8bit", "qwen3-4b-4bit"] },
    { size: "8B", keys: ["qwen3-8b-fp16", "qwen3-8b-8bit", "qwen3-8b-4bit"] },
  ];
  const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"];
  const gw = (W - PAD.l - PAD.r) / groups.length;
  const bw = gw / 4.2;
  return (
    <figure className="@container/chart">
      <figcaption className="mb-2 text-xs font-semibold text-slate-700">
        Strict correctness per presisi, dikelompokkan per ukuran
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full @max-md/chart:[&_text]:text-[15px]"
        role="img"
        aria-label="Grafik kuantisasi"
      >
        <YGrid />
        {groups.map((g, gi) => (
          <g key={g.size}>
            {g.keys.map((k, i) => {
              if (!k) return null;
              const s = by(k);
              const x = PAD.l + gi * gw + gw * 0.12 + i * (bw + 4);
              return <BarMark key={k} system={s} x={x} width={bw} color={colors[i]} chart={chart} />;
            })}
            <text
              x={PAD.l + gi * gw + gw / 2}
              y={H - 12}
              textAnchor="middle"
              className="fill-slate-500 text-[11px]"
            >
              {g.size}
            </text>
          </g>
        ))}
      </svg>
      <Legend
        items={[
          { label: "fp16", color: colors[0] },
          { label: "8-bit (LLM.int8)", color: colors[1] },
          { label: "4-bit (NF4)", color: colors[2] },
        ]}
      />
    </figure>
  );
}

function HostedBars({ systems, ...chart }: { systems: W4System[] } & ChartSelection) {
  const bw = (W - PAD.l - PAD.r) / systems.length;
  return (
    <figure className="@container/chart">
      <figcaption className="mb-2 text-xs font-semibold text-slate-700">
        Strict correctness · label = parameter total / aktif
      </figcaption>
      <div className="overflow-x-auto" role="region" aria-label="Grafik per model" tabIndex={0}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[30rem]"
          role="img"
          aria-label="Grafik lokal vs hosted"
        >
          <YGrid />
          {systems.map((s, i) => {
            const x = PAD.l + i * bw + bw * 0.18;
            const w = bw * 0.64;
            const hosted = s.provider === "groq";
            return (
              <g key={s.key}>
                <BarMark system={s} x={x} width={w} color={hosted ? "var(--chart-2)" : "var(--chart-1)"} chart={chart} />
                <text
                  x={x + w / 2}
                  y={yPos(s.strict.ci_high) - 5}
                  textAnchor="middle"
                  className="fill-slate-700 text-[10px] font-semibold"
                >
                  {pct(s.strict.mean, 0)}
                </text>
                <text
                  x={x + w / 2}
                  y={H - 20}
                  textAnchor="middle"
                  className="fill-slate-600 text-[9.5px]"
                >
                  {systemLabel(s).replace("Qwen3 ", "Q3 ")}
                </text>
                <text
                  x={x + w / 2}
                  y={H - 8}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px]"
                >
                  {s.size}B/{s.active}B
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <Legend
        items={[
          { label: "Lokal (Qwen3 8B)", color: "var(--chart-1)" },
          { label: "Hosted Groq", color: "var(--chart-2)" },
        ]}
      />
    </figure>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ background: it.color }}
          />
          {it.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="w-4 border-t border-dashed border-emerald-600" />
        Target demo 80%
      </span>
    </div>
  );
}

function ScenarioTable({ systems, active, onSelect }: { systems: W4System[] } & ChartSelection) {
  return (
    <div className="frost col-span-full min-w-0 rounded-3xl p-5">
      <div className="overflow-x-auto" role="region" aria-label="Tabel perbandingan model" tabIndex={0}>
        <table className="w-full text-right text-xs tabular-nums [&_tr>:first-child]:text-left [&_tr>:not(:first-child)]:pl-4 [&_td]:py-2.5 [&_td]:whitespace-nowrap">
          <thead className="text-slate-500 [&_th]:pb-2.5 [&_th]:align-bottom [&_th]:font-medium">
            <tr className="border-b border-slate-900/5">
              <th>Konfigurasi</th>
              <th>Strict [CI 95%]</th>
              <th>Soft</th>
              <th>Format</th>
              <th title="Menolak soal tak terjawab secara isi (termasuk yang melanggar format)">
                Tolak <span className="whitespace-nowrap">tak-terjawab</span>
              </th>
              <th>Median kata</th>
              <th>Stabil</th>
              <th>p50 latensi</th>
              <th
                title="NLI DeBERTa-v3: proporsi klaim jawaban yang di-entail oleh 4 passage konteks (jawaban NOT_FOUND tidak dihitung)"
              >
                Faithful
              </th>
              <th title="LLM judge rubrik 0/1/2; dalam kurung: kesepakatan dengan strict key-fact">
                Judge 0–2
              </th>
            </tr>
          </thead>
          <tbody>
            {systems.map((s) => (
              <tr
                key={s.key}
                data-active={active === s}
                className="border-b border-slate-900/5 transition-colors last:border-0 data-[active=true]:bg-blue-500/10"
              >
                <td className="font-medium text-slate-700">
                  <button
                    type="button"
                    aria-pressed={active === s}
                    onClick={() => onSelect(s)}
                    className="flex min-h-6 items-center gap-1.5 rounded hover:underline aria-pressed:text-blue-700"
                  >
                    {s.provider === "groq" ? (
                      <Cloud className="size-3 text-violet-500" />
                    ) : (
                      <Cpu className="size-3 text-blue-500" />
                    )}
                    {systemLabel(s)}
                  </button>
                </td>
                <td className="font-semibold text-slate-800">
                  {pct(s.strict.mean)}{" "}
                  <span className="font-normal text-slate-400">
                    [{pct(s.strict.ci_low, 0)}–{pct(s.strict.ci_high, 0)}]
                  </span>
                </td>
                <td>{pct(s.softRecall, 0)}</td>
                <td>{pct(s.formatOk, 0)}</td>
                <td>{pct(s.unans.semantic_refusal, 0)}</td>
                <td>{s.eff.median_words ?? "–"}</td>
                <td>{pct(s.stability, 0)}</td>
                <td
                  title={
                    s.provider === "groq"
                      ? "Latensi hosted termasuk jaringan & antrean rate limit free tier"
                      : s.hw
                  }
                >
                  {s.latencyP50 != null ? `${s.latencyP50.toFixed(2)}s` : "–"}
                </td>
                <td
                  title={
                    s.faith
                      ? `${s.faith.n_answered} jawaban berisi klaim`
                      : undefined
                  }
                >
                  {s.faith &&
                  s.faith.mean_faithfulness != null &&
                  s.faith.n_answered >= 10
                    ? pct(s.faith.mean_faithfulness, 0)
                    : "–"}
                </td>
                <td>
                  {s.judge ? (
                    <>
                      {s.judge.mean_rating.toFixed(2)}{" "}
                      <span className="text-slate-400">
                        ({pct(s.judge.agreement_with_strict, 0)})
                      </span>
                    </>
                  ) : (
                    "–"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
        Latensi lokal hanya sebanding antar-run di RTX 3070; run Colab dan
        hosted (jaringan) tidak dibandingkan langsung (spec §0.4, §11.5).
        {W4.judgeModel
          ? ` Judge: ${W4.judgeModel} (bukan model yang diuji), divalidasi terhadap strict key-fact.`
          : ""}
      </p>
    </div>
  );
}

function EfficiencyBlock() {
  const sys = W4.systems.filter((s) => s.eff.median_words != null);
  const ranked = [...W4.systems].sort(
    (a, b) => b.eff.efficient_correct_rate - a.eff.efficient_correct_rate,
  );
  const [active, setActive] = useState(ranked[0]);
  const maxW = Math.max(...sys.map((s) => s.eff.median_words ?? 0)) * 1.15;
  const x = (w: number) => PAD.l + (w / maxW) * (W - PAD.l - PAD.r);
  return (
    <div className="grid grid-cols-1 gap-4 @min-[54rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <figure className="frost @container/chart rounded-3xl p-5">
        <figcaption className="mb-2 text-xs font-semibold text-slate-700">
          Panjang jawaban (median kata) vs strict correctness
        </figcaption>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full @max-md/chart:[&_text]:text-[15px]"
          role="img"
          aria-label="Grafik efisiensi"
        >
          <YGrid />
          {[0, 10, 20, 30, 40].map((w) => (
            <text
              key={w}
              x={x(w)}
              y={H - 12}
              textAnchor="middle"
              className="fill-slate-500 text-[11px]"
            >
              {w}
            </text>
          ))}
          {sys.map((s) => (
            <circle
              key={s.key}
              cx={x(s.eff.median_words ?? 0)}
              cy={yPos(s.strict.mean)}
              r={5}
              fill={s.provider === "groq" ? "var(--chart-2)" : "var(--chart-1)"}
              {...mark(s, { active, onSelect: setActive })}
              stroke={active === s ? "currentColor" : "none"}
            >
              <title>{`${systemLabel(s)}: ${s.eff.median_words} kata, strict ${pct(s.strict.mean)}`}</title>
            </circle>
          ))}
        </svg>
        <Legend items={[{ label: "Lokal", color: "var(--chart-1)" }, { label: "Hosted", color: "var(--chart-2)" }]} />
        <div className="frost-inset mt-3 flex flex-wrap items-baseline justify-between gap-2 rounded-xl px-4 py-3 text-xs">
          <strong>{systemLabel(active)}</strong>
          <span className="tabular-nums">{active.eff.median_words ?? "–"} kata · Strict {pct(active.strict.mean)}</span>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          Pilih titik atau nama model untuk membaca nilainya.
        </p>
      </figure>
      <div className="frost rounded-3xl p-5">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <Ruler className="size-4 text-blue-600" /> Benar &amp; ringkas
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Strict correct (termasuk NOT_FOUND yang tepat) <b>dan</b> panjang ≤
          min(80, maks(25, 2× jawaban gold)) kata. Ukuran "jawaban efisien:
          tidak panjang, tetap jelas".
        </p>
        <p className="mt-3 text-right text-[11px] text-slate-500">Benar &amp; ringkas · Fakta per 100 kata</p>
        <ul className="mt-1">
          {ranked.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                aria-pressed={active.key === s.key}
                onClick={() => setActive(s)}
                className="grid min-h-7 w-full grid-cols-[minmax(0,9.5rem)_minmax(1rem,1fr)_2.5rem_3rem] items-center gap-2 rounded-md px-1 py-1 text-left text-xs transition-colors hover:bg-[var(--inset-bg)] aria-pressed:bg-[var(--inset-bg)]"
              >
                <span className="font-medium text-slate-700">
                  {systemLabel(s)}
                </span>
                <span className="h-2 rounded-full bg-slate-900/5">
                  <span
                    className={cn(
                      "block h-2 origin-left animate-reveal-x rounded-full",
                      s.provider === "groq" ? "bg-violet-400" : "bg-blue-400",
                    )}
                    style={{ width: `${s.eff.efficient_correct_rate * 100}%` }}
                  />
                </span>
                <span className="text-right font-semibold text-slate-800 tabular-nums">
                  {pct(s.eff.efficient_correct_rate, 0)}
                </span>
                <span
                  className="text-right text-slate-400 tabular-nums"
                  title="Fakta kunci per 100 kata"
                >
                  {s.eff.keyfacts_per_100_words?.toFixed(1) ?? "–"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
