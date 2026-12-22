/** The owner's entrance: a rider wheelies along an edge, and the name burns in behind the bike. */

const NAME = [
  ".XXXXX..XXXXXX..XX.XXX..XX....X....XXX...XX.XXXXXX.XX...XXX",
  "XXXXXXX.XXXXXXX.XX.XXX..XX...XXX...XXX...XX.XXXXXX.XX...XXX",
  "XX...XX.XX...XX.XX.XXX..XX..XXXXX..XXXX..XX...XX...XX...XXX",
  "XX......XX...XX.XX.XXX.XX..XXX.XXX.XXXX..XX...XX...XX...XXX",
  "XXXXXX..XX...XX.XX.XXXXX...XX...XX.XXXXX.XX...XX...XXXXXXXX",
  ".XXXXXX.XXXXXX..XX.XXXXXX..XX...XX.XX.XX.XX...XX...XXXXXXXX",
  ".....XX.XXXXXXX.XX.XXX.XXX.XXXXXXX.XX.XXXXX...XX...XX...XXX",
  "XX...XX.XX...XX.XX.XXX..XX.XXXXXXX.XX..XXXX...XX...XX...XXX",
  "XXXXXXX.XX...XX.XX.XXX..XX.XX...XX.XX..XXXX...XX...XX...XXX",
  ".XXXXX..XX...XX.XX.XXX..XX.XX...XX.XX...XXX...XX...XX...XXX",
] as const;
const NAME_WIDTH = NAME[0].length;

const COLORS: Readonly<Record<string, string>> = {
  r: "#8d5bff",
  c: "#8fe8ff",
  j: "#3b2b63",
  l: "#5a4394",
  g: "#b9bfd0",
  y: "#fff3b0",
  o: "#ff5e00",
  O: "#ff9a3c",
  s: "#211a30",
  p: "#2a3350",
  m: "#7d8496",
  M: "#4d5366",
  x: "#d7dbe6",
  b: "#17131f",
  G: "#ffd23f",
  D: "#d99a00",
  R: "#ff4d6d",
};

const BIKE_WIDTH = 34;
const BIKE_HEIGHT = 23;
const REAR = { x: 6.5, y: 18 };
const FRONT = { x: 27, y: 18 };
const WHEEL = 4.6;
const RIDER = [
  "..............rrrrr...............",
  ".............rrrrrrr..............",
  ".............rrrcccc..............",
  ".............rrrcccc..............",
  "..............rrrrr...............",
  "............jjjjjj................",
  "...........jjjlljjj...............",
  "..........jjjjjlljjjjjg...........",
  "..........jjjjjj..lljjgg..........",
  "....s.....jjjjjj.OOOOO.ggy........",
  "..sssssssssjjjj.OoooooO.gyy.......",
  "...ssssssspppppoooooooo.gg........",
  "......mmm.pppppppmmmoo...gg.......",
  ".....mm.MMMMppppMmmmMM...gg.......",
  "..........MMMpppMmmMM.....gg......",
  ".......xxxxxMMppp.MMM.....gg......",
  ".xxxxxxxxx...bbbb..........gg.....",
];
const CROWN = ["G...G...G", "GG.GGG.GG", "GGGGGGGGG", "GRGGRGGRG", "DDDDDDDDD"];
const FIRE = ["#ffffb0", "#ffc200", "#ff8a00", "#ff5e00", "#db0000"] as const;

export const SHOW_SECONDS = 5.2;
const RIDE_SECONDS = 1.7;
const CELL = 3;

const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The bike's color at one of its own pixels, with the wheels turned to `spin`. */
function bikePixel(x: number, y: number, spin: number): string | null {
  const drawn = COLORS[RIDER[y]?.[x] ?? "."];
  if (drawn) return drawn;
  for (const { x: cx, y: cy } of [REAR, FRONT]) {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const far = Math.hypot(dx, dy);
    if (far > WHEEL) continue;
    if (far > WHEEL - 1.5) return "#2b2637";
    if (far < 1.1) return "#d7dbe6";
    const turn = (((Math.atan2(dy, dx) + spin) / Math.PI) * 3 + 60) % 1;
    return turn < 0.3 ? "#8d93a6" : null;
  }
  return null;
}

export interface ShowFrame {
  /** The edge it all happens on, in page pixels. */
  readonly left: number;
  readonly right: number;
  readonly floor: number;
  readonly seconds: number;
}

