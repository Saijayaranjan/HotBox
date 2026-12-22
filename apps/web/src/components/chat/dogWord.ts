/** Either spelling, as a whole word. */
const DOG_WORD = /(?<![\p{L}\p{N}_])anubh[ua]v(?![\p{L}\p{N}_])/iu;

/** Where the dog's name stands in the text, or null. */
export function findDogWord(text: string): { readonly start: number; readonly end: number } | null {
  const match = DOG_WORD.exec(text);
  return match ? { start: match.index, end: match.index + match[0].length } : null;
}

/** The same word as a range on the page, for the animation that sweeps it away. */
export function dogWordRange(editor: Element): Range | null {
  const document = editor.ownerDocument;
  const walker = document.createTreeWalker(editor, 4 /* NodeFilter.SHOW_TEXT */);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const word = findDogWord(node.textContent ?? "");
    if (!word) continue;
    const range = document.createRange();
    range.setStart(node, word.start);
    range.setEnd(node, word.end);
    return range;
  }
  return null;
}

const OWNER_WORD = /(?<![\p{L}\p{N}_])srikanth(?![\p{L}\p{N}_])/iu;

/** Whether the text says the owner's name, which gets an entrance and stays where it is. */
export function namesOwner(text: string): boolean {
  return OWNER_WORD.test(text);
}
