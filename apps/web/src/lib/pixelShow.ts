import { paintSrikanth, SHOW_SECONDS } from "./srikanthShow";

/** Short pixel effects drawn over the page. Each one draws on its own canvas and removes it. */

const VIOLETS = ["#7c4fd0", "#9d7bff", "#c4adff", "#efe7ff"] as const;
const LEAF = [
  "....#....",
  "....#....",
  ".#..#..#.",
  ".##.#.##.",
  "..#####..",
  "###.#.###",
  "..#####..",
  "...###...",
  "....#....",
  "....#....",
] as const;

type Draw = (context: CanvasRenderingContext2D, seconds: number) => boolean;

/** Runs `draw` each frame until it returns false. Does nothing for people who asked for less motion. */
function play(view: Window, draw: Draw): void {
  if (prefersStill(view)) return;
  const canvas = view.document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  // Whole pixels are all these draw, so the canvas needs no more than one per CSS pixel.
  canvas.width = view.innerWidth;
  canvas.height = view.innerHeight;
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset["pixelShow"] = "";
  view.document.body.append(canvas);
  const began = view.performance.now();
  const frame = () => {
    context.clearRect(0, 0, view.innerWidth, view.innerHeight);
    if (draw(context, (view.performance.now() - began) / 1000)) view.requestAnimationFrame(frame);
    else canvas.remove();
  };
  frame();
}

const FIRE = ["#db0000", "#ff5e00", "#ffc200", "#ffffb0"] as const;
const pick = (colors: readonly string[]) => colors[Math.floor(Math.random() * colors.length)]!;
const violet = () => pick(VIOLETS);

const STAGES = 9;

/**
 * Covers the page in blocks and clears them in stages. Every stage is one small canvas, drawn once
 * and then faded by the compositor, so it stays smooth while the page below is still loading.
 */
function coverPage(view: Window, from: "middle" | "left" | "right", seconds: number) {
  const document = view.document;
  const cell = 24;
  const columns = Math.ceil(view.innerWidth / cell);
  const rows = Math.ceil(view.innerHeight / cell);
  const cover = document.createElement("div");
  cover.setAttribute("aria-hidden", "true");
  cover.dataset["pixelShow"] = "";
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = columns;
    canvas.height = rows;
    canvas.style.width = `${columns * cell}px`;
    canvas.style.height = `${rows * cell}px`;
    cover.append(canvas);
    return { canvas, context: canvas.getContext("2d") };
  };
  // Sparks sit under the blocks, so they show for a moment where a block has just gone.
  const sparks = Array.from({ length: STAGES }, layer);
  const blocks = Array.from({ length: STAGES }, layer);
  const color = view.getComputedStyle(document.body).backgroundColor;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const across = (x + 0.5) / columns;
      const distance =
        from === "middle"
          ? Math.hypot(across - 0.5, (y + 0.5) / rows - 0.5) / Math.SQRT1_2
          : from === "left"
            ? across
            : 1 - across;
      const stage = Math.min(
        STAGES - 1,
        Math.floor((distance * 0.75 + Math.random() * 0.25) * STAGES),
      );
      const block = blocks[stage]?.context;
      if (block) {
        block.fillStyle = color;
        block.fillRect(x, y, 1, 1);
      }
      const spark = sparks[stage]?.context;
      if (spark && Math.random() < 0.3) {
        spark.fillStyle = violet();
        spark.fillRect(x, y, 1, 1);
      }
    }
  }
  document.body.append(cover);
  const clear = () => {
    const step = (seconds * 1000) / STAGES;
    const fade = (canvas: HTMLCanvasElement, delay: number, duration: number, opacity: number) =>
      canvas.animate([{ opacity }, { opacity: 0 }], {
        delay,
        duration,
        fill: "both",
        easing: "steps(3)",
      });
    blocks.forEach(({ canvas }, stage) => fade(canvas, stage * step, step, 1));
    const last = sparks.map(({ canvas }, stage) =>
      fade(canvas, stage * step + step * 0.5, step * 2.5, 0.7),
    );
    void Promise.allSettled(last.map((animation) => animation.finished)).then(() => cover.remove());
  };
  return { cover, clear };
}

const prefersStill = (view: Window) => view.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A quick wipe across the page for switching between Chat and Code. */
export function wipePage(view: Window, from: "left" | "right"): void {
  if (!prefersStill(view)) coverPage(view, from, 0.34).clear();
}

/**
 * Keeps the startup screen up until the app has drawn itself and gone quiet, then clears it in
 * blocks. Call it before the first render, which would remove the startup screen's logo.
 */
export function openPage(view: Window): void {
  if (prefersStill(view)) return;
  const { document } = view;
  const { cover, clear } = coverPage(view, "middle", 0.8);
  const logo = document.getElementById("boot-shell-logo");
  if (logo) cover.append(logo);
  const began = view.performance.now();
  const timer = view.setInterval(() => {
    const drawn = document.querySelector(
      "#root main, #root [role=main], [data-sidebar-mode-switch]",
    );
    // A page this does not know must not stay covered.
    if (!drawn && view.performance.now() - began < 3000) return;
    view.clearInterval(timer);
    view.requestIdleCallback(
      () => {
        logo?.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 160,
          fill: "both",
          easing: "steps(4)",
        });
        clear();
      },
      { timeout: 900 },
    );
  }, 60);
}

