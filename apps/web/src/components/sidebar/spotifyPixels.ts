/** The now-playing card's drawing: the cover in pixels, bars that dance behind the text, progress. */

export const SPOTIFY_COLORS: readonly string[] = ["#7c4fd0", "#9d7bff", "#c4adff"];

const CELL = 4;
const COVER = 40;
const PAD = 8;
/** How many pixels the cover is wide as it comes into focus. It rests on the last one. */
const FOCUS = [2, 4, 7, 10, 20] as const;

/** The cover's three liveliest colors, dark to light. */
export function readCoverColors(image: HTMLImageElement): readonly string[] {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 8;
  const context = canvas.getContext("2d");
  if (!context) return SPOTIFY_COLORS;
  try {
    context.drawImage(image, 0, 0, 8, 8);
    const { data } = context.getImageData(0, 0, 8, 8);
    const colors = Array.from({ length: 64 }, (_, index) => {
      const [red = 0, green = 0, blue = 0] = data.subarray(index * 4, index * 4 + 3);
      const high = Math.max(red, green, blue);
      return { red, green, blue, high, spread: high - Math.min(red, green, blue) };
    })
      .toSorted((left, right) => right.spread + right.high * 0.4 - left.spread - left.high * 0.4)
      .slice(0, 12);
    const picked = [colors[0]!, colors[5]!, colors[11]!].toSorted((a, b) => a.high - b.high);
    return picked.map(({ red, green, blue, high }) => {
      // A black cover still needs bars that show.
      const lift = high < 110 ? 110 / Math.max(1, high) : 1;
      const channel = (value: number) => Math.min(255, Math.round(value * lift));
      return `rgb(${channel(red)} ${channel(green)} ${channel(blue)})`;
    });
  } catch {
    // The image host did not allow reading its pixels.
    return SPOTIFY_COLORS;
  }
}

export interface SpotifyFrame {
  readonly width: number;
  readonly height: number;
  readonly seconds: number;
  /** 1 while playing, easing to 0 when paused. */
  readonly level: number;
  readonly progress: number;
  /** The pointer is on the progress line, which then stands taller. */
  readonly seeking: boolean;
  readonly cover: HTMLImageElement | null;
  readonly colors: readonly string[];
  readonly sinceTrack: number;
}

/** The bars are a drawing, not a reading of the sound, which the system does not share. */
export function paintSpotify(context: CanvasRenderingContext2D, frame: SpotifyFrame): void {
  const { width, height, seconds, level, colors } = frame;
  context.clearRect(0, 0, width, height);
  const columns = Math.floor(width / CELL);
  const rows = Math.floor(height / CELL) - 1;
  const beat = Math.max(0, Math.sin(seconds * Math.PI * 3.9)) ** 6;
  for (let column = 0; column < columns; column++) {
    const wave =
      0.42 +
      0.3 * Math.sin(seconds * 5.1 + column * 0.55) * Math.sin(seconds * 2.3 - column * 0.21) +
      0.28 * Math.sin(seconds * 9.7 + column * 1.9) +
      0.25 * beat * Math.cos(column * 0.4);
    const tall = Math.max(1, Math.round(Math.max(0, wave) * rows * 0.85 * level));
    for (let row = 0; row < tall; row++) {
      const share = row / rows;
      context.globalAlpha = (0.1 + 0.28 * level) * (1 - share * 0.55);
      context.fillStyle = colors[Math.min(colors.length - 1, Math.floor(share * 3.2))]!;
      context.fillRect(column * CELL, height - CELL * 2 - row * CELL, CELL - 1, CELL - 1);
    }
  }
  const lit = Math.round(frame.progress * columns);
  for (let column = 0; column < columns; column++) {
    context.globalAlpha = column < lit ? 1 : 0.18;
    context.fillStyle = column < lit ? colors.at(-1)! : "#8f94a3";
    const tall = frame.seeking ? CELL + 3 : CELL - 1;
    context.fillRect(column * CELL, height - tall, CELL - 1, tall);
  }
  context.globalAlpha = 1;
  const top = Math.round((height - CELL - COVER) / 2);
  if (!frame.cover) {
    context.fillStyle = colors[0]!;
    context.fillRect(PAD, top, COVER, COVER);
    return;
  }
  // A new cover comes into focus in steps.
  const cells = FOCUS[Math.min(FOCUS.length - 1, Math.floor(frame.sinceTrack / 0.16))]!;
  const small = shrink(context, frame.cover, cells);
  context.imageSmoothingEnabled = false;
  context.drawImage(small, 0, 0, cells, cells, PAD, top, COVER, COVER);
}

let scratch: { canvas: HTMLCanvasElement; image: HTMLImageElement; cells: number } | null = null;

/** The cover averaged down to a few pixels; kept, since most frames draw the same one. */
function shrink(context: CanvasRenderingContext2D, image: HTMLImageElement, cells: number) {
  if (scratch?.image === image && scratch.cells === cells) return scratch.canvas;
  const canvas = context.canvas.ownerDocument.createElement("canvas");
  canvas.width = canvas.height = cells;
  const small = canvas.getContext("2d");
  if (small) {
    small.imageSmoothingQuality = "high";
    small.drawImage(image, 0, 0, cells, cells);
  }
  scratch = { canvas, image, cells };
  return canvas;
}
