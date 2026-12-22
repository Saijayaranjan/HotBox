// The top level's pixel band, after Claude Code's. The sweep, the per-row waves and the timing are
// adapted from youqisibun/dsh-claude-effort-slider (MIT, Copyright (c) 2026 youqisibun).

const ROWS = 6;
const TURN = Math.PI * 2;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The same number for the same cell every frame, so a cell keeps its own character. */
function hash(column: number, row: number, salt: number): number {
  const value = Math.sin(column * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** A slow random value per cell that eases from one step to the next. */
function drift(column: number, row: number, seconds: number, rate: number, salt: number): number {
  const at = seconds * rate + hash(column, row, salt) * 7;
  const step = Math.floor(at);
  const mix = at - step;
  const ease = mix * mix * (3 - 2 * mix);
  return (
    hash(column + step, row, salt + 1) * (1 - ease) + hash(column + step + 1, row, salt + 1) * ease
  );
}

const DARK = {
  wash: ["92, 58, 168", "104, 66, 196"],
  cell: "rgb(168, 140, 240)",
  bright: "rgb(226, 212, 255)",
  spark: "#fff",
} as const;
const LIGHT = {
  wash: ["150, 120, 214", "124, 88, 200"],
  cell: "rgb(112, 76, 190)",
  bright: "rgb(238, 230, 255)",
  spark: "#fff",
} as const;

export interface EffortPixelFrame {
  readonly width: number;
  readonly height: number;
  readonly dark: boolean;
  /** Where the knob is, in pixels from the low end. Nothing is drawn past it. */
  readonly knob: number;
  /** 0 at the lowest level, 1 at the highest. Drives how far, how dense, how bright and how fast. */
  readonly heat: number;
  /** Runs faster with heat; the caller adds it up so a level change never makes the band jump. */
  readonly flow: number;
  readonly seconds: number;
  /** Seconds since the level last went up, for the wave that leaves the knob. */
  readonly sinceStep: number;
}

/**
 * One frame. Pixels gather behind the knob and every row carries its own wave left. The lowest
 * level has a few faint ones, and each level adds to them until they fill the track.
 */
export function paintEffortPixels(context: CanvasRenderingContext2D, frame: EffortPixelFrame) {
  const { width, height, heat, flow, seconds } = frame;
  const palette = frame.dark ? DARK : LIGHT;
  const size = height / ROWS;
  const block = size * 0.76;
  const inset = (size - block) / 2;
  const knob = Math.max(1, frame.knob);
  context.globalAlpha = 1;
  context.clearRect(0, 0, width, height);
  // The band grows out of the knob: a short tail when quick, the whole fill at the top.
  const tail = Math.min(knob, size * 5 + width * 0.92 * heat ** 1.2);
  const wash = context.createLinearGradient(knob - tail, 0, knob, 0);
  wash.addColorStop(0, `rgba(${palette.wash[0]}, 0)`);
  wash.addColorStop(0.35, `rgba(${palette.wash[0]}, ${0.42 * heat ** 1.4})`);
  wash.addColorStop(1, `rgba(${palette.wash[1]}, ${0.1 + 0.85 * heat ** 1.4})`);
  context.fillStyle = wash;
  context.fillRect(knob - tail, 0, tail, height);

  const strength = 0.3 + 0.7 * heat;
  // Reaching a higher level sends a bright front left, stronger the higher it is.
  const front = knob - frame.sinceStep * width * (0.7 + 0.5 * heat);
  const surge = knob - ((((flow / 3.4) % 1) + 1) % 1) * width * 1.5;
  const columns = Math.ceil(knob / size);
  for (let row = 0; row < ROWS; row++) {
    // Both waves travel at one speed, so together they still only move left.
    const waves = 3 + Math.floor(hash(0, row, 47) * 5);
    const speed = 5 + 8 * hash(0, row, 43);
    const second = 2 + Math.floor(hash(0, row, 61) * 4);
    for (let column = 0; column < columns; column++) {
      const x = column * size + inset;
      const share = 1 - (knob - x) / tail;
      if (share < 0) continue;
      const along = x / width;
      const first = (along * waves + (flow * speed) / TURN + hash(0, row, 53)) % 1;
      const other =
        (along * second + (flow * speed * second) / waves / TURN + hash(0, row, 71)) % 1;
      const pulse = Math.max(
        (1 - first) ** (2.6 + 3.4 * hash(column, row, 17)),
        (1 - other) ** 3.4 * (0.55 + 0.45 * hash(column, row, 19)),
      );
      const flicker = drift(column, row, seconds, 0.6 + 0.9 * heat, 5);
      // Low levels leave most cells empty; each level fills in more of them.
      const filled = clamp((0.25 + 0.95 * heat + 0.35 * share - hash(column, row, 37)) / 0.12);
      const present =
        clamp(share / 0.32) *
        filled *
        (0.55 + 0.45 * clamp((flicker - (1 - share) * 0.4) / 0.3)) *
        strength;
      if (present < 0.01) continue;
      const y = row * size + inset;
      context.globalAlpha = clamp(present * (0.3 + 0.5 * hash(column, row, 29)));
      context.fillStyle = palette.cell;
      context.fillRect(x, y, block, block);

      const crest = (at: number, spread: number) =>
        clamp(1 - Math.abs(x - at + (row - 2.5) * size * 0.35) / (width * spread));
      const light = Math.max(
        pulse * (0.4 + 0.6 * share),
        crest(front, 0.1) * (0.6 + 0.4 * heat),
        crest(surge, 0.07) * 0.75 * clamp((heat - 0.45) / 0.4),
      );
      if (light > 0.06) {
        context.globalAlpha = clamp(present * light * (0.55 + 0.45 * hash(column, row, 71)) * 1.15);
        context.fillStyle = palette.bright;
        context.fillRect(x, y, block, block);
      }
      // A few cells catch the light by themselves, more of them at the top.
      const glint = drift(column, row, seconds, 2.2, 83);
      const rare = 0.985 - 0.045 * heat;
      if (glint > rare && share > 0.3) {
        context.globalAlpha = clamp((glint - rare) / 0.04) * strength;
        context.fillStyle = palette.spark;
        context.fillRect(x, y, block, block);
      }
    }
  }
  context.globalAlpha = 1;
}
