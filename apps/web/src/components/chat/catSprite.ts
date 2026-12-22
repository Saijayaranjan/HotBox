/** An orange tabby, drawn as text: each letter is one pixel. */

const COLORS: Readonly<Record<string, string>> = {
  o: "#ff9a4a",
  d: "#d9622b",
  c: "#ffe9cf",
  p: "#ff8fa3",
  k: "#241019",
  h: "#ff5c7a",
};

export const CAT_WIDTH = 28;
export const CAT_HEIGHT = 26;
/** The row the paws stand on. */
const GROUND = 26;

const HEAD = [
  ".o......o.",
  "odo....odo",
  "opoo..oopo",
  "ooodooodoo",
  "ooodddoooo",
  "oookoookoo",
  "oookoookoo",
  "cccoppoccc",
  "ccccccccc.",
  ".cccccccc.",
];
const EYES_SHUT = ["oooooooooo", "ookkookkoo"];
const BODY = [
  "..ooooooooooooo.",
  ".oodoodoodoooooo",
  "ooodoodoodoooooo",
  "ooodoodoodoooocc",
  "ooooooooooooooc.",
  ".occcccccccccoo.",
];
/** Four steps of a walk: near legs in orange, far legs darker. */
const LEGS = [
  [".oo.dd...oo.dd..", ".oo..dd..oo..dd.", ".cc...c..cc...c."],
  ["..oodd....oodd..", "..oodd....oodd..", "..ccd.....ccd..."],
  ["..ddoo....ddoo..", ".dd..oo..dd..oo.", ".c...cc..c...cc."],
  ["..ddoo....ddoo..", "..ddoo....ddoo..", "..dcc.....dcc..."],
];
const TAILS = [
  ["oo...", "ood..", ".oo..", ".ood.", "..oo.", "..ooo"],
  [".oo..", ".od..", ".oo..", ".ood.", "..oo.", "..ooo"],
  ["..oo.", ".odo.", ".oo..", ".ood.", "..oo.", "..ooo"],
];
const SITTING = [
  ".....ooooo..",
  "....ooooooo.",
  "...odooooooo",
  "..oodoooocoo",
  "..odooooccco",
  ".oodooooccco",
  ".ooooooocodo",
  ".oooooooccdo",
  "ooooooooccoo",
  "oooooocccccc",
];
const HEART = [".h.h.", "hhhhh", "hhhhh", ".hhh.", "..h.."];

export interface CatPose {
  readonly mood: "walk" | "sit" | "happy";
  /** Counts drawn frames; every part keeps its own pace from it. */
  readonly frame: number;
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

/** Draws the cat facing right, one canvas pixel to each of its pixels. */
export function paintCat(context: CanvasRenderingContext2D, { mood, frame }: CatPose): void {
  context.clearRect(0, 0, CAT_WIDTH, CAT_HEIGHT);
  const shut = mood === "happy" || frame % 44 < 2;
  const head = shut ? [...HEAD.slice(0, 5), ...EYES_SHUT, ...HEAD.slice(7)] : HEAD;
  if (mood === "walk") {
    const step = Math.floor(frame / 2) % 4;
    const bob = step % 2;
    const top = GROUND - 3 - BODY.length + bob;
    stamp(context, TAILS[[0, 1, 2, 1][Math.floor(frame / 5) % 4]!]!, 0, top - 4);
    stamp(context, LEGS[step]!, 4, GROUND - 3);
    stamp(context, BODY, 4, top);
    stamp(context, head, 17, top - 6);
    return;
  }
  const hop = mood === "happy" ? [0, 1, 2, 1][Math.floor(frame / 2) % 4]! : 0;
  const top = GROUND - SITTING.length - hop;
  // The tail lies on the floor and flicks at the tip.
  const flick = Math.floor(frame / 6) % 3 === 0;
  stamp(context, flick ? ["od....", ".ooooo"] : ["......", "doooooo"], 3, GROUND - 2 - hop);
  stamp(context, SITTING, 8, top);
  stamp(context, head, 12, top - 7);
  if (mood === "happy") stamp(context, HEART, 2, 1 + (Math.floor(frame / 4) % 3));
}
