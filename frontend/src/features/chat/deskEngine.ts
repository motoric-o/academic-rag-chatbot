/**
 * The page desk: every handbook page on one table, seen through one camera.
 *
 * Searching, finding and reading are the same drawing at another camera position, so a page
 * is never swapped for another view of itself. The frame loop sleeps when nothing moves.
 */

export type Box = [number, number, number, number];

export interface BookInfo {
  id: string;
  name: string;
  sizes: [number, number][];
  titles: string[];
  words: Record<string, number[]>;
  sections: Record<string, [number, number]>;
  /** PDF page minus the number printed on the paper. */
  page_offset?: number;
}

export interface PagesInfo {
  sheet_columns: number;
  sheet_cell: [number, number];
  books: BookInfo[];
}

/** The whole app shares one copy. A failed load is tried again next time. */
let pages: Promise<PagesInfo | null> | null = null;
export function loadPages(): Promise<PagesInfo | null> {
  pages ??= fetch("/api/pages")
    .then((r) => (r.ok ? (r.json() as Promise<PagesInfo>) : null))
    .then((data) => (data?.books?.length ? data : null))
    .catch(() => null)
    .then((data) => { if (!data) pages = null; return data; });
  return pages;
}

export interface DeskPage {
  book: number;
  number: number;
}

interface Placed extends DeskPage {
  x: number;
  y: number;
  w: number;
  h: number;
  light: number;
  lightTo: number;
}

interface Camera {
  x: number;
  y: number;
  /** World units visible across the canvas. A page is one unit wide. */
  w: number;
}

const GAP = 0.18;
const BOOK_GAP = 1.15;
/** Curvature of the zoom path (van Wijk and Nuij, 2003): long trips pull back a little first. */
const RHO = 1.25;
const CAMERA_SPEED = 5.2;
const LIGHT_SPEED = 11;
const SWEEP_SECONDS = 0.42;
const DIM = 0.2;
/** Opening the books: a short rest on the covers, then the pages move to their places. */
const SPREAD_REST = 0.25;
const SPREAD_SECONDS = 0.95;
const SPREAD_STAGGER = 0.45;
const SCAN_SPEED = 0.95;

/** Shortest smooth path between two cameras, as a function of the distance travelled. */
export function zoomPath(a: Camera, b: Camera): { length: number; at: (s: number) => Camera } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const rho2 = RHO * RHO;
  if (d2 < 1e-9) {
    const total = Math.log(b.w / a.w) / RHO;
    const sign = Math.sign(total);
    return { length: Math.abs(total), at: (s) => ({ x: b.x, y: b.y, w: a.w * Math.exp(sign * RHO * s) }) };
  }
  const d = Math.sqrt(d2);
  const b0 = (b.w * b.w - a.w * a.w + rho2 * rho2 * d2) / (2 * a.w * rho2 * d);
  const b1 = (b.w * b.w - a.w * a.w - rho2 * rho2 * d2) / (2 * b.w * rho2 * d);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const cosh0 = Math.cosh(r0);
  return {
    length: (r1 - r0) / RHO,
    at: (s) => {
      const u = (a.w / (rho2 * d)) * (cosh0 * Math.tanh(RHO * s + r0) - Math.sinh(r0));
      return { x: a.x + u * dx, y: a.y + u * dy, w: (a.w * cosh0) / Math.cosh(RHO * s + r0) };
    },
  };
}

