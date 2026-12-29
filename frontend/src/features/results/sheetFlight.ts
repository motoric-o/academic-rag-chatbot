/**
 * Carries the sheets from one arrangement to the next. While they travel they are
 * painted on a single canvas (110 moving layers are too heavy for a laptop without
 * a graphics card); the real buttons wait underneath and take over on arrival.
 */

interface Spot { x: number; y: number }
interface Flight { at: (now: number) => Map<string, Spot>; stop: () => void }

const DURATION = 520;
const PART: Record<string, number> = { benar: 1, kurang: 0.45 };
const flights = new WeakMap<HTMLElement, Flight>();

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const sheetsOf = (field: HTMLElement) => [...field.querySelectorAll<HTMLElement>("button[data-qid]")];

function spots(field: HTMLElement): Map<string, Spot> {
  const base = field.getBoundingClientRect();
  return new Map(sheetsOf(field).map((el) => {
    const r = el.getBoundingClientRect();
    return [el.dataset.qid!, { x: r.left - base.left, y: r.top - base.top }];
  }));
}

/** `change` must update the DOM before it returns. */
export function fly(field: HTMLElement, change: () => void) {
  const running = flights.get(field);
  const from = running?.at(performance.now()) ?? spots(field);
  const oldHeight = field.offsetHeight;
  running?.stop();
  change();

  const to = spots(field);
  const cells = sheetsOf(field);
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d");
  if (!cells.length || !pen) return;
  const { width: w, height: h } = cells[0].getBoundingClientRect();
  const style = getComputedStyle(field);
  const [ink, paper, marker] = ["--edge-strong", "--frost-bg", "--mark"].map((name) => style.getPropertyValue(name).trim());
  const scale = Math.min(devicePixelRatio, 2);
  const width = field.offsetWidth;
  const height = Math.max(oldHeight, field.offsetHeight);
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.className = "sheet-flight";
  canvas.style.cssText = `width:${width}px;height:${height}px`;
  canvas.setAttribute("aria-hidden", "true");
  field.append(canvas);
  field.dataset.flying = "";

  const sheets = cells.map((el) => ({ id: el.dataset.qid!, part: PART[el.dataset.mark ?? ""] ?? 0 }));
  let frame = 0;
  let start = 0;
  const at = (now: number) => {
    const k = start ? ease(Math.min(1, (now - start) / DURATION)) : 0;
    return new Map(sheets.map(({ id }) => {
      const a = from.get(id) ?? to.get(id)!;
      const b = to.get(id)!;
      return [id, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }];
    }));
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    canvas.remove();
    delete field.dataset.flying;
    flights.delete(field);
  };
  const draw = (now: number) => {
    const place = at(now);
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.lineWidth = 1;
    pen.strokeStyle = ink;
    for (const { id, part } of sheets) {
      const { x, y } = place.get(id)!;
      pen.fillStyle = paper;
      pen.fillRect(x, y, w, h);
      pen.fillStyle = marker;
      pen.fillRect(x, y + h * (1 - part), w, h * part);
      pen.beginPath();
      pen.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 3);
      pen.stroke();
    }
  };
  const step = (now: number) => {
    start ||= now; // the clock starts with the first painted frame, so slow layout never skips the move
    if (now - start >= DURATION) return stop();
    draw(now);
    frame = requestAnimationFrame(step);
  };
  flights.set(field, { at, stop });
  draw(performance.now());
  frame = requestAnimationFrame(step);
}
