/** The table with every handbook page beside the chat. Drawing and camera live in deskEngine.ts. */

import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, X } from "lucide-react";
import type { SourceCitation } from "../../api/types";
import { cn } from "@/lib/utils";
import { PageRuler } from "./PageRuler";
import { loadPages, matchPages, PageDesk as Desk, type Box, type DeskPage, type PagesInfo } from "./deskEngine";

/** The passage an answer sentence rests on. */
export interface Evidence {
  source: SourceCitation;
  /** The sentence to find on the page, with the question for context. */
  query: string;
}

/** The search is often faster than the eye. The desk shows at least this much of it. */
const OPENING_MS = 2000;
const NEXT_SEARCH_MS = 1000;

interface Props {
  open: boolean;
  onClose: () => void;
  /** Text in the question box: its words light up the pages that contain them. */
  typed: string;
  searching: boolean;
  /** Counts the searches worth showing. Each new one is scanned once the books are open. */
  round: number;
  /** Passages found for the current question. */
  found?: SourceCitation[];
  evidence: Evidence | null;
  onClear: () => void;
  onAnchor: (anchor: { x: number; y: number } | null) => void;
}

interface Shown extends DeskPage {
  evidence?: Evidence;
}

export function PageDesk({ open: isOpen, onClose, typed, searching, round, found, evidence, onClear, onAnchor }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const scanTimer = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const desk = useRef<Desk | null>(null);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [info, setInfo] = useState<PagesInfo | null>();
  const [shown, setShown] = useState<Shown | null>(null);
  const [hovered, setHovered] = useState<DeskPage | null>(null);
  const [scanned, setScanned] = useState(round);
  const scanning = isOpen && round !== scanned;
  const [target, setTarget] = useState<{ page: DeskPage; boxes: Box[]; evidence: Evidence } | null>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    let active = true;
    void loadPages().then((data) => { if (active) setInfo(data); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!info || !canvas.current || !box.current) return;
    const engine = new Desk(canvas.current);
    desk.current = engine;
    engine.refreshColors();
    engine.setPages(info);
    const observer = new ResizeObserver(([entry]) => engine.resize(entry.contentRect.width, entry.contentRect.height));
    observer.observe(box.current);
    return () => {
      observer.disconnect();
      engine.destroy();
      desk.current = null;
    };
  }, [info]);

  useEffect(() => {
    // The theme lives as a class on <html>; the canvas has to be told to repaint.
    const observer = new MutationObserver(() => desk.current?.refreshColors());
    observer.observe(document.documentElement, { attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (desk.current) desk.current.onFrame = onAnchor; }, [onAnchor, info]);

  // A wheel over an open page moves the page. React's own wheel listener cannot stop the scroll.
  useEffect(() => {
    const el = canvas.current;
    const onWheel = (e: WheelEvent) => { if (!e.ctrlKey && desk.current?.pan(e.deltaX, e.deltaY)) e.preventDefault(); };
    el?.addEventListener("wheel", onWheel, { passive: false });
    return () => el?.removeEventListener("wheel", onWheel);
  }, [info]);

  const lit = useMemo(() => {
    const pages = new Map<string, number>();
    if (!info) return pages;
    if (!found?.length) return matchPages(typed, info.books);
    found.forEach((source, i) => {
      for (const book of info.books) {
        const [first, last] = book.sections[source.section_id] ?? [1, 0];
        for (let n = first; n <= Math.min(last, first + 2); n++) {
          pages.set(`${book.id}/${n}`, Math.max(pages.get(`${book.id}/${n}`) ?? 0, 1 - i * 0.1));
        }
      }
    });
    return pages;
  }, [typed, found, info]);

  useEffect(() => { desk.current?.light(lit); }, [lit]);
  useEffect(() => { desk.current?.seek(searching || scanning); }, [searching, scanning, info]);

  useEffect(() => {
    const opening = isOpen && !wasOpen.current;
    wasOpen.current = isOpen;
    if (!scanning) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (opening && !still) desk.current?.openBooks();
    window.clearTimeout(scanTimer.current);
    scanTimer.current = window.setTimeout(() => setScanned(round), still ? 0 : opening ? OPENING_MS : NEXT_SEARCH_MS);
  }, [scanning, round, isOpen]);
  useEffect(() => () => window.clearTimeout(scanTimer.current), []);

  // Back to the whole table for a new search, then closer to what was found.
  useEffect(() => {
    if (!info || evidence || scanning) return;
    setShown(null);
    const pages = (found ?? []).slice(0, 3).flatMap((source) => {
      const book = info.books.findIndex((b) => b.sections[source.section_id]);
      return book < 0 ? [] : [{ book, number: info.books[book].sections[source.section_id][0] }];
    });
    if (pages.length) desk.current?.gather(pages);
    else desk.current?.overview();
  }, [found, evidence, info, scanning]);

  useEffect(() => {
    if (!info || !evidence) return;
    let active = true;
    const { source, query } = evidence;
    fetch("/api/locate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section_id: source.section_id, text: source.text, query: query.slice(0, 4000) }),
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ book: string; page: number; boxes: Box[] }>) : null))
      .catch(() => null)
      .then((place) => {
        if (!active) return;
        const book = info.books.findIndex((b) => (place ? b.id === place.book : b.sections[source.section_id]));
        if (book < 0) return;
        const page = { book, number: place?.page ?? info.books[book].sections[source.section_id][0] };
        desk.current?.preload(page);
        setTarget({ page, boxes: place?.boxes ?? [], evidence });
      });
    return () => { active = false; };
  }, [evidence, info]);

  // The place is looked up during the scan, so nothing has to wait once the camera moves.
  useEffect(() => {
    if (scanning || !target || target.evidence !== evidence) return;
    if (desk.current?.show(target.page, target.boxes)) setShown({ ...target.page, evidence: target.evidence });
  }, [target, scanning, evidence]);

  function open(page: DeskPage) {
    if (desk.current?.show(page, [])) setShown({ book: page.book, number: page.number });
  }

  function leaf(number: number) {
    if (!shown || !desk.current?.leaf({ book: shown.book, number })) return;
    setShown({ book: shown.book, number });
  }

  function point(e: React.PointerEvent) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  const litHere = shown && info
    ? [...lit.keys()].filter((key) => key.startsWith(`${info.books[shown.book].id}/`)).map((key) => Number(key.split("/")[1]))
    : [];
  const pageCount = info?.books.reduce((n, b) => n + b.sizes.length, 0) ?? 0;
  const current = shown ?? hovered;
  const book = current && info?.books[current.book];
  const section = shown?.evidence?.source;
  const label = (page: DeskPage) => {
    const printed = page.number - (info?.books[page.book].page_offset ?? 0);
    return printed > 0 ? `Halaman ${printed}` : "Halaman awal";
  };
  const title = section?.article || (book && current && book.titles[current.number - 1]) || "Halaman depan";

  return (
    <section ref={box} className="page-desk" aria-label="Halaman buku panduan" inert={!isOpen}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={shown && book ? `${book.name}, ${label(shown)}` : `${pageCount} halaman buku panduan`}
        className={cn("absolute inset-0 size-full touch-none text-slate-900", shown ? "cursor-grab active:cursor-grabbing" : hovered && "cursor-pointer")}
        onPointerDown={(e) => {
          press.current = { x: e.clientX, y: e.clientY, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const from = press.current;
          if (from && shown) {
            if (from.moved || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 4) {
              desk.current?.pan(from.x - e.clientX, from.y - e.clientY);
              press.current = { x: e.clientX, y: e.clientY, moved: true };
            }
            return;
          }
          const { x, y } = point(e);
          const page = desk.current?.hover(x, y) ?? null;
          if (page?.number !== hovered?.number || page?.book !== hovered?.book) setHovered(page);
        }}
        onPointerUp={(e) => {
          const from = press.current;
          press.current = null;
          if (!from || from.moved || shown) return;
          const { x, y } = point(e);
          const page = desk.current?.hover(x, y);
          if (page) open(page);
        }}
        onPointerCancel={() => { press.current = null; }}
        onPointerLeave={() => { desk.current?.leave(); setHovered(null); }}
      />
      {info === null && (
        <p className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-slate-500">
          Halaman buku belum bisa ditampilkan. Jawaban tetap bisa dipakai.
        </p>
      )}
      <div className="desk-bar glass">
        {shown && book && (
          <PageRuler book={book} page={shown.number} lit={litHere} label={`${label(shown)}, ${title}`} onLeaf={leaf} />
        )}
        <div className="flex items-center gap-0.5">
          <div className="min-w-0 flex-1 px-2">
            <p className="truncate text-[13px] font-semibold text-slate-900">
              {book && current ? title : searching || scanning ? "Mencari di buku panduan" : "Pilih halaman untuk membacanya"}
            </p>
            <p className="truncate text-[13px] text-slate-500">
              {book && current ? `${label(current)}, ${book.name}` : `${pageCount} halaman dari ${info?.books.length ?? 0} buku`}
            </p>
          </div>
          {shown && book && (
              <button type="button" className="desk-button" aria-label="Lihat semua halaman" title="Lihat semua halaman"
                onClick={() => { setShown(null); desk.current?.overview(); onClear(); }}><LayoutGrid className="size-[18px]" /></button>
          )}
          <button type="button" className="desk-button" aria-label="Tutup buku" title="Tutup buku" onClick={onClose}><X className="size-[18px]" /></button>
        </div>
      </div>
    </section>
  );
}
