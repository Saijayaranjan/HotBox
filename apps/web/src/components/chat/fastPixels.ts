/** Fast mode's drawing: streaks tearing past, and a bolt of lightning when it is switched on. */

const CELL = 2;
const STREAKS = ["#ffffb0", "#ffc200", "#ff9000", "#b35400"] as const;
const BOLT_SECONDS = 0.42;

const hash = (value: number) => {
  const wave = Math.sin(value * 127.1) * 43758.5453;
  return wave - Math.floor(wave);
};

export interface FastFrame {
  readonly width: number;
  readonly height: number;
  readonly seconds: number;
  /** Seconds since the mode was switched on. */
  readonly sinceOn: number;
  /** Ultrafast has more streaks, and quicker ones. */
  readonly ultra: boolean;
}

export function paintFastPixels(context: CanvasRenderingContext2D, frame: FastFrame): void {
  const { width, height, seconds, ultra } = frame;
  context.globalAlpha = 1;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "rgb(255 144 0 / 16%)";
  context.fillRect(0, 0, width, height);
  const columns = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  const count = Math.round(rows * (ultra ? 1.5 : 0.85));
  for (let index = 0; index < count; index++) {
    const length = 5 + Math.floor(hash(index + 3) * 9);
    const span = columns + length * 2;
    const speed = (ultra ? 95 : 58) * (0.6 + 0.8 * hash(index + 11));
    const run = hash(index + 29) * span + seconds * speed;
    const lap = Math.floor(run / span);
    // Each pass takes another row, so no line of streaks repeats.
    const row = Math.floor(hash(index * 7.3 + lap * 3.1) * rows);
    const head = columns + length - (run % span);
    for (let cell = 0; cell < length; cell++) {
      context.globalAlpha = (1 - cell / length) * 0.75;
      context.fillStyle = STREAKS[Math.min(3, Math.floor((cell / length) * 4))]!;
      context.fillRect(Math.floor(head + cell) * CELL, row * CELL, CELL, CELL);
    }
  }
  if (frame.sinceOn < BOLT_SECONDS) {
    // Two strikes, the second dimmer.
    const strike = frame.sinceOn / BOLT_SECONDS;
    const glow = strike < 0.35 ? 1 : strike < 0.5 ? 0 : 0.8 * (1 - strike) * 2;
    context.globalAlpha = glow * 0.5;
    context.fillStyle = "#fff3c4";
    context.fillRect(0, 0, width, height);
    context.globalAlpha = Math.min(1, glow);
    context.fillStyle = "#ffffff";
    let row = rows / 2;
    for (let column = 0; column < columns; column++) {
      const next = Math.min(rows - 1, Math.max(0, row + (hash(column * 1.7 + 5) - 0.5) * 5));
      const from = Math.floor(Math.min(row, next));
      context.fillRect(
        column * CELL,
        from * CELL,
        CELL,
        (Math.abs(Math.floor(next) - Math.floor(row)) + 1) * CELL,
      );
      row = next;
    }
  }
  context.globalAlpha = 1;
}
