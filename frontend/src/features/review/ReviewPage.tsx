import { useEffect, useMemo, useState } from "react";
import { CheckCheck, Flag, Languages, LoaderCircle, Pencil, RefreshCw, Search, X } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { DiffViewer } from "./DiffViewer";
import {
  fetchReviewSections,
  saveSectionReview,
  type CorpusReviewResponse,
  type CorpusReviewSection,
} from "./reviewClient";

type FilterMode = "priority" | "all" | "pending" | "changed";
type ViewMode = "diff" | "side-by-side" | "clean";

const ERROR_TYPES = [
  "mistranslation",
  "numeric_or_date",
  "modal_verb",
  "glossary_mismatch",
  "omission",
  "hallucination",
  "table_layout",
];

function StatusBadge({ section }: { section: CorpusReviewSection }) {
  const base = "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold";
  if (!section.review) return <span className={cn(base, "bg-slate-200/70 text-slate-600")}>Pending</span>;
  if (section.review.status === "approved")
    return <span className={cn(base, "bg-emerald-100 text-emerald-700")}>Approved</span>;
  if (section.review.status === "corrected")
    return <span className={cn(base, "bg-amber-100 text-amber-800")}>Corrected</span>;
  return <span className={cn(base, "bg-rose-100 text-rose-700")}>Flagged</span>;
}

function Progress({ label, value, pct }: { label: string; value: string; pct: number | null }) {
  return (
    <div className="min-w-32">
      <div className="flex items-baseline justify-between gap-3 text-[11px]">
        <span className="font-medium text-slate-500">{label}</span>
        <span className="font-semibold text-slate-900 tabular-nums">{value}</span>
      </div>
      <div className="frost-inset mt-1 h-1.5 overflow-hidden rounded-full">
        {pct !== null && (
          <div
            className="h-full origin-left animate-reveal-x rounded-full bg-gradient-to-r from-sky-400 to-blue-600"
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        )}
      </div>
    </div>
  );
}

function TextCard({ title, text, sans = false }: { title: string; text: string; sans?: boolean }) {
  return (
    <div className="frost rounded-3xl p-5">
      <h4 className="eyebrow mb-2.5">{title}</h4>
      <pre
        className={cn(
          "leading-relaxed whitespace-pre-wrap text-slate-800",
          sans ? "font-sans text-sm" : "font-mono text-xs",
        )}
      >
        {text}
      </pre>
    </div>
  );
}

