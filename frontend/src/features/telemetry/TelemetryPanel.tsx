// Owner: Member A (see docs/project_spec.md §0.2 & §12.2)
// Telemetry panel: latency, tokens in/out vs. prompt budget, peak VRAM (local),
// and replay vs. live badge.

import { Activity } from "lucide-react";
import type { AskResponse } from "../../api";
import { PROMPT_TOKEN_BUDGET, TokenBar } from "@/components/ui/token-meter";
import { cn } from "@/lib/utils";

export interface TelemetryPanelProps {
  results?: AskResponse[];
  isReplayFallback?: boolean;
  isLoading?: boolean;
  title?: string;
}

const SAMPLE_REPLAY_TELEMETRY: AskResponse[] = [
  {
    question: "How long may academic leave last?",
    model: "qwen3-0.6b",
    precision: "4-bit",
    mode: "replay",
    answer_text: "Up to three consecutive terms.",
    cited_sources: [],
    abstained: false,
    format_ok: true,
    tokens_in: 480,
    tokens_out: 24,
    latency_s: 0.62,
    peak_vram_mb: 1180,
    raw_output: "Up to three consecutive terms. Sources: [1]",
    error: null,
  },
  {
    question: "How long may academic leave last?",
    model: "openai/gpt-oss-20b",
    precision: "MXFP4",
    mode: "replay",
    answer_text: "Up to three consecutive terms.",
    cited_sources: [],
    abstained: false,
    format_ok: true,
    tokens_in: 480,
    tokens_out: 31,
    latency_s: 0.48,
    peak_vram_mb: null,
    raw_output: "Up to three consecutive terms. Sources: [1]",
    error: null,
  },
];

function getModeBadge(mode: string, isReplayFallback: boolean): { label: string; className: string } {
  if (isReplayFallback) return { label: "Replay (canned fixture)", className: "bg-amber-100/80 text-amber-800" };
  if (mode === "live-local") return { label: "Live (local GPU)", className: "bg-emerald-100/80 text-emerald-800" };
  if (mode === "live-hosted") return { label: "Live (hosted API)", className: "bg-blue-100/80 text-blue-800" };
  return { label: "Replay data", className: "bg-slate-200/70 text-slate-700" };
}

function Meter({ pct, tone, delay }: { pct: number; tone: string; delay: number }) {
  return (
    <div className="frost-inset h-1.5 w-20 overflow-hidden rounded-full">
      <div
        className={cn("h-full origin-left animate-reveal-x rounded-full", tone)}
        style={{ width: `${pct}%`, animationDelay: `${delay}ms` }}
      />
    </div>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="frost rounded-3xl p-5">
      {children}
    </section>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-xl border border-[var(--edge)] bg-[var(--inset-bg)] text-slate-700">
        <Activity className="size-4" />
      </span>
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

export function TelemetryPanel({
  results,
  isReplayFallback = false,
  isLoading = false,
  title = "Telemetry Panel",
}: TelemetryPanelProps) {
  const isStandaloneSample = results === undefined;
  const rows = isStandaloneSample ? SAMPLE_REPLAY_TELEMETRY : results;
  const effectiveFallback = isStandaloneSample ? true : isReplayFallback;

  if (isLoading) {
    return (
      <Shell title={title}>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <div className="mt-4 space-y-2" role="status" aria-label="Loading telemetry">
          <div className="h-10 rounded-xl bg-slate-300/45" />
          <div className="h-10 rounded-xl bg-slate-300/45 [animation-delay:200ms]" />
        </div>
      </Shell>
    );
  }

  if (rows.length === 0) {
    return (
      <Shell title={title}>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-500">
          Run a comparison query to inspect latency, token usage, and local peak VRAM.
        </p>
      </Shell>
    );
  }

  const maxLatency = Math.max(...rows.map((r) => r.latency_s), 0.01);
  const maxVram = Math.max(...rows.map((r) => r.peak_vram_mb ?? 0), 1);
  const badge = getModeBadge(rows[0].mode, effectiveFallback);

  return (
    <Shell title={title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading title={title} subtitle="Kecepatan jawaban, pemakaian token, dan memori GPU per model." />
        <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", badge.className)}>
          {badge.label}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-blue-600" /> Token masuk (pertanyaan + kutipan)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-slate-400" /> Token keluar (jawaban)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-px bg-rose-500" /> Batas prompt {PROMPT_TOKEN_BUDGET.toLocaleString("en-US")}
        </span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-separate border-spacing-y-1.5 text-left text-xs">
          <thead>
            <tr className="text-[11px] text-slate-400">
              <th className="px-3 py-1 font-semibold">Model</th>
              <th className="px-3 py-1 font-semibold">Precision</th>
              <th className="px-3 py-1 font-semibold">Latency (s)</th>
              <th className="px-3 py-1 font-semibold">Tokens (in / out)</th>
              <th className="px-3 py-1 font-semibold">Throughput</th>
              <th className="px-3 py-1 font-semibold">Peak VRAM</th>
              <th className="px-3 py-1 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const tokPerSec =
                row.latency_s > 0 && row.tokens_out > 0 ? `${(row.tokens_out / row.latency_s).toFixed(1)} tok/s` : "—";
              const latencyPct = Math.min(100, Math.round((row.latency_s / maxLatency) * 100));
              const vramPct =
                row.peak_vram_mb !== null ? Math.min(100, Math.round((row.peak_vram_mb / maxVram) * 100)) : 0;
              const delay = Math.min(i, 5) * 35;

              return (
                <tr
                  key={`${row.model}-${row.precision}`}
                  className="animate-rise text-slate-700 [&>td]:bg-[var(--inset-bg)] [&>td:first-child]:rounded-l-xl [&>td:last-child]:rounded-r-xl"
                  style={{ animationDelay: `${delay}ms` }}
                >
                  <td className="px-3 py-3 font-semibold text-slate-900">{row.model}</td>
                  <td className="px-3 py-3">
                    <span className="rounded-md border border-[var(--edge)] bg-[var(--frost-bg)] px-1.5 py-0.5 font-mono text-[11px]">{row.precision}</span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="w-12 font-mono tabular-nums">{row.latency_s.toFixed(2)}s</span>
                      <Meter pct={latencyPct} tone="bg-blue-600" delay={delay} />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="w-36 space-y-1.5">
                      <span className="block font-mono tabular-nums">
                        {row.tokens_in} / {row.tokens_out}
                      </span>
                      <TokenBar input={row.tokens_in} output={row.tokens_out} />
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums">{tokPerSec}</td>
                  <td className="px-3 py-3">
                    {row.peak_vram_mb !== null ? (
                      <div className="flex items-center gap-2">
                        <span className="w-16 font-mono tabular-nums">{Math.round(row.peak_vram_mb)} MB</span>
                        <Meter pct={vramPct} tone="bg-slate-600" delay={delay} />
                      </div>
                    ) : (
                      <span className="text-slate-400">N/A (hosted)</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {row.error ? (
                      <span className="rounded-md bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-700">{row.error.code}</span>
                    ) : !row.format_ok ? (
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">Format fail</span>
                    ) : row.abstained ? (
                      <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 font-semibold text-slate-700">Abstained</span>
                    ) : (
                      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-700">OK</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
