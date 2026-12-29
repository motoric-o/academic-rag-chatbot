import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { loadSourceLocator, type SourceLocatorData } from "@/lib/sourceTrail";
import { flowText } from "./flowText";
import { DiffViewer } from "./DiffViewer";
import {
  fetchReviewSections,
  saveSectionReview,
  type CorpusReviewResponse,
  type CorpusReviewSection,
} from "./reviewClient";

type FilterMode = "priority" | "all" | "pending" | "changed";
type ViewMode = "diff" | "side-by-side" | "clean";

const ERROR_TYPES: Record<string, string> = {
  mistranslation: "Salah arti",
  numeric_or_date: "Angka atau tanggal",
  modal_verb: "Wajib/boleh tertukar",
  glossary_mismatch: "Istilah tidak seragam",
  omission: "Ada yang terlewat",
  hallucination: "Ada tambahan",
  table_layout: "Susunan tabel",
};

type State = "approved" | "corrected" | "flagged" | "waiting";
const STATE: Record<State, string> = {
  approved: "Sudah sesuai",
  corrected: "Diperbaiki",
  flagged: "Perlu dilihat lagi",
  waiting: "Belum dicocokkan",
};
const stateOf = (s: CorpusReviewSection): State => (s.review ? s.review.status : "waiting") as State;
const FILL: Record<State, string | undefined> = { approved: "benar", corrected: "benar", flagged: "kurang", waiting: undefined };
const DATE = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" });