/** One frame of the entrance. Everything is drawn above `floor`. */
export function paintSrikanth(context: CanvasRenderingContext2D, frame: ShowFrame): void {
  const { left, right, floor, seconds } = frame;
  const width = right - left;
  const block = (x: number, y: number, size: number, color: string, alpha = 1) => {
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.fillRect(Math.round(x / CELL) * CELL, Math.round(y / CELL) * CELL, size, size);
  };
  const ride = seconds / RIDE_SECONDS;
  const rear = left - 140 + ride * (width + 320);
  const ending = clamp((seconds - (SHOW_SECONDS - 1)) / 1);

  // The trail the tire leaves burns down behind it.
  for (let x = left; x < right; x += CELL) {
    const passed = (x - left + 140) / (width + 320);
    const age = seconds - passed * RIDE_SECONDS;
    if (age < 0 || x > rear) continue;
    const near = 1 - Math.abs((x - left) / width - 0.5) * 1.2;
    const life = Math.max(clamp(1 - age / 1.3), 0.55 * near * (1 - ending) * clamp(age / 0.3));
    // Neighbors share a flame, so it burns in tongues and dies out in patches.
    const slot = Math.floor(x / (CELL * 3));
    const tongue =
      hash(slot, Math.floor(seconds * 11)) * 0.6 + hash(x, Math.floor(seconds * 16)) * 0.4;
    const tall = Math.round((life * (1 - ending) * 17 - 3) * (0.25 + 0.75 * tongue));
    for (let row = 0; row < tall; row++) {
      const share = tall < 4 ? 0.5 + row / 8 : row / tall;
      block(x, floor - (row + 1) * CELL, CELL, FIRE[Math.min(4, Math.floor(share * 5))]!, 0.92);
    }
  }

  // The name: each letter column lights as the bike goes by, then glows until it burns away.
  const size = Math.max(3, Math.min(6, Math.floor((width * 0.62) / NAME_WIDTH)));
  const nameLeft = left + (width - NAME_WIDTH * size) / 2;
  const nameTop = floor - NAME.length * size - 34;
  for (let column = 0; column < NAME_WIDTH; column++) {
    const x = nameLeft + column * size;
    const lit = seconds - ((x - left + 140) / (width + 320)) * RIDE_SECONDS - 0.12;
    if (lit < 0) continue;
    const rise = (1 - clamp(lit / 0.35)) ** 2;
    for (let row = 0; row < NAME.length; row++) {
      if (NAME[row]![column] !== "X") continue;
      const burn = hash(column, row) * 0.75;
      if (ending > burn + 0.25) continue;
      const leaving = clamp((ending - burn) / 0.25);
      const glow =
        row / NAME.length +
        0.28 * hash(column + Math.floor(seconds * 9), row) -
        (lit < 0.3 ? 0.6 : 0);
      const color =
        leaving > 0 ? FIRE[3]! : FIRE[Math.min(4, Math.max(0, Math.floor(glow * 4.2)))]!;
      context.globalAlpha = 1 - leaving;
      context.fillStyle = "#3a0805";
      const y = nameTop + row * size + rise * 46 - leaving * 40;
      context.fillRect(Math.round(x) + 2, Math.round(y) + 3, size, size);
      context.fillStyle = color;
      context.fillRect(Math.round(x), Math.round(y), size, size);
    }
  }

  // The crown lands once the name stands, bounces, and leaves with it.
  const landed = seconds - RIDE_SECONDS - 0.15;
  if (landed > 0) {
    const fall = clamp(landed / 0.32);
    const bounce =
      landed > 0.32
        ? Math.abs(Math.sin((landed - 0.32) * 9)) * 12 * Math.exp(-(landed - 0.32) * 5)
        : 0;
    const crownSize = size + 1;
    const x = left + (width - CROWN[0]!.length * crownSize) / 2;
    const y =
      nameTop - CROWN.length * crownSize - 5 - (1 - fall * fall) * 130 - bounce - ending * 60;
    CROWN.forEach((line, row) => {
      for (let column = 0; column < line.length; column++) {
        const color = COLORS[line[column]!];
        if (!color) continue;
        context.globalAlpha = 1 - ending;
        // A glint runs across the gold.
        const shine = (column + row - seconds * 16 + 400) % 26 < 1.5;
        context.fillStyle = shine && line[column] === "G" ? "#ffffff" : color;
        context.fillRect(
          Math.round(x + column * crownSize),
          Math.round(y + row * crownSize),
          crownSize,
          crownSize,
        );
      }
    });
    const spray = landed - 0.32;
    if (spray > 0 && spray < 1.5) {
      for (let bit = 0; bit < 46; bit++) {
        const angle = -Math.PI * hash(bit, 1);
        const speed = 110 + 210 * hash(bit, 2);
        block(
          left + width / 2 + Math.cos(angle) * speed * spray,
          nameTop - 10 + Math.sin(angle) * speed * spray + 330 * spray * spray,
          CELL + (bit % 2) * CELL,
          ["#ffd23f", "#ffffb0", "#9d7bff", "#ff5e00"][bit % 4]!,
          1 - spray / 1.5,
        );
      }
    }
  }

  if (ride > 1.05) return;
  // Up on the back wheel through the middle of the ride, down again at the end.
  const lift = 0.5 * Math.sin(Math.PI * clamp((ride - 0.12) / 0.8)) ** 0.7;
  const spin = -seconds * 22;
  const cos = Math.cos(lift);
  const sin = Math.sin(lift);
  const originY = floor - (WHEEL + 0.4) * CELL;
  for (let cellY = -30; cellY < 9; cellY++) {
    for (let cellX = -10; cellX < 32; cellX++) {
      // Turned back into the bike's own pixels, so it stays on the grid while it leans.
      const x = Math.floor(cellX * cos - cellY * sin + REAR.x);
      const y = Math.floor(cellX * sin + cellY * cos + REAR.y);
      if (x < 0 || x >= BIKE_WIDTH || y < 0 || y >= BIKE_HEIGHT) continue;
      const color = bikePixel(x, y, spin);
      if (color) block(rear + cellX * CELL, originY + cellY * CELL, CELL, color);
    }
  }
  for (let puff = 0; puff < 26; puff++) {
    const far = (hash(puff, 5) + seconds * 5) % 1;
    const step = Math.floor(seconds * 20);
    block(
      rear - 22 - far * 62,
      originY - 3 + (hash(puff, step) - 0.5) * (6 + far * 22) + lift * 14,
      far < 0.5 ? CELL * 2 : CELL,
      FIRE[Math.min(4, Math.floor(far * 5))]!,
      1 - far * 0.8,
    );
  }
  context.globalAlpha = 1;
}
