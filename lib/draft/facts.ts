// What a drafted text claims, and whether the owner said it (docs/content-schema.md §5b,
// rules 1 and 4): numbers, dates and names must be in what the owner typed, and nothing is
// in quotation marks. When in doubt it says no: an empty field costs the owner a few words,
// an invented name costs more. Pure.

/** Small letters, without accents or typographic apostrophes. */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase();

// "First" and "one" are left out: "one last photo", "first coffee" count nothing.
const NUMBERS = new Map<string, string>([
  ..."zero _ two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty"
    .split(" ")
    .map((word, n): [string, string] => [word, String(n)])
    .filter(([word]) => word !== "_"),
  ..."thirty forty fifty sixty seventy eighty ninety hundred"
    .split(" ")
    .map((word, n): [string, string] => [word, String(30 + n * 10)]),
  ..."hundreds thousand thousands million millions dozen dozens second third fourth fifth sixth seventh eighth ninth tenth twice"
    .split(" ")
    .map((word): [string, string] => [word, word]),
]);

const MONTHS = new Set(
  "january february march april may june july august september october november december".split(
    " ",
  ),
);

/** Written with a capital or a figure, and still nobody's name. */
const ORDINARY = /\b(?:t-shirts?|q&a|wi-fi|tvs?|qr|led|usb|ok)\b/gi;
const I = new Set(["i", "i'm", "i've", "i'll", "i'd"]);

// The model is asked to start its texts with a small letter, so that a capital is a name
// wherever it stands. These are the words that may still open a sentence with one.
const OPENERS = new Set(
  (
    "chairs doors lanyards laptops selfie stickers tables workshop workshops " +
    "a about after all almost always an and another any around arrival arriving as at " +
    "backstage badges before behind being between both bright building busy but by " +
    "checking close code coffee colleagues crowd day deep during each early end " +
    "every everybody everyone everything faces few final first food for friends from full " +
    "getting good great group half hands hard he hello her here his how if in inside into it it's " +
    "just last late laughing laughter learning light listening long looking lots lunch " +
    "making many me meeting more morning most my near new next nice no not nothing notes " +
    "now of off on once one only our out outside over part people questions quick quiet " +
    "ready registration right room rows same she showing sitting smiles smiling so some somebody " +
    "someone something somewhere speakers stage standing still stories talking teams that the " +
    "their then there these they this those through time to together too tools two under " +
    "until up us waiting walking we what when where which while who why with without " +
    "work working writing you your"
  ).split(" "),
);

type Token = { word: string; raw: string; at: number; end: number };

const TOKEN =
  /\p{N}+(?:[.,:]\p{N}+)*\p{L}*|\p{L}[\p{L}\p{M}\p{N}]*(?:['’]\p{L}+)*/gu;

const tokens = (text: string): Token[] =>
  [...text.matchAll(TOKEN)].map((match) => {
    const word = fold(match[0])
      .replace(/(?<=\d),(?=\d{3})/g, "")
      .replace(/'s$/, "");
    return {
      word: NUMBERS.get(word) ?? word,
      raw: match[0],
      at: match.index,
      end: match.index + match[0].length,
    };
  });

/** What the owner typed, ready to look things up in. */
export type Known = { words: Set<string>; text: string };

export function knownFrom(
  texts: readonly (string | null | undefined)[],
): Known {
  // Two texts never make one name between them.
  const lists = texts.map((text) => tokens(text ?? "").map(({ word }) => word));
  return {
    words: new Set(lists.flat()),
    text: lists.map((words) => ` ${words.join(" ")} `).join(""),
  };
}

const holds = (text: string, words: readonly string[]) =>
  text.includes(` ${words.join(" ")} `);

const isFigure = ({ raw }: Token) =>
  /\p{N}/u.test(raw) || NUMBERS.has(fold(raw));
/** Numbers and months may come in another order than typed; a name may not. */
const isDate = (token: Token) => isFigure(token) || MONTHS.has(token.word);

const isKnown = (known: Known, claim: readonly Token[]) =>
  claim.every(isDate)
    ? claim.every(({ word }) => known.words.has(word))
    : holds(
        known.text,
        claim.map(({ word }) => word),
      );

/** The numbers and the capitalised words of a text; words side by side are one name. */
function claims(text: string): Token[][] {
  const plain = text.replace(ORDINARY, (word) =>
    word.toLowerCase().replace(/[^a-z]/g, " "),
  );
  const found: Token[][] = [];
  let last: Token | null = null;
  for (const token of tokens(plain)) {
    const opens = /(?:^|[.!?…])[^\p{L}\p{N}]*$/u.test(plain.slice(0, token.at));
    const named =
      /\p{Lu}/u.test(token.raw) &&
      !I.has(fold(token.raw)) &&
      // Only its first letter: "HELLO" and "PyThing" are names even there.
      !(
        opens &&
        !/\p{Lu}/u.test(token.raw.slice(1)) &&
        OPENERS.has(fold(token.raw))
      );
    if (isFigure(token)) found.push([token]);
    else if (named) {
      const beside =
        last !== null && /^[\s-]+$/.test(plain.slice(last.end, token.at));
      if (beside && !isDate(token) && !isDate(last!)) found.at(-1)!.push(token);
      else found.push([token]);
      last = token;
      continue;
    }
    last = null;
  }
  return found;
}

/** Words in quotation marks are somebody's words. An apostrophe is not a mark. */
const QUOTED = /["“”„«»]|(?<![\p{L}\p{N}])['‘](?=\S)[^'’]*\S['’](?!\p{L})/u;

/**
 * Whether a text says something the owner didn't: a number, a date, a name or a quote.
 * `listed` is what the model itself says it used.
 */
export function invents(
  text: string,
  known: Known,
  listed: readonly string[] = [],
): boolean {
  if (QUOTED.test(text)) return true;
  if (claims(text).some((claim) => !isKnown(known, claim))) return true;
  const own = ` ${tokens(text)
    .map(({ word }) => word)
    .join(" ")} `;
  return listed.map(tokens).some(
    (claim) =>
      claim.length > 0 &&
      holds(
        own,
        claim.map(({ word }) => word),
      ) &&
      !isKnown(known, claim),
  );
}

/** Gives each sentence its capital back. */
export const withCapitals = (text: string) =>
  text.replace(
    /(^|[.!?…]\s+)(\p{Ll}[\p{L}\p{M}]*)/gu,
    (all, before: string, word: string) =>
      // "iPhone" keeps its own.
      /\p{Lu}/u.test(word)
        ? all
        : before + word[0].toUpperCase() + word.slice(1),
  );