function TextColumn({ title, text, lang }: { title: string; text: string; lang: "id" | "en" }) {
  return (
    <div>
      <h4 className="review-column-title">{title}</h4>
      <p lang={lang} className="review-text">{lang === "id" ? flowText(text) : text}</p>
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
  const [reviewer, setReviewer] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [places, setPlaces] = useState<SourceLocatorData | null>(null);
  useEffect(() => {
    let alive = true;
    loadSourceLocator().then((d) => alive && setPlaces(d), () => undefined);
    return () => { alive = false; };
  }, []);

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
      setError(err instanceof Error ? err.message : "Gagal memuat terjemahan.");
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

  const selected = filteredSections.find((s) => s.section_id === selectedId) ?? filteredSections[0];
  const local = data?.offline_fallback;
  useEffect(() => {
    if (!isEditing && !(local && data?.reviewed_count)) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isEditing, local, data?.reviewed_count]);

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
    setSaveError(null);
    setIsEditing(true);
  }

  async function handleQuickApprove(sec: CorpusReviewSection) {
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const updated = await saveSectionReview({
        section_id: sec.section_id,
        reviewer,
        status: "approved",
        error_type: "none",
        source_excerpt: "",
        draft_en_excerpt: "",
        corrected_en_excerpt: "",
        reviewed_title: sec.reviewed_title,
        reviewed_text: sec.reviewed_text,
        notes: "",
      }, local ? sec : undefined);
      setSaveMessage(local ? `Pasal ${updated.section_id} disetujui di tab ini saja.` : `Pasal ${updated.section_id} disetujui.`);
      await load();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const updated = await saveSectionReview({
        section_id: selected.section_id,
        reviewer,
        status: editStatus,
        error_type: editErrorType,
        source_excerpt: editSourceExcerpt,
        draft_en_excerpt: editDraftExcerpt,
        corrected_en_excerpt: editCorrectedExcerpt,
        reviewed_title: editTitle,
        reviewed_text: editText,
        notes: editNotes,
      }, local ? selected : undefined);
      setIsEditing(false);
      setSaveMessage(local ? `Koreksi pasal ${updated.section_id} tersimpan di tab ini saja.` : `Koreksi pasal ${updated.section_id} tersimpan.`);
      await load();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  if (!data) {
    return (
      <p className="flex items-center gap-2 px-4 pt-8 text-[15px] text-slate-500 sm:px-8">
        <LoaderCircle className="size-4 animate-spin [animation-duration:1.4s]" /> Memuat terjemahan…
      </p>
    );
  }

  if (!data.available) {
    return (
      <p className="max-w-[60ch] px-4 pt-8 text-[15px] text-slate-600 sm:px-8">
        Naskah terjemahannya tidak ada di komputer ini, jadi belum bisa dicocokkan.
      </p>
    );
  }

  const choose = (id: string) => {
    setSelectedId(id);
    setIsEditing(false);
    setSaveMessage(null);
    setSaveError(null);
  };
  const count = (state: State) => data.sections.filter((s) => stateOf(s) === state).length;
  const done = data.reviewed_count === data.total_sections;
  const busy = isEditing || saving;
  const place = selected && places?.sections[selected.section_id];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8">
        <h2 className="font-editorial text-[clamp(1.9rem,3vw,2.5rem)] leading-tight text-slate-900">
          {done ? `Semua ${data.total_sections} pasal sudah dicocokkan` : `${data.reviewed_count} dari ${data.total_sections} pasal sudah dicocokkan`}
        </h2>
        <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-slate-500">
          Buku panduan diterjemahkan ke bahasa Inggris untuk pengujian. Di sini tiap pasal dibandingkan dengan aslinya.
          {local && " Server tinjauan tidak terhubung, jadi perubahan hanya ada di tab ini dan hilang saat dimuat ulang."}
        </p>

        <div className="mt-8 flex flex-wrap gap-1" role="group" aria-label="Semua pasal" inert={busy}>
          {data.sections.map((sec) => (
            <button key={sec.section_id} type="button" data-mark={FILL[stateOf(sec)]} data-fixed={stateOf(sec) === "corrected" || undefined}
              aria-current={sec.section_id === selected?.section_id || undefined}
              title={`Pasal ${sec.section_id}, ${sec.id_title}`}
              aria-label={`Lembar ${sec.section_id}, ${sec.id_title}: ${STATE[stateOf(sec)]}`}
              onClick={() => { setFilter("all"); setSearch(""); choose(sec.section_id); }}
              className="sheet-cell score-cell" style={{ width: 26, height: 36 }} />
          ))}
        </div>
        <p className="results-legend !mt-4">
          {(["approved", "corrected", "flagged", "waiting"] as State[]).filter((k) => count(k) > 0).map((k) => (
            <span key={k}><i aria-hidden data-mark={FILL[k]} data-fixed={k === "corrected" || undefined} className="sheet-cell" /> {STATE[k]} <b className="tabular-nums">{count(k)}</b></span>
          ))}
        </p>

        <div className="mt-10 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
          <aside inert={busy} className="inert:opacity-60 lg:sticky lg:top-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input type="search" aria-label="Cari pasal" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor atau judul…" className="field h-11 pr-3 pl-10 text-[15px]" />
            </div>
            <div className="mt-1 -ml-2.5 flex flex-wrap text-[14px]" role="group" aria-label="Saring pasal">
              {([["priority", "Terpenting"], ["all", "Semua"], ["changed", "Diubah"], ["pending", "Belum"]] as [FilterMode, string][]).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className="version-button">{label}</button>
              ))}
            </div>
            <ul className="mt-2 max-h-72 overflow-y-auto border-t border-[var(--edge)] lg:max-h-[calc(100dvh-15rem)]">
              {filteredSections.length === 0 && <li className="py-6 text-[15px] text-slate-500">Tidak ada pasal yang cocok.</li>}
              {filteredSections.map((sec) => (
                <li key={sec.section_id} className="border-b border-[var(--edge)]">
                  <button type="button" aria-pressed={selected?.section_id === sec.section_id} onClick={() => choose(sec.section_id)}
                    className="review-row">
                    <span className="tabular-nums">{sec.section_id}</span>
                    <span>{sec.id_title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className="@container min-w-0 [overflow-wrap:anywhere]">
            {!selected ? (
              <p className="text-[15px] text-slate-500">Ubah kata pencarian atau saringannya untuk melihat pasal.</p>
            ) : (
              <>
                <p className="text-[14px] text-slate-500">
                  Pasal {selected.section_id}
                  {place && `, halaman ${place.printedStart}${place.printedEnd === place.printedStart ? "" : `–${place.printedEnd}`}`}
                </p>
                <h3 className="font-editorial mt-1 text-[clamp(1.6rem,2.4vw,2.1rem)] leading-tight text-slate-900">{selected.id_title}</h3>
                <p lang="en" className="mt-1 text-[15px] text-slate-500">{selected.reviewed_title}</p>
                <p className="mt-4 text-[15px] text-slate-700">
                  <b className="font-semibold text-slate-900">{STATE[stateOf(selected)]}.</b>{" "}
                  {selected.review && `Dicek anggota ${selected.review.reviewer} pada ${DATE.format(new Date(selected.review.review_date))}.`}
                  {selected.review && ERROR_TYPES[selected.review.error_type] && ` Masalahnya: ${ERROR_TYPES[selected.review.error_type].toLowerCase()}.`}
                </p>
                {selected.review?.notes && <p className="mt-1 max-w-[68ch] text-[14px] text-slate-500">Catatan: {selected.review.notes}</p>}

                <div className="mt-6">
                  <Segmented ariaLabel="Cara membandingkan" size="md" value={viewMode} onChange={setViewMode}
                    options={[
                      { value: "diff", label: "Asli dan terjemahan" },
                      { value: "side-by-side", label: "Tiga versi" },
                      { value: "clean", label: "Hasil akhir" },
                    ]} />
                </div>

                {saveError && <p role="alert" className="mt-5 text-[15px] text-rose-700">{saveError}</p>}
                {saveMessage && <p role="status" className="mt-5 text-[15px] text-slate-700">{saveMessage}</p>}

                {isEditing && (
                  <form onSubmit={handleSaveEdit} className="mt-6 space-y-5 border-y border-[var(--edge)] py-6 text-[14px] text-slate-600">
                    <h4 className="font-editorial text-[1.4rem] text-slate-900">Perbaiki terjemahan</h4>
                    <div className="flex flex-wrap items-center gap-3">
                      Hasilnya
                      <Segmented ariaLabel="Hasil pemeriksaan" size="md" value={editStatus} onChange={setEditStatus}
                        options={[{ value: "corrected", label: "Sudah saya perbaiki" }, { value: "flagged", label: "Perlu dilihat lagi" }]} />
                    </div>
                    <label className="flex flex-wrap items-center gap-3">
                      Jenis masalah
                      <select value={editErrorType} onChange={(e) => setEditErrorType(e.target.value)} className="field h-11 w-auto text-[15px]">
                        {Object.entries(ERROR_TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                      </select>
                    </label>
                    <label className="block space-y-1.5">
                      <span>Judul dalam bahasa Inggris</span>
                      <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="field h-11 text-[15px]" />
                    </label>
                    <label className="block space-y-1.5">
                      <span>Terjemahan yang benar</span>
                      <textarea rows={8} value={editText} onChange={(e) => setEditText(e.target.value)} className="field text-[15px] leading-relaxed" />
                    </label>
                    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
                      {([
                        ["Kalimat asli", editSourceExcerpt, setEditSourceExcerpt],
                        ["Terjemahan yang salah", editDraftExcerpt, setEditDraftExcerpt],
                        ["Seharusnya", editCorrectedExcerpt, setEditCorrectedExcerpt],
                      ] as const).map(([label, value, set]) => (
                        <label key={label} className="block space-y-1.5">
                          <span>{label}</span>
                          <input type="text" required={editStatus === "corrected"} value={value} onChange={(e) => set(e.target.value)} className="field h-11 text-[15px]" />
                        </label>
                      ))}
                    </div>
                    <label className="block space-y-1.5">
                      <span>Catatan (boleh kosong)</span>
                      <input type="text" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className="field h-11 text-[15px]" />
                    </label>
                    <button type="submit" disabled={!reviewer || saving} className="btn-primary h-11 rounded-xl px-5">
                      {saving ? "Menyimpan…" : "Simpan koreksi"}
                    </button>
                    {!reviewer && <p>Pilih dulu nama pemeriksa di bawah.</p>}
                  </form>
                )}

                <div className={cn("review-columns", viewMode === "side-by-side" && "three", viewMode === "clean" && "one")}>
                  {viewMode !== "clean" && <TextColumn lang="id" title="Buku asli" text={selected.id_text || "Pasal ini kosong."} />}
                  {viewMode === "diff" && (
                    <DiffViewer draft={selected.draft_text} reviewed={selected.reviewed_text}
                      onRevertHunk={busy ? undefined : (text) => {
                        openEditor(selected);
                        setEditText(text);
                        setSaveMessage("Satu perubahan dikembalikan ke draf. Tekan Simpan koreksi untuk mencatatnya.");
                      }} />
                  )}
                  {viewMode === "side-by-side" && <TextColumn lang="en" title="Draf terjemahan" text={selected.draft_text || "Drafnya tidak ada."} />}
                  {viewMode !== "diff" && <TextColumn lang="en" title="Terjemahan akhir" text={selected.reviewed_text || "Pasal ini kosong."} />}
                </div>

                <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-[var(--edge)] pt-5 text-[14px] text-slate-500">
                  <label className="flex items-center gap-3">
                    Diperiksa oleh
                    <select className="field h-11 w-auto text-[15px]" value={reviewer} disabled={saving} onChange={(event) => setReviewer(event.target.value)}>
                      <option value="">Pilih nama</option>
                      {["A", "B", "C", "D"].map((id) => <option key={id} value={id}>Anggota {id}</option>)}
                    </select>
                  </label>
                  <button type="button" disabled={!reviewer || busy || (local && !selected.draft_text)}
                    onClick={() => void handleQuickApprove(selected)} className="btn-primary h-11 rounded-xl px-5">
                    Sudah sesuai
                  </button>
                  <button type="button" disabled={saving || (local && !selected.draft_text)}
                    onClick={() => (isEditing ? setIsEditing(false) : openEditor(selected))} className="btn-ghost h-11 rounded-xl px-4">
                    {isEditing ? "Batal" : "Perbaiki"}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
