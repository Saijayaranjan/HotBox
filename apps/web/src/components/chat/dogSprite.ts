/** A good boy, drawn as text: each letter is one pixel. */

const COLORS: Readonly<Record<string, string>> = {
  b: "#d1935a",
  e: "#7f4c2a",
  w: "#fff3e0",
  k: "#241019",
  t: "#ff7285",
  r: "#e0343c",
  y: "#ffc83d",
  h: "#ff5c7a",
  s: "#efe7ff",
};

export const DOG_WIDTH = 37;
export const DOG_HEIGHT = 27;

const HEAD = [
  "..bbbbwbbbb..",
  ".bbbbbwbbbbb.",
  "eebbbbwbbbbee",
  "eeebbwwwbbeee",
  "eeebkwwwkbeee",
  "eeebkwwwkbeee",
  "eeebwwkwwbeee",
  "eeewwkkkwweee",
  ".eewwwkwwwee.",
  ".e.wwkwkww.e.",
  "....wwwww....",
];
const PANTING = ["....wtttw....", ".....ttt....."];
const BLINK = ["eeebbwwwbbeee", "eeebkwwwkbeee"];
const BODY = [
  "...rrrrrrr...",
  "..brrryrrrb..",
  "..bbwwywwbb..",
  ".bbbwwwwwbbb.",
  ".bbbwwwwwbbb.",
  "bbbbwwwwwbbbb",
  "bbbbbwwwbbbbb",
  "bbbebwwwbebbb",
  "bbbebbwbbebbb",
  "bbwwwbbbwwwbb",
  ".wwwwb.bwwww.",
];
const TAILS = [
  ["..bb", ".bb.", "bb..", "b..."],
  ["....", "..b.", "bbb.", "bb.."],
  ["....", "....", "bbbb", "bbb."],
];
const WOOF = [
  "s.s.s.sss.sss.sss.s",
  "s.s.s.s.s.s.s.s...s",
  "s.s.s.s.s.s.s.ss..s",
  "sssss.s.s.s.s.s....",
  ".s.s..sss.sss.s...s",
];
const HEART = [".h.h.", "hhhhh", ".hhh.", "..h.."];

export interface DogPose {
  readonly frame: number;
  /** Just been petted: it barks, bounces and wags twice as fast. */
  readonly happy: boolean;
}

function stamp(context: CanvasRenderingContext2D, art: readonly string[], x: number, y: number) {
  art.forEach((line, row) => {
    for (let column = 0; column < line.length; column++) {
      const color = COLORS[line[column]!];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(x + column, y + row, 1, 1);
    }
  });
}

/** Draws the dog sitting, one canvas pixel to each of its pixels. */
export function paintDog(context: CanvasRenderingContext2D, { frame, happy }: DogPose): void {
  context.clearRect(0, 0, DOG_WIDTH, DOG_HEIGHT);
  const hop = happy ? [0, 1, 2, 1][Math.floor(frame / 2) % 4]! : 0;
  const top = DOG_HEIGHT - BODY.length - hop;
  const wag = [0, 1, 2, 1][Math.floor(frame / (happy ? 1 : 2)) % 4]!;
  stamp(context, TAILS[wag]!, 13, top + 5);
  stamp(context, BODY, 1, top);
  const panting = frame % 26 < 18;
  const nod = !happy && panting && Math.floor(frame / 3) % 2 === 0 ? 1 : 0;
  const head = [
    ...HEAD.slice(0, 4),
    ...(frame % 38 < 2 ? BLINK : HEAD.slice(4, 6)),
    ...(panting ? [...HEAD.slice(6, 9), ...PANTING] : HEAD.slice(6)),
  ];
  stamp(context, head, 1, top - 9 + nod);
  if (happy) {
    if (Math.floor(frame / 6) % 2 === 0) stamp(context, WOOF, 15, 5);
    else stamp(context, HEART, 20, 3 + (Math.floor(frame / 2) % 3));
  }
}
