/** Bars and columns drawn as solid runs of pixels, shaded in five steps of one color. */

export type Shades = readonly string[];

/** The order a 4 by 4 patch fills in, which blends two shades without a visible line between. */
const PATCH = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Five steps around a color, dark to light. The middle one is the color itself. */
export function shadesOf([red, green, blue]: readonly [number, number, number]): Shades {
  const mix = (toward: number, amount: number) =>
    `rgb(${[red, green, blue].map((channel) => Math.round(channel + (toward - channel) * amount)).join(" ")})`;
  return [mix(0, 0.5), mix(0, 0.24), mix(0, 0), mix(255, 0.28), mix(255, 0.62)];
}

const resolved = new Map<string, Shades>();

/** Reads any CSS color, variables included, the way the element would show it. */
export function readShades(element: HTMLElement, color: string): Shades {
  const probe = element.ownerDocument.createElement("span");
  probe.style.color = color;
  element.parentElement?.append(probe);
  const shown = getComputedStyle(probe).color;
  probe.remove();
  let shades = resolved.get(shown);
  if (!shades) {
    const dot = element.ownerDocument.createElement("canvas");
    dot.width = dot.height = 1;
    const ink = dot.getContext("2d");
    if (!ink) return shadesOf([157, 123, 255]);
    ink.fillStyle = shown;
    ink.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = ink.getImageData(0, 0, 1, 1).data;
    shades = shadesOf([red, green, blue]);
    resolved.set(shown, shades);
  }
  return shades;
}

/** One of five shades, dithered toward the next so steps have no edge. */
export function shadeAt(shades: Shades, level: number, column: number, row: number): string {
  const patch = (PATCH[(row % 4) * 4 + (column % 4)]! + 0.5) / 16;
  const index = Math.floor(level) + (level % 1 > patch ? 1 : 0);
  return shades[Math.min(shades.length - 1, Math.max(0, index))]!;
}

export interface PixelBarFrame {
  readonly width: number;
  readonly height: number;
  readonly cell: number;
  /** Laid end to end from the start; shares are of the whole width. */
  readonly parts: ReadonlyArray<{
    readonly share: number;
    readonly shades: Shades;
    readonly dim: boolean;
  }>;
  /** A share at the far end that is spoken for but not used. */
  readonly reserve: number;
  readonly seconds: number;
  /** Waves run toward the tip and sparks fly off it. Otherwise the bar only holds its shading. */
  readonly lively: boolean;
}

export function paintPixelBar(context: CanvasRenderingContext2D, frame: PixelBarFrame): void {
  const { width, height, cell, parts, seconds, lively } = frame;
  context.clearRect(0, 0, width, height);
  const columns = Math.floor(width / cell);
  const rows = Math.max(1, Math.round(height / cell));
  const block = (column: number, row: number) =>
    context.fillRect(column * cell, row * cell, cell, cell);

  const reserved = Math.round(frame.reserve * columns);
  context.fillStyle = "rgb(140 140 150 / 45%)";
  for (let column = columns - reserved; column < columns; column++) {
    for (let row = 0; row < rows; row++) if ((column + row) % 2 === 0) block(column, row);
  }

  const used = parts.reduce((sum, part) => sum + part.share, 0);
  const tip = Math.min(1, used) * columns;
  if (tip <= 0) return;
  const whole = used > 0.995;
  const crumble = whole || !lively ? 0 : Math.min(30 / cell, parts.at(-1)!.share * columns * 0.6);
  const light = ((seconds / 4.5) % 1) * (tip + 60) - 30;
  let start = 0;
  parts.forEach((part, position) => {
    const end = position === parts.length - 1 ? tip : start + part.share * columns;
    const last = position === parts.length - 1;
    // Everything present gets at least a sliver, and one empty column keeps neighbors apart.
    const from = Math.round(start);
    const to = Math.max(from + 1, Math.round(end) - (last || end - start < 3 ? 0 : 1));
    for (let column = from; column < (last && crumble ? to + 8 : to); column++) {
      if (column >= columns) break;
      const loose = crumble ? (column - (tip - crumble)) / crumble : 0;
      for (let row = 0; row < rows; row++) {
        // Solid until the tip, then fewer and fewer pixels; those past it blink in and out.
        if (loose > 0) {
          const blink = hash(column, row + Math.floor(seconds * 5 + hash(row, column) * 9) * 7);
          if ((loose > 1 ? blink * 0.62 : hash(column, row)) < loose * 0.72) continue;
        }
        const wave = lively
          ? Math.sin(column * 0.1 * cell - seconds * 5 + Math.sin(row * 1.7) * 1.1) * 0.6 +
            Math.sin(column * 0.035 * cell - seconds * 2.6 + row) * 0.45 +
            Math.max(0, 1 - Math.abs(column - light - row) / 9) * 1.3
          : 0;
        const level = 0.7 + (column / tip) * 1.5 + (1 - row / rows) * 0.6 + wave;
        context.globalAlpha = part.dim ? 0.22 : 1;
        context.fillStyle = shadeAt(part.shades, level, column, row);
        block(column, row);
      }
    }
    start = end;
  });
  const shades = parts.at(-1)!.shades;
  for (let spark = 0; lively && !whole && spark < 7; spark++) {
    const run = seconds * (0.8 + hash(spark, 3) * 0.9) + hash(spark, 9);
    const age = run % 1;
    const column = Math.floor(tip + (age * 52) / cell);
    if (column >= columns - reserved) continue;
    context.globalAlpha = 1 - age;
    context.fillStyle = shades[age < 0.4 ? 4 : 3]!;
    block(column, Math.floor(hash(spark, Math.floor(run)) * rows));
  }
  context.globalAlpha = 1;
}
