/**
 * E5 heatmap (strict correctness by question type) + shared section title.
 * Owner: Member D (Week 4).
 */

import { BadgeCheck } from "lucide-react";
import { QTYPE_LABEL, QTYPE_ORDER, W4, pct, systemLabel } from "../../data/week4";

export function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 [&_svg]:size-4 [&_svg]:text-slate-600">
        {icon}
        {title}
      </h3>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function E5Heatmap() {
  const types = QTYPE_ORDER.filter((t) => W4.typeCounts[t]);
  return (
    <section className="frost rounded-3xl p-5 [contain-intrinsic-size:auto_36rem] [content-visibility:auto]">
      <SectionTitle icon={<BadgeCheck />} title="E5 · Strict correctness per tipe soal" hint="Warna makin hijau = makin benar. Tipe tak terjawab dinilai benar hanya bila model menjawab NOT_FOUND persis (kontrak §8)." />
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] border-separate border-spacing-1 text-[11.5px]">
          <thead>
            <tr>
              <th className="text-left font-medium text-slate-500">Konfigurasi</th>
              {types.map((t) => (
                <th key={t} className="font-medium text-slate-500">
                  {QTYPE_LABEL[t]}
                  <span className="block text-[10px] font-normal text-slate-400">n={W4.typeCounts[t]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {W4.systems.map((s) => (
              <tr key={s.key}>
                <td className="pr-2 font-medium whitespace-nowrap text-slate-700">{systemLabel(s)}</td>
                {types.map((t) => {
                  const c = s.byType[t];
                  const v = c?.est ?? 0;
                  return (
                    <td
                      key={t}
                      title={c ? `${pct(v)} [${pct(c.lo)}, ${pct(c.hi)}] · n=${c.n}` : ""}
                      className="rounded-md py-1.5 text-center font-semibold text-slate-900 tabular-nums [--heat:0.44] dark:[--heat:0.35]"
                      style={{ background: heat(v) }}
                    >
                      {c ? pct(v, 0) : "–"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function heat(v: number) {
  // Apple Sequoia / Radix P3 scale: crisp rose (0) → warm honey (0.5) → fresh jade (1)
  const stops = [
    [225, 29, 72],
    [245, 158, 11],
    [16, 185, 129],
  ];
  const x = Math.max(0, Math.min(1, v)) * 2;
  const i = Math.min(1, Math.floor(x));
  const f = x - i;
  const c = stops[i].map((a, k) => Math.round(a + (stops[i + 1][k] - a) * f));
  return `rgb(${c[0]} ${c[1]} ${c[2]} / calc(var(--heat) * ${0.46 + 0.54 * v}))`;
}
