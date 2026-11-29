import { useEffect, useMemo, useState } from "react";
import { computeWordDiff } from "./diff";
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
  if (!section.review) {
    return (
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
        Pending
      </span>
    );
  }
  if (section.review.status === "approved") {
    return (
      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
        Approved
      </span>
    );
  }
  if (section.review.status === "corrected") {
    return (
      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
        Corrected
      </span>
    );
  }
  return (
    <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700">
      Flagged
    </span>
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
    return (
      data.sections.find((s) => s.section_id === selectedId) ??
      filteredSections[0] ??
      null
    );
  }, [data, selectedId, filteredSections]);

  function openEditor(sec: CorpusReviewSection) {
    setEditTitle(sec.reviewed_title);
    setEditText(sec.reviewed_text);
    setEditStatus(sec.review?.status === "flagged" ? "flagged" : "corrected");
    setEditErrorType(
      sec.review && sec.review.error_type !== "none"
        ? sec.review.error_type
        : "mistranslation",
    );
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

  if (error) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-sm text-slate-500">
        Loading bilingual corpus review...
      </div>
    );
  }

  if (!data.available) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {data.message ?? "Corpus draft files are not available in .tmp/."}
        </div>
      </div>
    );
  }

  const diffSegments = selected
    ? computeWordDiff(selected.draft_text, selected.reviewed_text)
    : [];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-50">
      {/* Top Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Bilingual Corpus Review
          </h2>
          <span className="text-slate-600">
            <strong>Reviewed:</strong> {data.reviewed_count}/{data.total_sections}
          </span>
          <span className="text-slate-600">
            <strong>Priority (16):</strong> {data.priority_reviewed}/{data.priority_total}
          </span>
          <span className="text-slate-600">
            <strong>Error rate:</strong>{" "}
            {data.error_rate !== null ? `${(data.error_rate * 100).toFixed(1)}%` : "n/a"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
            {(["diff", "side-by-side", "clean"] as ViewMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  viewMode === m
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m === "diff"
                  ? "Diff (Draft → Reviewed)"
                  : m === "side-by-side"
                    ? "Side-by-Side (ID | Draft | Reviewed)"
                    : "Clean Reviewed"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="flex w-80 shrink-0 flex-col border-r border-slate-200 bg-white">
          <div className="space-y-2 border-b border-slate-200 p-3">
            <input
              type="search"
              aria-label="Filter sections"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search section ID or title..."
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ["priority", "Priority"],
                  ["all", "All"],
                  ["pending", "Pending"],
                  ["changed", "Changed"],
                ] as [FilterMode, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded px-2 py-1 text-[11px] font-medium ${
                    filter === key
                      ? "bg-blue-50 text-blue-700"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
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
                    className={`w-full px-3 py-2.5 text-left transition-colors ${
                      active ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        §{sec.section_id}
                        {sec.is_priority && (
                          <span className="ml-1.5 rounded bg-indigo-50 px-1 py-0.5 font-sans text-[10px] font-medium text-indigo-700">
                            Priority
                          </span>
                        )}
                        {sec.has_changes && (
                          <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 font-sans text-[10px] font-medium text-amber-800">
                            Changed
                          </span>
                        )}
                      </span>
                      <StatusBadge section={sec} />
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-700">
                      {sec.reviewed_title || sec.id_title}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      p.{sec.page_start}–{sec.page_end}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Right Reading & Diff Pane */}
        <section className="flex-1 overflow-y-auto p-5">
          {!selected ? (
            <p className="text-sm text-slate-500">No sections match the current filter.</p>
          ) : (
            <div className="space-y-4">
              {/* Section Header + Actions */}
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      §{selected.section_id} — {selected.reviewed_title || selected.id_title}
                    </h3>
                    <StatusBadge section={selected} />
                    {selected.has_changes && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        Edited vs. Draft
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Indonesian: <em>{selected.id_title}</em> · Pages {selected.page_start}–{selected.page_end}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleQuickApprove(selected)}
                    className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Approve Section
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      isEditing ? setIsEditing(false) : openEditor(selected)
                    }
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {isEditing ? "Cancel Edit" : "Edit / Log Correction"}
                  </button>
                </div>
              </div>

              {saveMessage && (
                <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                  {saveMessage}
                </div>
              )}

              {/* Logged Review Metadata */}
              {selected.review && (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
                  <div className="flex flex-wrap gap-4">
                    <span>
                      <strong>Reviewer:</strong> {selected.review.reviewer}
                    </span>
                    <span>
                      <strong>Date:</strong> {selected.review.review_date}
                    </span>
                    <span>
                      <strong>Error type:</strong> {selected.review.error_type}
                    </span>
                    {selected.review.notes && (
                      <span>
                        <strong>Notes:</strong> {selected.review.notes}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Interactive Editor */}
              {isEditing && (
                <form
                  onSubmit={handleSaveEdit}
                  className="space-y-3 rounded-lg border border-blue-200 bg-white p-4 text-xs"
                >
                  <h4 className="text-sm font-semibold text-slate-900">
                    Edit Reviewed Section &amp; Log to review_log.csv
                  </h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="font-medium text-slate-700">Status</span>
                      <select
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as "corrected" | "flagged")
                        }
                        className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
                      >
                        <option value="corrected">corrected</option>
                        <option value="flagged">flagged</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="font-medium text-slate-700">Error Type</span>
                      <select
                        value={editErrorType}
                        onChange={(e) => setEditErrorType(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
                      >
                        {ERROR_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block">
                    <span className="font-medium text-slate-700">Reviewed Title</span>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Reviewed Text</span>
                    <textarea
                      rows={8}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 p-2.5 font-mono text-xs"
                    />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Source excerpt (required for corrected)"
                      value={editSourceExcerpt}
                      onChange={(e) => setEditSourceExcerpt(e.target.value)}
                      className="rounded border border-slate-300 px-2 py-1.5"
                    />
                    <input
                      type="text"
                      placeholder="Draft EN excerpt"
                      value={editDraftExcerpt}
                      onChange={(e) => setEditDraftExcerpt(e.target.value)}
                      className="rounded border border-slate-300 px-2 py-1.5"
                    />
                    <input
                      type="text"
                      placeholder="Corrected EN excerpt"
                      value={editCorrectedExcerpt}
                      onChange={(e) => setEditCorrectedExcerpt(e.target.value)}
                      className="rounded border border-slate-300 px-2 py-1.5"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Notes"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-md bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save Correction"}
                  </button>
                </form>
              )}

              {/* Content Views */}
              {viewMode === "diff" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Indonesian Source
                    </h4>
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                      {selected.id_text || "(empty section)"}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      English Diff (Draft → Reviewed)
                    </h4>
                    <div className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                      {diffSegments.length === 0 ? (
                        <span className="text-slate-400">(empty section)</span>
                      ) : (
                        diffSegments.map((seg, idx) =>
                          seg.type === "removed" ? (
                            <del
                              key={idx}
                              className="rounded bg-red-100 px-0.5 text-red-800 line-through"
                            >
                              {seg.text}
                            </del>
                          ) : seg.type === "added" ? (
                            <ins
                              key={idx}
                              className="rounded bg-emerald-100 px-0.5 text-emerald-900 no-underline"
                            >
                              {seg.text}
                            </ins>
                          ) : (
                            <span key={idx}>{seg.text}</span>
                          ),
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}

              {viewMode === "side-by-side" && (
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Indonesian Source
                    </h4>
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                      {selected.id_text || "(empty)"}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      English Draft
                    </h4>
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                      {selected.draft_text || "(empty)"}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      English Reviewed
                    </h4>
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                      {selected.reviewed_text || "(empty)"}
                    </pre>
                  </div>
                </div>
              )}

              {viewMode === "clean" && (
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Clean Reviewed English
                  </h4>
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">
                    {selected.reviewed_text || "(empty section)"}
                  </pre>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
