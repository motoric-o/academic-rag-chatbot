/**
 * App shell — layout, routing, command palette, and global disclaimer.
 *
 * Owner: Member D (spec §12.2 — app shell, routing, state management,
 * styling, Chat page, Sources panel, disclaimer, error/empty states).
 *
 * Pages: Chat (Member D) · Compare (Member A) · Review · Questions · Evaluation.
 * Pages: … · Hasil Uji (Week 4 test results & scenarios).
 * Desktop shortcuts: Ctrl/⌘+K opens the palette, Alt+1…6 switches pages.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenText, FlaskConical, Gauge, GitCompareArrows, Languages, ListChecks, MessageSquareText, Moon, Search, ShieldAlert, Sparkles, Sun } from "lucide-react";
import { ChatPage, type ChatSeed } from "./features/chat/ChatPage";
import { ComparePlaceholder } from "./features/compare";
import { QuestionsPage } from "./features/questions";
import { ReviewPage } from "./features/review";
import { EvaluationDashboardPage } from "./features/evaluation";
import { ResultsPage, type AskSeed } from "./features/results";
import { W4 } from "./data/week4";
import { MEMBER_D_SCENARIOS } from "./data/memberDScenarios";
import { Segmented } from "@/components/ui/segmented";
import { CommandPalette, type CommandItem } from "@/components/ui/command-palette";
import { smoothSwap } from "@/lib/motion";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Page = "chat" | "compare" | "review" | "questions" | "evaluation" | "results";

const PAGES: { value: Page; label: string; icon: React.ReactNode; hint: string }[] = [
  { value: "chat", label: "Chat", icon: <MessageSquareText />, hint: "Tanya jawab dengan rujukan pasal" },
  { value: "compare", label: "Compare", icon: <GitCompareArrows />, hint: "Bandingkan 2–3 model berdampingan" },
  { value: "review", label: "Review", icon: <Languages />, hint: "Tinjau terjemahan korpus ID → EN" },
  { value: "questions", label: "Questions", icon: <ListChecks />, hint: "Daftar soal evaluasi" },
  { value: "evaluation", label: "Evaluasi", icon: <Gauge />, hint: "Inspeksi skenario & nilai ketepatan jawaban AI" },
  { value: "results", label: "Hasil Uji", icon: <FlaskConical />, hint: "110 soal test × 14 konfigurasi model (Week 4)" },
];

const MOD_KEY = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl";

export function App() {
  const [page, setPage] = useState<Page>("chat");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [chatSeed, setChatSeed] = useState<ChatSeed | undefined>();
  const { theme, toggle: toggleTheme } = useTheme();
  const dark = theme === "dark";

  // Page swaps cross-fade natively (old snapshot → new page), so there is no
  // blank frame between pages; the header is excluded and stays live.
  const goTo = useCallback((next: Page) => smoothSwap(() => setPage(next)), []);

  /** Open a Week 4 test question in Chat, pre-selecting the evaluated model. */
  const askInChat = useCallback((seed: AskSeed) => {
    const sys = seed.systemKey ? W4.systems.find((s) => s.key === seed.systemKey) : undefined;
    smoothSwap(() => {
      setPage("chat");
      setChatSeed({
        text: seed.question,
        nonce: Date.now(),
        modelId: sys ? sys.modelId.replace(/-(4bit|8bit|fp16)$/, "") : undefined,
        precision: sys ? (sys.precision.startsWith("4") ? "4-bit" : sys.precision.startsWith("8") ? "8-bit" : sys.precision) : undefined,
      });
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.altKey && /^[1-6]$/.test(e.key)) {
        e.preventDefault();
        goTo(PAGES[Number(e.key) - 1].value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo]);

  const commands = useMemo<CommandItem[]>(
    () => [
      ...PAGES.map((p, i) => ({
        id: `page-${p.value}`,
        group: "Halaman",
        label: p.label,
        hint: p.hint,
        icon: p.icon,
        shortcut: `Alt ${i + 1}`,
        run: () => goTo(p.value),
      })),
      {
        id: "theme",
        group: "Tampilan",
        label: dark ? "Ganti ke mode terang" : "Ganti ke mode gelap",
        hint: "Tema berganti dengan transisi halus",
        icon: dark ? <Sun /> : <Moon />,
        run: toggleTheme,
      },
      ...MEMBER_D_SCENARIOS.map((sc) => ({
        id: `scn-${sc.id}`,
        group: "Tanyakan skenario ke Chat",
        label: `${sc.scenarioCode} · ${sc.title}`,
        hint: sc.questionId,
        icon: <Sparkles />,
        run: () =>
          smoothSwap(() => {
            setPage("chat");
            setChatSeed({ text: sc.questionId, nonce: Date.now() });
          }),
      })),
    ],
    [goTo, dark, toggleTheme],
  );

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <header className="app-header relative z-30 grid grid-cols-[1fr_auto_1fr] items-center gap-6 px-6 pt-4 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_22px_-10px_rgb(37_99_235/0.7)]">
            <BookOpenText className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900">
              Academic Regulation QA — Model Scaling
            </h1>
            <p className="truncate text-[11px] text-slate-500">
              Fixed RAG pipeline comparison across local quantized Qwen3 and hosted open-weight models.
            </p>
          </div>
        </div>

        <nav aria-label="Halaman utama">
          <Segmented variant="lens" ariaLabel="Halaman" value={page} onChange={goTo} options={PAGES} />
        </nav>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
            title={dark ? "Mode terang" : "Mode gelap"}
            className="frost relative grid size-10 place-items-center overflow-hidden rounded-2xl text-slate-500 transition-colors duration-300 hover:text-slate-900"
          >
            <Sun
              className={cn(
                "absolute size-4 transition-[opacity,transform] duration-500 ease-glide",
                dark ? "scale-75 -rotate-90 opacity-0" : "opacity-100",
              )}
            />
            <Moon
              className={cn(
                "absolute size-4 transition-[opacity,transform] duration-500 ease-glide",
                dark ? "opacity-100" : "scale-75 rotate-90 opacity-0",
              )}
            />
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="frost group inline-flex h-10 items-center gap-2.5 rounded-2xl pr-2 pl-3.5 text-xs font-medium text-slate-500 transition-colors duration-300 hover:text-slate-800"
          >
            <Search className="size-3.5" />
            Cari cepat
            <kbd className="rounded-lg bg-surface/85 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-500 ring-1 ring-slate-900/10">
              {MOD_KEY} K
            </kbd>
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="relative min-h-0 flex-1">
        <div className="h-full">
          {page === "chat" && <ChatPage seed={chatSeed} onSeedUsed={() => setChatSeed(undefined)} />}
          {page === "compare" && (
            <div className="h-full overflow-y-auto">
              <div className="mx-auto w-full max-w-6xl px-6 pt-2 pb-10">
                <ComparePlaceholder />
              </div>
            </div>
          )}
          {page === "review" && <ReviewPage />}
          {page === "questions" && <QuestionsPage />}
          {page === "evaluation" && <EvaluationDashboardPage />}
          {page === "results" && <ResultsPage onAsk={askInChat} />}
        </div>
      </main>

      {/* Footer / Disclaimer (spec §12.2) */}
      <footer className="flex items-center justify-center gap-1.5 px-6 pt-1 pb-2.5 text-[11px] text-slate-400">
        <ShieldAlert className="size-3" />
        Disclaimer: Informational only — always consult the official campus regulation document.
      </footer>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={commands} />
    </div>
  );
}
