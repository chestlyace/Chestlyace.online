// The Share card's templates (design.md §13.72, D95). Plain values, safe in the
// browser: the admin's Card template control uses them too.

export const CARD_TEMPLATES = ["field", "pills", "light"] as const;
export type CardTemplate = (typeof CARD_TEMPLATES)[number];
export const DEFAULT_CARD_TEMPLATE: CardTemplate = "field";

export const CARD_TEMPLATE_NAMES: Record<CardTemplate, string> = {
  field: "Field",
  pills: "Pills",
  light: "Light",
};

export function isCardTemplate(value: unknown): value is CardTemplate {
  return (
    typeof value === "string" &&
    (CARD_TEMPLATES as readonly string[]).includes(value)
  );
}

/** A stored value, or the default when it is missing or unknown. */
export function cardTemplateOf(value: unknown): CardTemplate {
  return isCardTemplate(value) ? value : DEFAULT_CARD_TEMPLATE;
}

/**
 * Whether an image address is generated art (D95): the server uploads it into its own
 * Cloudinary folders (content-schema.md §3a), so the address says so.
 */
export function isGeneratedArt(url: string | null | undefined): boolean {
  return /\/portfolio\/(?:blog|projects)\/generated\//.test(url ?? "");
}
