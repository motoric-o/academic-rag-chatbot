/**
 * CommandPalette — Ctrl/⌘+K launcher (Liquid Glass `rise` + `dissolve` verbs).
 * Uses the native modal layer and the Liquid Glass dialog transition.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  const mounted = usePresence(open, 150);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const selection = useRef<CommandItem | undefined>(undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!mounted || !dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [mounted]);

  useEffect(() => {
    // Run commands after the native modal has restored focus and lifted inertness.
    if (!mounted) {
      const item = selection.current;
      selection.current = undefined;
      item?.run();
    }
    if (!open) return;
    selection.current = undefined;
    setQuery("");
    setCursor(0);
  }, [mounted, open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => `${i.label} ${i.hint ?? ""} ${i.group}`.toLowerCase().includes(q)) : items;
  }, [query, items]);

  useEffect(() => {
    listRef.current?.querySelector("[data-active='true']")?.scrollIntoView?.({ block: "nearest" });
  }, [cursor, query]);

  if (!mounted) return null;

  function run(item: CommandItem | undefined) {
    if (!item || !open) return;
    selection.current = item;
    onClose();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Tab") e.preventDefault(); // The combobox is the only tab stop.
    else if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") setCursor((c) => Math.min(c + 1, Math.max(0, results.length - 1)));
    else if (e.key === "ArrowUp") setCursor((c) => Math.max(c - 1, 0));
    else if (e.key === "Enter") run(results[cursor]);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  return (
    <dialog
      ref={dialogRef}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-start justify-center bg-transparent px-4 pt-[12dvh] text-slate-800 open:flex backdrop:bg-transparent"
      role="dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label="Pencarian cepat"
      onKeyDown={onKeyDown}
    >
      <div
        data-state={open ? "open" : "closed"}
        className="fade-ok overlay-scrim absolute inset-0 bg-black/25 dark:bg-black/45"
        onClick={onClose}
      />
      <div
        data-state={open ? "open" : "closed"}
        className={cn(
          "glass overlay-surface relative w-full max-w-[600px] overflow-hidden rounded-2xl",
          !open && "pointer-events-none",
        )}
      >
        <div className="flex items-center gap-3 border-b border-[var(--edge)] px-4 py-3.5">
          <Search className="size-4 shrink-0 text-slate-400" />
          <input
            role="combobox"
            aria-controls="command-results"
            aria-expanded={open}
            aria-activedescendant={results[cursor] ? `command-${results[cursor].id}` : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="Cari halaman atau skenario soal…"
            aria-label="Cari perintah"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="rounded-md border border-[var(--edge)] bg-[var(--inset-bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
            Esc
          </kbd>
        </div>

        <ul ref={listRef} id="command-results" role="listbox" aria-label="Hasil" className="max-h-[52vh] overflow-y-auto p-1.5">
          {results.length === 0 && (
            <li className="px-3 py-8 text-center text-sm text-slate-400">Tidak ada yang cocok.</li>
          )}
          {results.map((item, i) => {
            const showGroup = i === 0 || results[i - 1].group !== item.group;
            const active = i === cursor;
            return (
              <li key={item.id} role="presentation">
                {showGroup && <p className="eyebrow px-3 pt-2.5 pb-1">{item.group}</p>}
                <div
                  role="option"
                  id={`command-${item.id}`}
                  aria-selected={active}
                  data-active={active}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => run(item)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-[var(--dur-micro)] ease-standard",
                    active ? "bg-[var(--inset-bg)]" : "bg-transparent",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-lg border transition-colors duration-[var(--dur-micro)] [&>svg]:size-4",
                      active
                        ? "border-transparent bg-[var(--cta-bg)] text-[var(--cta-fg)]"
                        : "border-[var(--edge)] bg-[var(--frost-bg)] text-slate-500",
                    )}
                  >
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{item.label}</span>
                    {item.hint && <span className="block truncate text-xs text-slate-500">{item.hint}</span>}
                  </span>
                  {item.shortcut && (
                    <kbd className="rounded-md border border-[var(--edge)] bg-[var(--frost-bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                      {item.shortcut}
                    </kbd>
                  )}
                  <CornerDownLeft
                    className={cn(
                      "size-3.5 text-slate-400 transition-opacity duration-[var(--dur-micro)]",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <p className="border-t border-[var(--edge)] px-4 py-2 text-xs text-slate-600 min-[960px]:hidden">
          Untuk informasi saja. Selalu cek dokumen peraturan resmi kampus.
        </p>
        <div className="hidden items-center gap-4 border-t border-[var(--edge)] px-4 py-2 text-[11px] text-slate-400 min-[960px]:flex">
          <span>↑ ↓ pindah</span>
          <span>Enter pilih</span>
          <span>Esc tutup</span>
        </div>
      </div>
    </dialog>
  );
}
