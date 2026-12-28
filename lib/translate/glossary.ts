// The voice and the glossary of the site's French (docs/i18n.md §9). One list: the
// instruction the translating model gets (./prompt.ts) is built from it, so the admin's
// machine-drafted French uses the same words as the French written in the repository.

/** How the site speaks, in either language. */
export const PLAIN = "Plain and warm, the way a person writes, not a company.";

/** How the site speaks in French. */
export const VOICE: readonly string[] = [
  "Chestly speaks in the first person (« je ») and addresses the reader as « vous ».",
  PLAIN,
  "Use a good French word where one exists instead of an anglicism; keep an English term only where French-speaking developers, designers or photographers really use it.",
  "French typography: « guillemets » with a no-break space (U+00A0) inside them, a no-break space before : ; ? !, and the typographic apostrophe ’.",
];

/** English → French, word for word. */
export const GLOSSARY: readonly (readonly [english: string, french: string])[] =
  [
    ["software engineer", "ingénieur logiciel"],
    ["developer", "développeur"],
    ["designer", "designer"],
    ["photographer", "photographe"],
    ["graphic design", "design graphique"],
    ["event", "événement"],
    ["the full album", "l’album complet"],
    ["Get in touch", "Me contacter"],
    ["See the work", "Voir les réalisations"],
  ];
