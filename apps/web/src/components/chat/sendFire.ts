/** A small flame in the app icon's four colors, layered from a red edge to a cream heart. */

/** The button's own square; the button clips it to a circle. */
export const FIRE_SIZE = 16;
const CENTER = (FIRE_SIZE - 1) / 2;
/** How deep into the flame each color starts. */
const LAYERS = [
  [0.78, "#ffffb0"],
  [0.52, "#ffc200"],
  [0.24, "#ff5e00"],
  [0, "#db0000"],
] as const;

const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Random heights on a grid, joined smoothly. */
function noise(x: number, y: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = (x - left) ** 2 * (3 - 2 * (x - left));
  const down = (y - top) ** 2 * (3 - 2 * (y - top));
  const upper = hash(left, top) * (1 - across) + hash(left + 1, top) * across;
  const lower = hash(left, top + 1) * (1 - across) + hash(left + 1, top + 1) * across;
  return upper * (1 - down) + lower * down;
}

/** `heat` runs from glowing coals at 0 to a full blaze at 1. */
export function paintSendFire(
  context: CanvasRenderingContext2D,
  heat: number,
  seconds: number,
): void {
  context.fillStyle = "#2c0905";
  context.fillRect(0, 0, FIRE_SIZE, FIRE_SIZE);
  // At full heat the flame is taller than the button, which then is all fire.
  const tall = 4 + 19 * heat ** 0.9;
  const wide = FIRE_SIZE * (0.42 + 0.34 * heat);
  // The whole flame leans and the tip leans most.
  const lean = Math.sin(seconds * 3.1) * 1.4 + Math.sin(seconds * 5.3 + 1) * 0.8;
  for (let y = 0; y < FIRE_SIZE; y++) {
    const up = (FIRE_SIZE - y - 0.5) / tall;
    if (up > 1) continue;
    const middle = CENTER + lean * up ** 1.6 * (0.4 + heat);
    const spread = wide * (1 - up ** 1.7);
    for (let x = 0; x < FIRE_SIZE; x++) {
      // Gaps rise through the flame, small at the base and tearing it into tongues at the top.
      const gaps =
        noise(x * 0.38, y * 0.28 + seconds * 5.5) * 0.75 +
        noise(x * 0.85 + 9, y * 0.55 + seconds * 9) * 0.25;
      const core = 1 - Math.abs(x - middle) / Math.max(0.5, spread);
      const depth = core * (1.12 - up * 0.72) - gaps * (0.3 + up * 0.72) + 0.14 * heat;
      const color = LAYERS.find(([from]) => depth > from)?.[1];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(x, y, 1, 1);
    }
  }
}