/** Pages for the words typed so far, 0 to 1. Rare words count more. */
export function matchPages(text: string, books: BookInfo[]): Map<string, number> {
  const typed = (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map((w) => w.replace(/(.{3,})nya$/, "$1"));
  const total = books.reduce((n, b) => n + b.sizes.length, 0);
  const scores = new Map<string, number>();
  typed.forEach((word, i) => {
    // The last word may be unfinished.
    const partial = i === typed.length - 1 && word.length > 2 && !/\s$/.test(text);
    const hits = books.flatMap((book) => {
      const pages = partial && !book.words[word]
        ? [...new Set(Object.keys(book.words).filter((w) => w.startsWith(word)).flatMap((w) => book.words[w]))]
        : Object.hasOwn(book.words, word) ? book.words[word] : [];
      return pages.map((n) => `${book.id}/${n}`);
    });
    for (const key of hits) scores.set(key, (scores.get(key) ?? 0) + Math.log(1 + total / hits.length));
  });
  const best = Math.max(0, ...scores.values());
  return new Map([...scores].filter(([, s]) => s > best * 0.55).map(([k, s]) => [k, (s / best) ** 2]));
}

export class PageDesk {
  /** Called after every drawn frame with the start of the highlight, in canvas pixels. */
  onFrame?: (anchor: { x: number; y: number } | null) => void;

  private ctx: CanvasRenderingContext2D | null;
  private pages: Placed[] = [];
  private info: PagesInfo = { sheet_columns: 1, sheet_cell: [1, 1], books: [] };
  private sheets: (ImageBitmap | undefined)[] = [];
  private large = new Map<string, { image: ImageBitmap; alpha: number }>();
  private loading = new Set<string>();
  private width = 0;
  private height = 0;
  private camera: Camera = { x: 0, y: 0, w: 10 };
  private trip: { path: ReturnType<typeof zoomPath>; s: number; v: number } | null = null;
  private home: Camera = { x: 0, y: 0, w: 10 };
  private labels: { text: string; x: number; y: number }[] = [];
  private focused: Placed | null = null;
  private group: Placed[] = [];
  private boxes: Box[] = [];
  private sweep = 0;
  private hovered: Placed | null = null;
  private seeking = false;
  private seekLight = 0;
  private seekTime = 0;
  /** 0 is closed books, 1 is every page on the table. */
  private spread = 1;
  private frame = 0;
  private resting = 0;
  private last = 0;
  private colors = { ink: "#000", edge: "#0002", mark: "#ffd84d", mono: "sans-serif" };
  private dark = false;
  private readonly still = window.matchMedia?.("(prefers-reduced-motion: reduce)");

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d");
  }

  destroy() {
    window.clearTimeout(this.resting);
    cancelAnimationFrame(this.frame);
    this.ctx = null;
  }

  setPages(info: PagesInfo) {
    this.info = info;
    info.books.forEach((book, i) => {
      void loadImage(`/api/pages/${encodeURIComponent(book.id)}/sheet`).then((image) => {
        this.sheets[i] = image;
        this.wake();
        if (info.books.every((_, b) => this.sheets[b])) this.warmUp();
      }).catch(() => undefined);
    });
    this.layout();
  }

  resize(width: number, height: number) {
    if (!width || !height || !this.ctx) return;
    this.width = width;
    this.height = height;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.layout();
  }

  refreshColors() {
    const style = getComputedStyle(this.canvas);
    this.colors = {
      ink: style.color, edge: style.getPropertyValue("--edge-strong"),
      mark: style.getPropertyValue("--mark") || "#ffd84d", mono: style.fontFamily,
    };
    this.dark = document.documentElement.classList.contains("dark");
    this.wake();
  }

  /** Light only these pages, or every page when the map is empty. */
  light(pages: Map<string, number>) {
    for (const p of this.pages) {
      const value = pages.get(`${this.info.books[p.book].id}/${p.number}`);
      p.lightTo = pages.size ? DIM + (1 - DIM) * (value ?? 0) : 1;
    }
    this.wake();
  }

  seek(on: boolean) {
    this.seeking = on;
    this.wake();
  }

  /** Start from closed books and lay the pages out. */
  openBooks() {
    if (this.still?.matches) return;
    this.focused = null;
    this.group = [];
    this.boxes = [];
    this.trip = null;
    this.camera = this.home;
    this.spread = -SPREAD_REST / SPREAD_SECONDS;
    this.wake();
  }

  /**
   * The graphics card prepares every new kind of drawing once, which takes a few frames. Do that
   * while the books are still closed, by drawing the coming moments where nobody sees them.
   */
  private warmUp() {
    if (!this.width || this.focused || this.spread < 1) return;
    const [first] = this.pages;
    for (const spread of [-0.2, 0.5, 0.85, 1]) {
      this.spread = spread;
      this.draw();
    }
    this.boxes = [[0.1, 0.1, 0.9, 0.12]];
    this.focused = first;
    this.sweep = 1;
    for (const w of [8, 4, 2, 1]) {
      this.camera = { x: first.x + 0.5, y: first.y + 0.5, w };
      this.draw();
    }
    this.boxes = [];
    this.focused = null;
    this.sweep = 0;
    this.camera = this.home;
    this.draw();
    // Copying the canvas makes the browser carry out the drawings now instead of when it is shown.
    void createImageBitmap(this.canvas).then((copy) => copy.close()).catch(() => undefined);
  }

  /** The whole table. */
  overview() {
    this.focused = null;
    this.group = [];
    this.boxes = [];
    this.travel(this.home);
  }

  /** Move closer to the pages that were found, before one of them is chosen. */
  gather(pages: DeskPage[]) {
    const found = pages.map((p) => this.find(p)).filter((p) => !!p);
    if (!found.length) return;
    this.focused = null;
    this.boxes = [];
    this.group = found;
    this.travel(this.around(found));
  }

  show(page: DeskPage, boxes: Box[]) {
    const target = this.find(page);
    if (!target) return false;
    if (target !== this.focused || boxes[0]?.[1] !== this.boxes[0]?.[1]) this.sweep = 0;
    this.focused = target;
    this.boxes = boxes;
    this.travel(this.closeUp(target));
    this.preload(page);
    return true;
  }

  /** Turn to a page on the spot, without a camera trip. Its sharp image is fetched once the hand rests. */
  leaf(page: DeskPage) {
    const target = this.find(page);
    if (!target) return false;
    this.focused = target;
    this.boxes = [];
    this.trip = null;
    this.camera = this.closeUp(target);
    window.clearTimeout(this.resting);
    this.resting = window.setTimeout(() => this.preload(page), 140);
    this.wake();
    return true;
  }

  /** Fetch the readable image of a page before the camera goes there. */
  preload(page: DeskPage) {
    const target = this.find(page);
    const key = target && this.key(target);
    if (key && !this.large.has(key) && !this.loading.has(key)) {
      this.loading.add(key);
      void loadImage(`/api/pages/${key}`).then((image) => {
        const oldest = this.large.keys().next().value;
        if (this.large.size > 7 && oldest) {
          this.large.get(oldest)?.image.close();
          this.large.delete(oldest);
        }
        this.large.set(key, { image, alpha: 0 });
        this.wake();
      }).catch(() => undefined).finally(() => this.loading.delete(key));
    }
  }

  /** Move the open page by hand. Returns false when there is nothing to move. */
  pan(dx: number, dy: number) {
    const p = this.focused;
    if (!p) return false;
    const unit = this.camera.w / this.width;
    const halfH = (this.height * unit) / 2;
    const roomX = Math.max(0, (p.w - this.camera.w) / 2) + 0.04;
    const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
    const x = clamp(this.camera.x + dx * unit, p.x + p.w / 2 - roomX, p.x + p.w / 2 + roomX);
    const y = clamp(this.camera.y + dy * unit, p.y - 0.06 + halfH, p.y + p.h + 0.16 - halfH);
    if (x === this.camera.x && y === this.camera.y) return false;
    this.trip = null;
    this.camera = { ...this.camera, x, y };
    this.wake();
    return true;
  }

  hover(x: number, y: number): DeskPage | null {
    const wx = this.camera.x + ((x - this.width / 2) * this.camera.w) / this.width;
    const wy = this.camera.y + ((y - this.height / 2) * this.camera.w) / this.width;
    const page = this.focused ? null
      : this.pages.find((p) => wx >= p.x && wx <= p.x + p.w && wy >= p.y && wy <= p.y + p.h) ?? null;
    if (page !== this.hovered) {
      this.hovered = page;
      this.wake();
    }
    return page;
  }

  leave() {
    if (this.hovered) {
      this.hovered = null;
      this.wake();
    }
  }

  private key(p: Placed) {
    return `${encodeURIComponent(this.info.books[p.book].id)}/${p.number}`;
  }

  private find(page: DeskPage) {
    return this.pages.find((p) => p.book === page.book && p.number === page.number);
  }

  private closeUp(p: Placed): Camera {
    // A narrow margin is cut so the text column fills the panel. Wide panels show the whole width.
    const w = Math.max(p.w * 0.9, (p.w * this.width) / 1020);
    const h = (w * this.height) / this.width;
    const top = this.boxes[0]?.[1] ?? 0;
    const bottom = this.boxes.at(-1)?.[3] ?? 0;
    const wanted = this.boxes.length ? p.y + ((top + bottom) / 2) * p.h + h * 0.04 : p.y + h / 2 - 0.05;
    const low = p.y - 0.05 + h / 2;
    const high = p.y + p.h + 0.14 - h / 2;
    return { x: p.x + p.w / 2, y: low > high ? p.y + p.h / 2 : Math.min(high, Math.max(low, wanted)), w };
  }

  private around(pages: Placed[]): Camera {
    const left = Math.min(...pages.map((p) => p.x));
    const right = Math.max(...pages.map((p) => p.x + p.w));
    const top = Math.min(...pages.map((p) => p.y));
    const bottom = Math.max(...pages.map((p) => p.y + p.h));
    const w = Math.max((right - left) * 1.25, ((bottom - top) * 1.3 * this.width) / this.height, 3.2);
    return w >= this.home.w ? this.home : { x: (left + right) / 2, y: (top + bottom) / 2, w };
  }

  private layout() {
    const { books } = this.info;
    if (!books.length || !this.width) return;
    const lights = new Map(this.pages.map((p) => [this.key(p), p]));
    const cells = books.map((b) => Math.max(1, ...b.sizes.map(([w, h]) => h / w)));
    const extent = (cols: number) => {
      const w = cols * (1 + GAP) - GAP;
      const h = books.reduce((sum, b, i) => sum + Math.ceil(b.sizes.length / cols) * (cells[i] + GAP) + BOOK_GAP, 0);
      return { w, h, visible: Math.max(w + 1.2, ((h + 2.4) * this.width) / this.height) };
    };
    let cols = 4;
    for (let c = 5; c <= 40; c++) if (extent(c).visible < extent(cols).visible) cols = c;
    const size = extent(cols);
    this.pages = [];
    this.labels = [];
    let y = 0;
    books.forEach((book, b) => {
      this.labels.push({ text: book.name, x: 0, y: y + BOOK_GAP - 0.22 });
      y += BOOK_GAP;
      book.sizes.forEach(([w, h], i) => {
        const ratio = h / w;
        const placed: Placed = {
          book: b, number: i + 1, w: 1, h: ratio, light: 1, lightTo: 1,
          x: (i % cols) * (1 + GAP), y: y + Math.floor(i / cols) * (cells[b] + GAP) + (cells[b] - ratio) / 2,
        };
        const old = lights.get(this.key(placed));
        if (old) Object.assign(placed, { light: old.light, lightTo: old.lightTo });
        this.pages.push(placed);
      });
      y += Math.ceil(book.sizes.length / cols) * (cells[b] + GAP);
    });
    this.home = { x: size.w / 2, y: size.h / 2 + 1.05, w: size.visible };
    // A new panel size is not a movement: jump to the same subject.
    if (this.focused) this.focused = this.find(this.focused) ?? null;
    this.group = this.group.map((p) => this.find(p)).filter((p) => !!p);
    this.trip = null;
    this.camera = this.focused ? this.closeUp(this.focused) : this.group.length ? this.around(this.group) : this.home;
    this.wake();
  }

  private travel(to: Camera) {
    if (this.still?.matches || !this.width) {
      this.camera = to;
      this.trip = null;
    } else {
      const path = zoomPath(this.camera, to);
      // A new goal keeps the current speed, so interrupting a trip never jerks to a stop.
      this.trip = path.length > 1e-4 ? { path, s: 0, v: this.trip?.v ?? 0 } : null;
    }
    this.wake();
  }

  private wake() {
    if (this.frame || !this.ctx) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    const dt = Math.min(0.034, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    const instant = !!this.still?.matches;
    let moving = false;

    if (this.spread < 1) {
      this.spread = instant ? 1 : Math.min(1, this.spread + dt / SPREAD_SECONDS);
      moving = true;
    }

    if (this.trip) {
      // Exact critically damped step towards the end of the path.
      const { path } = this.trip;
      const x = this.trip.s - path.length;
      const c = this.trip.v + CAMERA_SPEED * x;
      const decay = Math.exp(-CAMERA_SPEED * dt);
      this.trip.s = Math.min(path.length, path.length + (x + c * dt) * decay);
      this.trip.v = Math.max(0, (this.trip.v - CAMERA_SPEED * c * dt) * decay);
      if (path.length - this.trip.s < 6e-4) this.trip.s = path.length;
      this.camera = path.at(this.trip.s);
      if (this.trip.s === path.length) this.trip = null;
      moving = true;
    }

    const step = instant ? 1 : 1 - Math.exp(-LIGHT_SPEED * dt);
    for (const p of this.pages) {
      const to = this.focused ? (p === this.focused ? 1 : 0.35) : p.lightTo;
      if (Math.abs(to - p.light) > 0.004) {
        p.light += (to - p.light) * step;
        moving = true;
      } else p.light = to;
    }

    const seek = this.seeking && !instant ? 1 : 0;
    this.seekLight += (seek - this.seekLight) * step;
    if (this.seeking && !instant || this.seekLight > 0.01) {
      // The reading light waits until the pages have landed.
      this.seekTime = this.spread < 0.8 ? 0 : this.seekTime + dt;
      moving = true;
    } else this.seekLight = this.seekTime = 0;

    const large = this.focused && this.large.get(this.key(this.focused));
    if (large && large.alpha < 1) {
      large.alpha = instant ? 1 : Math.min(1, large.alpha + dt / 0.18);
      moving = true;
    }

    const close = !this.trip || this.trip.path.length - this.trip.s < 0.22;
    const end = this.boxes.length ? 1 + (this.boxes.length - 1) * 0.35 : 0;
    if (this.sweep < end && close) {
      this.sweep = instant ? end : Math.min(end, this.sweep + dt / SWEEP_SECONDS);
      moving = true;
    }

    this.draw();
    if (moving || (this.boxes.length && !close)) this.frame = requestAnimationFrame(this.tick);
  };

  private draw() {
    const { ctx, camera, width, height, info } = this;
    if (!ctx) return;
    const zoom = width / camera.w;
    const sx = (x: number) => (x - camera.x) * zoom + width / 2;
    const sy = (y: number) => (y - camera.y) * zoom + height / 2;
    ctx.clearRect(0, 0, width, height);
    // "high" makes the graphics card stall for several frames when the zoom passes the sheet size.
    ctx.imageSmoothingQuality = "medium";

    const [cellW, cellH] = info.sheet_cell;
    const band = this.seekTime * SCAN_SPEED;
    // The cover is drawn last, so the pages come out from under it.
    for (const p of this.spread < 1 ? [...this.pages].reverse() : this.pages) {
      const place = this.spread < 1 ? this.unfold(p) : p;
      if (!place) continue;
      const x = sx(place.x);
      const y = sy(place.y);
      const w = place.w * zoom;
      const h = place.h * zoom;
      if (x > width || y > height || x + w < 0 || y + h < 0) continue;

      let light = p.light;
      if (this.seekLight && this.seekTime) {
        // A reading light crosses the table diagonally; the pages it passes brighten and fade.
        const along = (x / width + (y / height) * 0.6) / 1.6;
        const distance = Math.abs((((band - along) % 1.25) + 1.25) % 1.25 - 0.16);
        const glow = Math.max(0, 1 - distance / 0.17);
        light = Math.max(light * (1 - 0.25 * this.seekLight), this.seekLight * 0.9 * glow * glow * (3 - 2 * glow));
      }

      // Closed books and flying pages are solid paper. They only dim once they lie on the table.
      if (this.spread < 1) light = 1 + (light - 1) * Math.max(0, this.spread * 4 - 3);

      if (w > 90 && (this.spread === 1 || p.number === 1)) {
        // Light from above: the shadow falls below the page.
        for (const [grow, alpha] of [[1, 0.1], [5, 0.05], [12, 0.03]]) {
          ctx.fillStyle = `rgb(0 0 0 / ${alpha * light})`;
          ctx.fillRect(x - grow / 3, y + grow, w + (grow * 2) / 3, h);
        }
      }
      ctx.globalAlpha = 0.1 + 0.9 * light;
      const sheet = this.sheets[p.book];
      const [pageW, pageH] = info.books[p.book].sizes[p.number - 1];
      if (sheet) {
        const scale = Math.min(cellW / pageW, cellH / pageH);
        const column = (p.number - 1) % info.sheet_columns;
        const row = Math.floor((p.number - 1) / info.sheet_columns);
        ctx.drawImage(sheet, column * cellW, row * cellH, Math.floor(pageW * scale), Math.floor(pageH * scale), x, y, w, h);
      } else {
        ctx.fillStyle = "#fff";
        ctx.fillRect(x, y, w, h);
      }
      const large = this.large.get(this.key(p));
      if (large && w > 200) {
        ctx.globalAlpha *= large.alpha;
        ctx.drawImage(large.image, x, y, w, h);
      }
      ctx.globalAlpha = 1;

      if (p === this.focused) this.drawMark(x, y, w, h);
      if (this.dark) {
        ctx.fillStyle = "rgb(12 12 16 / 0.13)";
        ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = p === this.hovered ? this.colors.ink : this.colors.edge;
      ctx.lineWidth = p === this.hovered ? 2 : 0.5;
      ctx.strokeRect(x, y, w, h);
    }

    const near = Math.min(1, Math.max(0, (camera.w / this.home.w - 0.7) / 0.3)) * Math.max(0, this.spread * 4 - 3);
    if (near > 0) {
      ctx.globalAlpha = near;
      ctx.fillStyle = this.colors.ink;
      ctx.font = `600 ${width < 560 ? 11 : 13}px ${this.colors.mono}`;
      for (const label of this.labels) ctx.fillText(label.text, sx(label.x), sy(label.y));
      ctx.globalAlpha = 1;
    }

    const p = this.focused;
    const first = this.boxes[0];
    this.onFrame?.(p && first && this.sweep > 0
      ? { x: sx(p.x + Math.min(...this.boxes.map((b) => b[0])) * p.w), y: sy(p.y + ((first[1] + first[3]) / 2) * p.h) }
      : null);
  }

  /** Where a page is between the closed book and its own place. Undefined when a page above hides it. */
  private unfold(p: Placed) {
    const { books } = this.info;
    const pages = books[p.book].sizes.length;
    // The last pages leave first, so the pile gets thinner and the cover goes last.
    const late = (1 - (p.number - 1) / pages) * SPREAD_STAGGER;
    const t = Math.min(1, Math.max(0, (this.spread - late) / (1 - SPREAD_STAGGER)));
    if (t === 0 && p.number > 1 && p.number % 12) return undefined;
    const moved = t * t * t * (t * (6 * t - 15) + 10);
    const size = Math.min(this.home.w * 0.26, (this.home.w * this.height) / this.width / 2.6);
    const thickness = (p.number / pages) * size * 0.05;
    const x = this.home.x + (p.book - (books.length - 1) / 2) * size * 1.35 - size / 2 + thickness;
    const y = this.home.y - (size * p.h) / 2 + thickness;
    const scale = size + (1 - size) * moved;
    return { x: x + (p.x - x) * moved, y: y + (p.y - y) * moved, w: p.w * scale, h: p.h * scale };
  }

  private drawMark(x: number, y: number, w: number, h: number) {
    const ctx = this.ctx!;
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = this.colors.mark;
    this.boxes.forEach(([x0, y0, x1, y1], i) => {
      const t = Math.min(1, Math.max(0, this.sweep - i * 0.35));
      const eased = t * t * (3 - 2 * t);
      // Line boxes touch in the PDF. Ending each one where the next starts avoids a double band.
      const bottom = Math.min(y1, this.boxes[i + 1]?.[1] > y0 ? this.boxes[i + 1][1] : 1);
      ctx.fillRect(x + (x0 - 0.006) * w, y + y0 * h, (x1 - x0 + 0.012) * w * eased, (bottom - y0) * h);
    });
    ctx.globalCompositeOperation = "source-over";
  }
}

async function loadImage(url: string): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Page image: ${response.status}`);
  // Decoded off the main thread, so the first drawing of a large page does not stall the camera.
  return createImageBitmap(await response.blob());
}