export function ReviewPage() {
  const [data, setData] = useState<CorpusReviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>("priority");
  const [viewMode, setViewMode] = useState<ViewMode>("diff");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Interactive edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editText, setEditText] = useState("");
  const [editStatus, setEditStatus] = useState<"corrected" | "flagged">("corrected");
  const [editErrorType, setEditErrorType] = useState("mistranslation");
  const [editSourceExcerpt, setEditSourceExcerpt] = useState("");
  const [editDraftExcerpt, setEditDraftExcerpt] = useState("");
  const [editCorrectedExcerpt, setEditCorrectedExcerpt] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const res = await fetchReviewSections();
      setData(res);
      if (res.sections.length > 0 && !selectedId) {
        const firstPriority = res.sections.find((s) => s.is_priority) ?? res.sections[0];
        setSelectedId(firstPriority.section_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load review sections");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredSections = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.sections.filter((s) => {
      if (filter === "priority" && !s.is_priority) return false;
      if (filter === "pending" && s.review !== null) return false;
      if (filter === "changed" && !s.has_changes) return false;
      if (q) {
        const hay = `${s.section_id} ${s.id_title} ${s.draft_title} ${s.reviewed_title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, filter, search]);

  const selected = useMemo(() => {
    if (!data) return null;
    return data.sections.find((s) => s.section_id === selectedId) ?? filteredSections[0] ?? null;
  }, [data, selectedId, filteredSections]);

  function openEditor(sec: CorpusReviewSection) {
    setEditTitle(sec.reviewed_title);
    setEditText(sec.reviewed_text);
    setEditStatus(sec.review?.status === "flagged" ? "flagged" : "corrected");
    setEditErrorType(sec.review && sec.review.error_type !== "none" ? sec.review.error_type : "mistranslation");
    setEditSourceExcerpt(sec.review?.source_excerpt ?? "");
    setEditDraftExcerpt(sec.review?.draft_en_excerpt ?? "");
    setEditCorrectedExcerpt(sec.review?.corrected_en_excerpt ?? "");
    setEditNotes(sec.review?.notes ?? "");
    setSaveMessage(null);
    setIsEditing(true);
  }

  async function handleQuickApprove(sec: CorpusReviewSection) {
    setSaving(true);
    setSaveMessage(null);
    try {
      const updated = await saveSectionReview({
        section_id: sec.section_id,
        reviewer: "A",
        status: "approved",
        error_type: "none",
        source_excerpt: "",
        draft_en_excerpt: "",
        corrected_en_excerpt: "",
        reviewed_title: sec.reviewed_title,
        reviewed_text: sec.reviewed_text,
        notes: "Verified by Member A against Indonesian source",
      });
      setSaveMessage(`Approved section ${updated.section_id}`);
      await load();
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const updated = await saveSectionReview({
        section_id: selected.section_id,
        reviewer: "A",
        status: editStatus,
        error_type: editErrorType,
        source_excerpt: editSourceExcerpt,
        draft_en_excerpt: editDraftExcerpt,
        corrected_en_excerpt: editCorrectedExcerpt,
        reviewed_title: editTitle,
        reviewed_text: editText,
        notes: editNotes,
      });
      setIsEditing(false);
      setSaveMessage(`Saved ${updated.review?.status} review for ${updated.section_id}`);
      await load();
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  if (!data) {
    return (
      <div className="mx-auto flex max-w-4xl items-center gap-2 p-6 text-sm text-slate-500">
        <LoaderCircle className="size-4 animate-spin text-blue-500 [animation-duration:1.4s]" />
        Loading bilingual corpus review...
      </div>
    );
  }

  if (!data.available) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-2xl bg-amber-50/85 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          {data.message ?? "Corpus draft files are not available in .tmp/."}
        </div>
      </div>
    );
  }

  const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden px-6 pt-2 pb-4">
      {/* Top progress bar */}
      <header className="frost flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-[0_8px_18px_-8px_rgb(37_99_235/0.6)]">
            <Languages className="size-4.5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Bilingual Corpus Review</h2>
            <p className="text-[11px] text-slate-500">Bandingkan sumber Indonesia, draf, dan versi tinjauan.</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <Progress
            label="Reviewed"
            value={`${data.reviewed_count}/${data.total_sections}`}
            pct={pct(data.reviewed_count, data.total_sections)}
          />
          <Progress
            label="Priority (16)"
            value={`${data.priority_reviewed}/${data.priority_total}`}
            pct={pct(data.priority_reviewed, data.priority_total)}
          />
          <Progress
            label="Error rate"
            value={data.error_rate !== null ? `${(data.error_rate * 100).toFixed(1)}%` : "n/a"}
            pct={data.error_rate !== null ? data.error_rate * 100 : null}
          />
        </div>

        <div className="flex items-center gap-2">
          <Segmented
            ariaLabel="Mode tampilan"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "diff", label: "Diff", title: "Diff (Draft → Reviewed)" },
              { value: "side-by-side", label: "Side-by-Side", title: "ID | Draft | Reviewed" },
              { value: "clean", label: "Clean", title: "Clean Reviewed" },
            ]}
          />
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh"
            title="Refresh"
            className="btn-ghost size-8 rounded-lg p-0"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>
      </header>

      {/* Main split */}
      <div className="flex min-h-0 flex-1 gap-4">
        {/* Sidebar */}
        <aside className="frost flex w-80 shrink-0 flex-col overflow-hidden rounded-3xl">
          <div className="space-y-2.5 border-b border-slate-900/5 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label="Filter sections"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search section ID or title..."
                className="field py-1.5 pl-8 text-xs"
              />
            </div>
            <Segmented
              stretch
              size="xs"
              ariaLabel="Filter bagian"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "priority", label: "Priority" },
                { value: "all", label: "All" },
                { value: "pending", label: "Pending" },
                { value: "changed", label: "Changed" },
              ]}
            />
          </div>

          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {filteredSections.length === 0 && (
              <li className="px-3 py-6 text-center text-xs text-slate-400">Tidak ada bagian yang cocok.</li>
            )}
            {filteredSections.map((sec) => {
              const active = selected?.section_id === sec.section_id;
              return (
                <li key={sec.section_id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(sec.section_id);
                      setIsEditing(false);
                      setSaveMessage(null);
                    }}
                    className={cn(
                      "relative w-full rounded-2xl px-3 py-2.5 text-left transition-[background-color,box-shadow] duration-300 ease-soft",
                      active
                        ? "bg-surface shadow-[0_0_0_1px_rgb(96_128_178/0.16),0_8px_18px_-12px_rgb(30_64_120/0.35)]"
                        : "hover:bg-surface/60",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-3 bottom-3 left-0 w-[3px] origin-center rounded-full bg-blue-500 transition-[opacity,transform] duration-300 ease-glide",
                        active ? "scale-y-100 opacity-100" : "scale-y-50 opacity-0",
                      )}
                    />
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 font-mono text-xs font-semibold text-slate-900">
                        §{sec.section_id}
                        {sec.is_priority && (
                          <span className="rounded bg-indigo-500/10 px-1 py-0.5 font-sans text-[10px] font-semibold text-indigo-700">
                            Priority
                          </span>
                        )}
                        {sec.has_changes && (
                          <span className="rounded bg-amber-100 px-1 py-0.5 font-sans text-[10px] font-semibold text-amber-800">
                            Changed
                          </span>
                        )}
                      </span>
                      <StatusBadge section={sec} />
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-700">{sec.reviewed_title || sec.id_title}</p>
                    <p className="text-[10px] text-slate-400">
                      p.{sec.page_start}–{sec.page_end}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Reading & diff pane */}
        <section className="min-h-0 flex-1 overflow-y-auto pr-1">
          {!selected ? (
            <p className="text-sm text-slate-500">No sections match the current filter.</p>
          ) : (
            <div className=" space-y-4 pb-2">
              {/* Section header + actions */}
              <div className="frost flex flex-wrap items-start justify-between gap-3 rounded-3xl p-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      §{selected.section_id} — {selected.reviewed_title || selected.id_title}
                    </h3>
                    <StatusBadge section={selected} />
                    {selected.has_changes && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        Edited vs. Draft
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Indonesian: <em>{selected.id_title}</em> · Pages {selected.page_start}–{selected.page_end}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleQuickApprove(selected)}
                    className="btn-primary h-9 rounded-xl px-3.5 text-xs [background-image:linear-gradient(180deg,#22c08a,#0f9b6c)] shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_0_0_1px_rgb(4_120_87/0.5),0_8px_18px_-8px_rgb(5_150_105/0.55)]"
                  >
                    <CheckCheck className="size-3.5" /> Approve Section
                  </button>
                  <button
                    type="button"
                    onClick={() => (isEditing ? setIsEditing(false) : openEditor(selected))}
                    className="btn-ghost h-9 rounded-xl px-3.5"
                  >
                    {isEditing ? <X className="size-3.5" /> : <Pencil className="size-3.5" />}
                    {isEditing ? "Cancel Edit" : "Edit / Log Correction"}
                  </button>
                </div>
              </div>

              {saveMessage && (
                <div className="animate-rise rounded-2xl bg-blue-50/85 px-4 py-2.5 text-xs text-blue-900 ring-1 ring-blue-200/80">
                  {saveMessage}
                </div>
              )}

              {/* Logged review metadata */}
              {selected.review && (
                <div className="frost flex flex-wrap gap-x-5 gap-y-1 rounded-2xl px-4 py-3 text-xs text-slate-700">
                  <span>
                    <span className="text-slate-400">Reviewer</span> <strong>{selected.review.reviewer}</strong>
                  </span>
                  <span>
                    <span className="text-slate-400">Date</span> <strong>{selected.review.review_date}</strong>
                  </span>
                  <span>
                    <span className="text-slate-400">Error type</span> <strong>{selected.review.error_type}</strong>
                  </span>
                  {selected.review.notes && (
                    <span>
                      <span className="text-slate-400">Notes</span> {selected.review.notes}
                    </span>
                  )}
                </div>
              )}

              {/* Interactive editor */}
              {isEditing && (
                <form
                  onSubmit={handleSaveEdit}
                  className="frost animate-rise space-y-4 rounded-3xl p-5 text-xs ring-1 ring-blue-300/50"
                >
                  <h4 className="text-sm font-semibold text-slate-900">
                    Edit Reviewed Section &amp; Log to review_log.csv
                  </h4>
                  <div className="flex flex-wrap items-center gap-6">
                    <div className="space-y-1.5">
                      <span className="font-medium text-slate-600">Status</span>
                      <div>
                        <Segmented
                          ariaLabel="Status"
                          value={editStatus}
                          onChange={setEditStatus}
                          options={[
                            { value: "corrected", label: "corrected", icon: <Pencil /> },
                            { value: "flagged", label: "flagged", icon: <Flag /> },
                          ]}
                        />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span className="font-medium text-slate-600">Error Type</span>
                      <div className="flex flex-wrap gap-1" role="group" aria-label="Error Type">
                        {ERROR_TYPES.map((t) => (
                          <button
                            key={t}
                            type="button"
                            aria-pressed={editErrorType === t}
                            onClick={() => setEditErrorType(t)}
                            className={cn(
                              "rounded-full px-2.5 py-1 font-mono text-[11px] transition-[background-color,color,box-shadow] duration-300 ease-soft",
                              editErrorType === t
                                ? "bg-blue-600 text-white shadow-[0_6px_14px_-6px_rgb(37_99_235/0.7)]"
                                : "bg-surface/70 text-slate-600 ring-1 ring-slate-900/5 hover:bg-surface",
                            )}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <label className="block space-y-1.5">
                    <span className="font-medium text-slate-600">Reviewed Title</span>
                    <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="field text-xs" />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-medium text-slate-600">Reviewed Text</span>
                    <textarea
                      rows={8}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="field font-mono text-xs leading-relaxed"
                    />
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Source excerpt (required for corrected)"
                      value={editSourceExcerpt}
                      onChange={(e) => setEditSourceExcerpt(e.target.value)}
                      className="field text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Draft EN excerpt"
                      value={editDraftExcerpt}
                      onChange={(e) => setEditDraftExcerpt(e.target.value)}
                      className="field text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Corrected EN excerpt"
                      value={editCorrectedExcerpt}
                      onChange={(e) => setEditCorrectedExcerpt(e.target.value)}
                      className="field text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Notes"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="field text-xs"
                  />
                  <button type="submit" disabled={saving} className="btn-primary">
                    {saving ? "Saving..." : "Save Correction"}
                  </button>
                </form>
              )}

              {/* Content views */}
              {viewMode === "diff" && (
                <div className="grid grid-cols-2 gap-4">
                  <TextCard title="Indonesian Source" text={selected.id_text || "(empty section)"} />
                  <DiffViewer
                    draft={selected.draft_text}
                    reviewed={selected.reviewed_text}
                    onRevertHunk={(text) => {
                      openEditor(selected);
                      setEditText(text);
                      setSaveMessage("Satu perubahan dikembalikan ke draft di editor. Tekan Save Correction untuk mencatatnya.");
                    }}
                  />
                </div>
              )}

              {viewMode === "side-by-side" && (
                <div className="grid grid-cols-3 gap-4">
                  <TextCard title="Indonesian Source" text={selected.id_text || "(empty)"} />
                  <TextCard title="English Draft" text={selected.draft_text || "(empty)"} />
                  <TextCard title="English Reviewed" text={selected.reviewed_text || "(empty)"} />
                </div>
              )}

              {viewMode === "clean" && (
                <div className="">
                  <TextCard title="Clean Reviewed English" text={selected.reviewed_text || "(empty section)"} sans />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
