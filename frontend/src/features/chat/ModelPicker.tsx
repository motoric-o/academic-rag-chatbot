/**
 * ModelPicker — frosted listbox popover replacing the native <select>.
 * Keyboard: ↑/↓ to move, Enter to pick, Esc to close.
 */

import { useEffect, useRef, useState } from "react";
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
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const mounted = usePresence(open, 220);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = models.find((m) => m.id === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function openList() {
    setCursor(Math.max(0, models.findIndex((m) => m.id === value)));
    setOpen(true);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown") setCursor((c) => (c + 1) % models.length);
    else if (e.key === "ArrowUp") setCursor((c) => (c - 1 + models.length) % models.length);
    else if (e.key === "Enter" && models[cursor]) {
      onChange(models[cursor].id);
      setOpen(false);
    } else return;
    e.preventDefault();
  }

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openList())}
        className="inline-flex h-8 max-w-[220px] items-center gap-2 rounded-lg px-2 text-xs font-semibold text-slate-800 transition-colors duration-300 hover:bg-surface/75"
      >
        {current?.provider === "groq" ? (
          <Cloud className="size-3.5 text-violet-500" />
        ) : (
          <Cpu className="size-3.5 text-blue-500" />
        )}
        <span className="truncate">{current?.name ?? value}</span>
        <ChevronDown
          className={cn("size-3.5 text-slate-400 transition-transform duration-300 ease-glide", open && "rotate-180")}
        />
      </button>

      {mounted && models.length > 0 && (
        <ul
          role="listbox"
          aria-label="Pilih model"
          className={cn(
            "glass absolute bottom-full left-0 z-40 mb-2 w-80 origin-bottom-left space-y-0.5 rounded-2xl p-1.5",
            open ? "animate-pop" : "pointer-events-none opacity-0 transition-opacity duration-200",
          )}
        >
          {models.map((m, i) => {
            const selected = m.id === value;
            return (
              <li
                key={m.id}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setCursor(i)}
                onClick={() => {
                  onChange(m.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition-colors duration-200",
                  i === cursor ? "bg-surface/85" : "bg-transparent",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg",
                    m.provider === "groq" ? "bg-violet-100 text-violet-600" : "bg-sky-100 text-blue-600",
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
                    "size-4 text-blue-600 transition-opacity duration-200",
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
