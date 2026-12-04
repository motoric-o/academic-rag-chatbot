/**
 * CommandPalette — Ctrl/⌘+K launcher for desktop: jump to a page or send a
 * scenario question straight to Chat. ↑/↓ move, Enter runs, Esc closes.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { usePresence } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}) {
  const mounted = usePresence(open, 220);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setCursor(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => `${i.label} ${i.hint ?? ""} ${i.group}`.toLowerCase().includes(q)) : items;
  }, [query, items]);

  useEffect(() => {
    listRef.current?.querySelector("[data-active='true']")?.scrollIntoView?.({ block: "nearest" });
  }, [cursor]);

  if (!mounted) return null;

  function run(item: CommandItem | undefined) {
    if (!item) return;
    onClose();
    item.run();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") setCursor((c) => Math.min(c + 1, results.length - 1));
    else if (e.key === "ArrowUp") setCursor((c) => Math.max(c - 1, 0));
    else if (e.key === "Enter") run(results[cursor]);
    else return;
    e.preventDefault();
    e.stopPropagation(); // keep Esc from also closing panels underneath
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[13vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat"
      onKeyDown={onKeyDown}
    >
      <div
        className={cn(
          "absolute inset-0 bg-slate-900/15 backdrop-blur-[3px] transition-opacity duration-300 ease-soft",
          open ? "animate-fade" : "opacity-0",
        )}
        onClick={onClose}
      />
      <div
        className={cn(
          "glass relative w-[640px] overflow-hidden rounded-3xl transition-[opacity,transform] duration-200 ease-soft",
          open ? "animate-pop" : "translate-y-1 scale-[0.98] opacity-0",
        )}
      >
        <div className="flex items-center gap-3 border-b border-slate-900/5 px-5 py-4">
          <Search className="size-4 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="Cari halaman atau skenario soal…"
            aria-label="Cari perintah"
            className="flex-1 bg-transparent text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="rounded-md bg-surface/80 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-500 ring-1 ring-slate-900/10">
            Esc
          </kbd>
        </div>

        <ul ref={listRef} role="listbox" aria-label="Hasil" className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-slate-400">Tidak ada yang cocok.</li>}
          {results.map((item, i) => {
            const showGroup = i === 0 || results[i - 1].group !== item.group;
            const active = i === cursor;
            return (
              <li key={item.id} role="presentation">
                {showGroup && <p className="eyebrow px-3 pt-2.5 pb-1.5">{item.group}</p>}
                <div
                  role="option"
                  aria-selected={active}
                  data-active={active}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => run(item)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150",
                    active ? "bg-surface/90 shadow-[0_0_0_1px_rgb(96_128_178/0.14)]" : "bg-transparent",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-150 [&>svg]:size-4",
                      active ? "bg-blue-600 text-white" : "bg-slate-900/5 text-slate-500",
                    )}
                  >
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{item.label}</span>
                    {item.hint && <span className="block truncate text-xs text-slate-500">{item.hint}</span>}
                  </span>
                  {item.shortcut && (
                    <kbd className="rounded-md bg-surface/80 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-500 ring-1 ring-slate-900/10">
                      {item.shortcut}
                    </kbd>
                  )}
                  <CornerDownLeft
                    className={cn("size-3.5 text-slate-400 transition-opacity duration-150", active ? "opacity-100" : "opacity-0")}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-slate-900/5 px-5 py-2.5 text-[11px] text-slate-400">
          <span>↑ ↓ pindah</span>
          <span>Enter pilih</span>
          <span>Esc tutup</span>
        </div>
      </div>
    </div>
  );
}
