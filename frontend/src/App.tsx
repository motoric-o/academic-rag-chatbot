/**
 * App shell — macOS / Arc-inspired desktop research instrument layout.
 *
 * Left architectural navigation rail sits on the outer matte frame; the active
 * workspace crossfades inside the frame. Desktop shortcuts: Ctrl/⌘+K opens CommandPalette, Alt+1…6
 * switches pages.
 *
 * Owner: Member D (spec §12.2).
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenText,
  FlaskConical,
  Gauge,
  GitCompareArrows,
  Languages,
  ListChecks,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { ChatPage, type ChatSeed } from "./features/chat/ChatPage";
import { ComparePlaceholder } from "./features/compare";
import { QuestionsPage } from "./features/questions";
import { ReviewPage } from "./features/review";
import { EvaluationDashboardPage } from "./features/evaluation";
import { ResultsPage, type AskSeed } from "./features/results";
import { W4 } from "./data/week4";
import { MEMBER_D_SCENARIOS } from "./data/memberDScenarios";
import { CommandPalette, type CommandItem } from "@/components/ui/command-palette";
import { Segmented } from "@/components/ui/segmented";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Page = "chat" | "compare" | "review" | "questions" | "evaluation" | "results";

interface NavItem {
  value: Page;
  label: string;
  group: "Workspace" | "Benchmark" | "Korpus";
  icon: React.ReactNode;
  hint: string;
  badge?: string;
}

const PAGES: NavItem[] = [
  {
    value: "chat",
    label: "Chat",
    group: "Workspace",
    icon: <MessageSquareText />,
    hint: "Tanya jawab dengan rujukan pasal",
  },
  {
    value: "compare",
    label: "Compare",
    group: "Workspace",
    icon: <GitCompareArrows />,
    hint: "Bandingkan 2–3 model berdampingan",
  },
  {
    value: "results",
    label: "Hasil Uji",
    group: "Benchmark",
    icon: <FlaskConical />,
    hint: "110 soal test × 14 konfigurasi model (Week 4)",
    badge: String(W4.nQuestions),
  },
  {
    value: "evaluation",
    label: "Evaluasi",
    group: "Benchmark",
    icon: <Gauge />,
    hint: "Inspeksi skenario & nilai ketepatan jawaban AI",
    badge: String(MEMBER_D_SCENARIOS.length),
  },
  {
    value: "questions",
    label: "Questions",
    group: "Korpus",
    icon: <ListChecks />,
    hint: "Daftar soal evaluasi",
  },
  {
    value: "review",
    label: "Review",
    group: "Korpus",
    icon: <Languages />,
    hint: "Tinjau terjemahan korpus ID → EN",
  },
];

const NAV_GROUPS: NavItem["group"][] = ["Workspace", "Benchmark", "Korpus"];

const MOD_KEY = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl";

export function App() {
  const [page, setPage] = useState<Page>("chat");
  const [collapsed, setCollapsed] = useState(false);
  const [visited, setVisited] = useState<Page[]>(["chat"]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [chatSeed, setChatSeed] = useState<ChatSeed | undefined>();
  const { theme, toggle: toggleTheme } = useTheme();
  const dark = theme === "dark";

  // Compositor-only gliding active pill for sidebar navigation (Liquid Glass travel verb)
  const navRef = useRef<HTMLElement>(null);
  const navBtnRefs = useRef<Partial<Record<Page, HTMLButtonElement | null>>>({});
  const [navPill, setNavPill] = useState<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const nav = navRef.current;
      const btn = navBtnRefs.current[page];
      if (!nav || !btn || !nav.clientHeight) {
        setNavPill(null);
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const top = Math.round(btnRect.top - navRect.top + nav.scrollTop);
      const height = Math.round(btnRect.height);
      if (!height) return;
      setNavPill((prev) => (prev && prev.top === top && prev.height === height ? prev : { top, height }));
    };
    measure();
    if (typeof ResizeObserver === "undefined" || !navRef.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(navRef.current);
    return () => ro.disconnect();
  }, [page, collapsed]);

  const goTo = useCallback((next: Page) => {
    setVisited((prev) => prev.includes(next) ? prev : [...prev, next]);
    setPage(next);
  }, []);

  /** Open a Week 4 test question in Chat, pre-selecting the evaluated model. */
  const askInChat = useCallback((seed: AskSeed) => {
    const sys = seed.systemKey ? W4.systems.find((s) => s.key === seed.systemKey) : undefined;
    setPage("chat");
    setChatSeed({
      text: seed.question,
      modelId: sys ? sys.modelId.replace(/-(4bit|8bit|fp16)$/, "") : undefined,
      precision: sys
        ? sys.precision.startsWith("4")
          ? "4-bit"
          : sys.precision.startsWith("8")
            ? "8-bit"
            : sys.precision
        : undefined,
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (!paletteOpen && e.altKey && /^[1-6]$/.test(e.key)) {
        e.preventDefault();
        goTo(PAGES[Number(e.key) - 1].value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, paletteOpen]);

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
        icon: <BookOpenText />,
        run: () => askInChat({ question: sc.questionId }),
      })),
    ],
    [goTo, askInChat, dark, toggleTheme],
  );

  // Mount on first visit. Reuse the same elements so hidden lists skip navigation renders.
  const chat = useMemo(() => <ChatPage seed={chatSeed} />, [chatSeed]);
  const pages = useMemo(() => ({
    compare: (
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-7 sm:py-6">
          <ComparePlaceholder />
        </div>
      </div>
    ),
    review: <ReviewPage />,
    questions: <QuestionsPage />,
    evaluation: <EvaluationDashboardPage />,
    results: <ResultsPage onAsk={askInChat} />,
  }), [askInChat]);

  const activeNav = PAGES.find((p) => p.value === page) ?? PAGES[0];

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--shell-bg)]">
      {/* Left Architectural Rail */}
      <aside
        aria-label="Navigasi aplikasi"
        className={cn(
          "app-sidebar hidden h-full shrink-0 flex-col overflow-hidden px-3 py-3.5 select-none transition-[width] duration-[240ms] ease-[var(--ease-out)] min-[960px]:flex",
          collapsed ? "w-[68px]" : "w-[244px]",
        )}
      >
        {/* Brand Header */}
        <div className="flex items-start gap-2.5 pl-1">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--cta-bg)] text-[var(--cta-fg)]">
            <BookOpenText className="size-4.5" strokeWidth={1.75} />
          </span>
          <div
            aria-hidden={collapsed}
            className={cn(
              "min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-opacity duration-[150ms] ease-out",
              collapsed ? "pointer-events-none opacity-0" : "opacity-100",
            )}
          >
            <h1 className="truncate text-[13px] leading-snug font-semibold tracking-tight text-slate-900">
              Academic Regulation QA — Model Scaling
            </h1>
            <p className="mt-0.5 truncate text-[10.5px] text-slate-500">IN286 · Fixed RAG Lab</p>
          </div>
        </div>

        {/* Quick Command Search */}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Cari cepat"
            title={`Cari cepat (${MOD_KEY} K)`}
            className="flex h-9 w-full items-center gap-2.5 overflow-hidden rounded-xl border border-[var(--edge)] bg-[var(--frost-bg)] px-[13px] text-xs font-medium text-slate-500 transition-[border-color,color,scale] duration-[var(--dur-quick)] ease-out hover:border-[var(--edge-strong)] hover:text-slate-900 active:scale-[0.98]"
          >
            <Search className="size-4 shrink-0" />
            <span
              aria-hidden={collapsed}
              className={cn(
                "flex min-w-0 flex-1 items-center justify-between whitespace-nowrap transition-opacity duration-[150ms] ease-out",
                collapsed ? "pointer-events-none opacity-0" : "opacity-100",
              )}
            >
              <span>Cari cepat…</span>
              <kbd className="rounded-md border border-[var(--edge)] bg-[var(--inset-bg)] px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                {MOD_KEY} K
              </kbd>
            </span>
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav ref={navRef} aria-label="Halaman utama" className="relative mt-5 flex-1 space-y-5 overflow-x-hidden overflow-y-auto">
          {navPill && (
            <span
              aria-hidden
              className="nav-glide"
              style={{
                height: `${navPill.height}px`,
                transform: `translate3d(0, ${navPill.top}px, 0)`,
              }}
            >
              <span
                className={cn(
                  "absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-[var(--cta-bg)] transition-opacity duration-[150ms] ease-out",
                  collapsed ? "opacity-0" : "opacity-100",
                )}
              />
            </span>
          )}
          {NAV_GROUPS.map((group) => {
            const items = PAGES.filter((p) => p.group === group);
            return (
              <div key={group} className="relative z-10">
                <div className="relative mb-1.5 flex h-4 items-center overflow-hidden">
                  <p
                    aria-hidden={collapsed}
                    className={cn(
                      "eyebrow px-2.5 text-[10px] whitespace-nowrap transition-opacity duration-[150ms] ease-out",
                      collapsed ? "opacity-0" : "opacity-100",
                    )}
                  >
                    {group}
                  </p>
                  <span
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute left-1/2 h-px w-4 -translate-x-1/2 bg-[var(--edge)] transition-opacity duration-[150ms] ease-out",
                      collapsed ? "opacity-100" : "opacity-0",
                    )}
                  />
                </div>
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const active = page === item.value;
                    return (
                      <li key={item.value}>
                        <button
                          ref={(el) => {
                            navBtnRefs.current[item.value] = el;
                          }}
                          type="button"
                          onClick={() => goTo(item.value)}
                          aria-current={active ? "page" : undefined}
                          aria-label={item.label}
                          title={collapsed ? `${item.label} — ${item.hint}` : item.hint}
                          className={cn(
                            "group relative flex h-9 w-full items-center gap-2.5 overflow-hidden rounded-xl border px-[13px] text-[13px] transition-[background-color,border-color,color,scale] duration-[var(--dur-quick)] ease-out active:scale-[0.98]",
                            active
                              ? navPill
                                ? "border-transparent font-semibold text-slate-900"
                                : "border-[var(--edge)] bg-[var(--frost-bg)] font-semibold text-slate-900"
                              : "border-transparent font-medium text-slate-500 hover:bg-[var(--frost-bg)]/55 hover:text-slate-900",
                          )}
                        >
                          {active && !collapsed && !navPill && (
                            <span
                              aria-hidden
                              className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-[var(--cta-bg)]"
                            />
                          )}
                          <span
                            aria-hidden
                            className={cn(
                              "inline-flex shrink-0 transition-colors duration-[var(--dur-quick)] [&>svg]:size-4",
                              active ? "text-slate-900" : "text-slate-400 group-hover:text-slate-700",
                            )}
                          >
                            {item.icon}
                          </span>
                          <span
                            aria-hidden={collapsed}
                            className={cn(
                              "flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap transition-opacity duration-[150ms] ease-out",
                              collapsed ? "pointer-events-none opacity-0" : "opacity-100",
                            )}
                          >
                            <span className="nav-label truncate" data-text={item.label}>
                              {item.label}
                            </span>
                            {item.badge && (
                              <span className="ml-auto rounded-md bg-[var(--inset-bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 tabular-nums">
                                {item.badge}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Bottom Controls: Theme Switch + Collapse */}
        <div className="mt-3 space-y-2.5 border-t border-[var(--edge)] pt-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
                title={dark ? "Mode terang" : "Mode gelap"}
                className="grid size-9 place-items-center rounded-xl border border-[var(--edge)] bg-[var(--frost-bg)] text-slate-600 transition-colors hover:text-slate-900"
              >
                {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Perluas sidebar"
                title="Perluas sidebar"
                className="grid size-9 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-[var(--frost-bg)] hover:text-slate-800"
              >
                <PanelLeftOpen className="size-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Segmented
                stretch
                size="xs"
                ariaLabel="Tema tampilan"
                value={theme}
                onChange={(next) => {
                  if (next !== theme) toggleTheme();
                }}
                options={[
                  { value: "light", label: "Terang", icon: <Sun /> },
                  { value: "dark", label: "Gelap", icon: <Moon /> },
                ]}
              />
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Ciutkan sidebar"
                title="Ciutkan sidebar"
                className="grid size-8 shrink-0 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-[var(--frost-bg)] hover:text-slate-800"
              >
                <PanelLeftClose className="size-4" />
              </button>
            </div>
          )}

          <div
            aria-hidden={collapsed}
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-[200ms] ease-[var(--ease-out)]",
              collapsed ? "pointer-events-none grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
            )}
          >
            <p className="flex min-w-[212px] items-start gap-1.5 overflow-hidden px-1 text-[10.5px] leading-snug text-slate-400">
              <ShieldAlert className="mt-0.5 size-3 shrink-0" />
              <span>Disclaimer: Informational only — always consult the official campus regulation document.</span>
            </p>
          </div>
        </div>
      </aside>

      {/* Elevated Framed Workspace Canvas */}
      <div className="workspace flex min-w-0 flex-1 flex-col overflow-hidden border-[var(--edge)] bg-[var(--stage-bg)] min-[960px]:my-2 min-[960px]:mr-2 min-[960px]:rounded-[20px] min-[960px]:border">
        {/* Minimal Quiet Top Context Strip */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--edge)] px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Buka navigasi dan pencarian"
            className="flex h-9 shrink-0 items-center gap-2 rounded-lg px-1 text-sm font-semibold min-[960px]:hidden"
          >
            <PanelLeftOpen className="size-4" />
            {activeNav.label}
          </button>
          <div className="hidden min-w-0 items-center gap-2 text-xs min-[960px]:flex">
            <span className="font-medium text-slate-500">{activeNav.group}</span>
            <span className="text-slate-300">/</span>
            <span className="truncate font-medium text-slate-800">{activeNav.hint}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--edge)] bg-[var(--frost-bg)] px-2.5 py-0.5 font-mono text-[10.5px] text-slate-500">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span className="max-sm:hidden">Buku Panduan v2024 ·</span> 50 Pasal
            </span>
          </div>
        </header>

        {/* Active Page Stage */}
        <main className="relative isolate min-h-0 flex-1">
          {visited.map((id) => (
            <div key={id} inert={page !== id} aria-hidden={page !== id} className="workspace-page">
              {id === "chat" ? chat : pages[id]}
            </div>
          ))}
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={commands} />
    </div>
  );
}