/** Pixels fly out of an element and fall. */
export function burstPixels(element: Element, kind: "violet" | "fire" = "violet"): void {
  const view = element.ownerDocument.defaultView;
  if (!view) return;
  const { left, top, width, height } = element.getBoundingClientRect();
  const bits = Array.from({ length: 70 }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 340;
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 160,
      size: 3 + Math.floor(Math.random() * 3) * 2,
      color: kind === "fire" ? pick(FIRE) : violet(),
    };
  });
  play(view, (context, now) => {
    for (const { vx, vy, size, color } of bits) {
      context.globalAlpha = Math.max(0, 1 - now / 1.4);
      context.fillStyle = color;
      // Steps of the grid, so they move like sprites.
      const x = Math.round((left + width / 2 + vx * now) / 3) * 3;
      const y = Math.round((top + height / 2 + vy * now + 420 * now * now) / 3) * 3;
      context.fillRect(x, y, size, size);
    }
    return now < 1.4;
  });
}

/** A word on the page breaks into pixels, in place, and a stroke from the left sweeps them away. */
export function swishText(view: Window, range: Range): void {
  const text = range.toString();
  const box = range.getBoundingClientRect();
  const holder = range.startContainer.parentElement;
  if (!holder || box.width === 0) return;
  const style = view.getComputedStyle(holder);
  const sample = view.document.createElement("canvas");
  sample.width = Math.ceil(box.width);
  sample.height = Math.ceil(box.height);
  const ink = sample.getContext("2d", { willReadFrequently: true });
  if (!ink) return;
  ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ink.textBaseline = "middle";
  ink.fillText(text, 0, box.height / 2);
  const { data } = ink.getImageData(0, 0, sample.width, sample.height);
  const cell = 2;
  const bits: Array<{ x: number; y: number; at: number; far: number; lift: number; hue: string }> =
    [];
  for (let y = 0; y < sample.height; y += cell) {
    for (let x = 0; x < sample.width; x += cell) {
      if ((data[(y * sample.width + x) * 4 + 3] ?? 0) < 90) continue;
      bits.push({
        x: box.left + x,
        y: box.top + y,
        at: (x / sample.width) * 0.24,
        far: 40 + Math.random() * 110,
        lift: (Math.random() - 0.65) * 46,
        hue: violet(),
      });
    }
  }
  play(view, (context, now) => {
    for (const { x, y, at, far, lift, hue } of bits) {
      const age = (now - at) / 0.42;
      if (age >= 1) continue;
      const gone = age <= 0 ? 0 : 1 - (1 - age) ** 3;
      context.globalAlpha = age <= 0 ? 1 : 1 - age;
      context.fillStyle = age <= 0 ? style.color : hue;
      context.fillRect(
        Math.round((x + far * gone) / cell) * cell,
        Math.round((y + lift * gone) / cell) * cell,
        cell,
        cell,
      );
    }
    // The stroke itself: a leaning crescent with a tail.
    const front = box.left + (now / 0.24) * (box.width + 30) - 10;
    const reach = box.height * 0.9;
    for (let step = -9; step <= 9; step++) {
      const lean = step / 9;
      const x = front - lean * 10 - (1 - lean * lean) * -8;
      for (let tail = 0; tail < 7; tail++) {
        context.globalAlpha = Math.max(0, (1 - tail / 7) * (1 - Math.abs(lean)) * (1 - now / 0.42));
        context.fillStyle = VIOLETS[Math.max(0, 3 - Math.floor(tail / 2))]!;
        context.fillRect(
          Math.round((x - tail * 4) / 3) * 3,
          Math.round((box.top + box.height / 2 + lean * reach) / 3) * 3,
          3,
          3,
        );
      }
    }
    return now < 0.7;
  });
}

/** Pixel leaves drift down the page. */
export function dropLeaves(view: Window, count = 26): void {
  const leaves = Array.from({ length: count }, () => ({
    x: Math.random() * view.innerWidth,
    wait: Math.random() * 3,
    speed: 90 + Math.random() * 90,
    sway: 14 + Math.random() * 26,
    phase: Math.random() * 6,
    cell: 2 + Math.floor(Math.random() * 3),
    color: Math.random() < 0.3 ? "#35c98d" : violet(),
  }));
  play(view, (context, now) => {
    let falling = false;
    for (const { x, wait, speed, sway, phase, cell, color } of leaves) {
      const y = (now - wait) * speed - 50;
      if (y < view.innerHeight) falling = true;
      if (now < wait || y > view.innerHeight) continue;
      const drift = Math.sin(now * 1.6 + phase) * sway;
      context.fillStyle = color;
      LEAF.forEach((line, row) => {
        for (let column = 0; column < line.length; column++) {
          if (line[column] !== "#") continue;
          context.fillRect(
            Math.round((x + drift) / cell) * cell + column * cell,
            Math.round(y / cell) * cell + row * cell,
            cell,
            cell,
          );
        }
      });
    }
    return falling;
  });
}

const KONAMI =
  "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a".split(" ");

/** The owner's entrance along the top edge of an element, following it if the page moves. */
export function playSrikanth(view: Window, edge: Element): void {
  play(view, (context, seconds) => {
    const { left, right, top } = edge.getBoundingClientRect();
    paintSrikanth(context, { left: left + 14, right: right - 14, floor: top, seconds });
    return edge.isConnected && seconds < SHOW_SECONDS;
  });
}

/** Small surprises: an old cheat code, and twenty past four. */
export function hidePixelSurprises(view: Window): void {
  let matched = 0;
  view.addEventListener("keydown", (event) => {
    matched = event.key === KONAMI[matched] ? matched + 1 : event.key === KONAMI[0] ? 1 : 0;
    if (matched < KONAMI.length) return;
    matched = 0;
    dropLeaves(view, 60);
  });
  let celebrated = "";
  view.setInterval(() => {
    const now = new Date();
    if (now.getHours() % 12 !== 4 || now.getMinutes() !== 20) return;
    const today = `${now.toDateString()} ${now.getHours()}`;
    if (today === celebrated || !view.document.hasFocus()) return;
    celebrated = today;
    dropLeaves(view, 14);
  }, 20_000);
}
