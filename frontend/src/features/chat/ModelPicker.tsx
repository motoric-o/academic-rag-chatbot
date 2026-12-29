/**
 * ModelPicker — Liquid Glass popover (`grow` from trigger, `dissolve` on exit).
 * Keyboard: ↑/↓ to move, Enter to pick, Esc to close.
 */

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Cloud, Cpu } from "lucide-react";
import type { ModelInfo } from "../../api/types";
import { usePresence } from "@/lib/motion";
import { cn } from "@/lib/utils";

function paramsLabel(m: ModelInfo) {
  if (m.params_total_b === null) return "";
  if (m.params_active_b !== null && m.params_active_b !== m.params_total_b) {
    return `${m.params_total_b}B · ${m.params_active_b}B aktif`;
  }
  return `${m.params_total_b}B`;
}

export function ModelPicker({
  models,
  value,
  onChange,
}: {
  models: ModelInfo[];
  value: string;
  onChange: (id: string) => void;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const mounted = usePresence(open, 150);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = models.find((m) => m.id === value);
  const label = (current?.name ?? value) || "Model tidak tersedia";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${cursor}`)?.scrollIntoView?.({ block: "nearest" });
  }, [cursor, listId, open]);

  function openList(index = models.findIndex((m) => m.id === value)) {
    if (!models.length) return;
    setCursor(Math.max(0, index));
    setOpen(true);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList(e.key === "ArrowDown" ? 0 : e.key === "ArrowUp" ? models.length - 1 : undefined);
      }
      return;
    }
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown") setCursor((c) => (c + 1) % models.length);
    else if (e.key === "ArrowUp") setCursor((c) => (c - 1 + models.length) % models.length);
    else if (e.key === "Home") setCursor(0);
    else if (e.key === "End") setCursor(models.length - 1);
    else if ((e.key === "Enter" || e.key === " ") && models[cursor]) {
      onChange(models[cursor].id);
      setOpen(false);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        type="button"
        role="combobox"
        aria-label={`Model: ${label}`}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${cursor}` : undefined}
        disabled={!models.length}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openList())}
        className="inline-flex h-7 max-w-[220px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-800 transition-colors duration-[var(--dur-quick)] ease-out hover:bg-[var(--inset-bg)] aria-expanded:bg-[var(--inset-bg)]"
      >
        {current?.provider === "groq" ? (
          <Cloud className="size-3.5 shrink-0 text-slate-500" />
        ) : (
          <Cpu className="size-3.5 shrink-0 text-blue-700" />
        )}
        <span className="truncate" title={label}>{label.split(" (")[0]}</span>
        <ChevronDown
          className={cn(
            "size-3.5 shrink-0 text-slate-400 transition-transform duration-[var(--dur-base)] ease-out",
            open && "rotate-180",
          )}
        />
      </button>

      {mounted && models.length > 0 && (
        <ul
          role="listbox"
          id={listId}
          inert={!open}
          onMouseDown={(e) => e.preventDefault()}
          aria-label="Pilih model"
          data-state={open ? "open" : "closed"}
          className={cn(
            "glass overlay-surface absolute bottom-full left-0 z-40 mb-2 max-h-[min(55dvh,calc(100dvh-13rem))] w-[min(20rem,100cqi-2rem)] origin-bottom-left overflow-y-auto space-y-0.5 rounded-2xl p-1.5",
            !open && "pointer-events-none",
          )}
        >
          {models.map((m, i) => {
            const selected = m.id === value;
            return (
              <li
                key={m.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setCursor(i)}
                onClick={() => {
                  onChange(m.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors duration-[var(--dur-micro)]",
                  i === cursor ? "bg-[var(--inset-bg)]" : "bg-transparent",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg border border-[var(--edge)] bg-[var(--frost-bg)]",
                    m.provider === "groq" ? "text-slate-600" : "text-blue-700",
                  )}
                >
                  {m.provider === "groq" ? <Cloud className="size-4" /> : <Cpu className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-slate-900">{m.name}</span>
                  <span className="block text-[11px] text-slate-500">
                    {paramsLabel(m)} · {m.provider === "groq" ? "server Groq" : m.provider === "local" ? "GPU lokal" : m.provider}
                  </span>
                </span>
                <Check
                  className={cn(
                    "size-4 text-slate-900 transition-opacity duration-[var(--dur-quick)]",
                    selected ? "opacity-100" : "opacity-0",
                  )}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
