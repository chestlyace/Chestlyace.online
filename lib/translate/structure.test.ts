import { describe, expect, it } from "vitest";
import { findProblems } from "@/lib/blog/markdown";
import { ENGLISH_POST, FRENCH_POST } from "./fixtures";
import { translationProblems } from "./structure";

// docs/i18n.md §14.5: a post's French keeps the structure of its English.

const change = (from: string, to: string) => {
  expect(FRENCH_POST).toContain(from);
  return FRENCH_POST.replace(from, to);
};

describe("translationProblems", () => {
  it("has a fixture the blog's own checks accept", () => {
    const errors = (text: string) =>
      findProblems(text).filter((problem) => problem.level === "error");
    expect(errors(ENGLISH_POST)).toEqual([]);
    expect(errors(FRENCH_POST)).toEqual([]);
  });

  it("passes a faithful translation with every kind of block", () => {
    expect(translationProblems(ENGLISH_POST, FRENCH_POST)).toEqual([]);
  });

  it("passes a post without blocks", () => {
    expect(
      translationProblems(
        "A [link](https://a.example) and text.",
        "Un [lien](https://a.example) et du texte.",
      ),
    ).toEqual([]);
  });

  it("catches a dropped block", () => {
    const french = change(
      '```callout type=tip title="Bon à savoir"\nChaque compte a **son propre** dossier.\n```\n\n',
      "",
    );
    const problems = translationProblems(ENGLISH_POST, french);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/same, in the same order/);
  });

  it("catches a reordered block", () => {
    const quiz = FRENCH_POST.slice(
      FRENCH_POST.indexOf("```quiz"),
      FRENCH_POST.indexOf("```session"),
    );
    const french = FRENCH_POST.replace(quiz, "").replace(
      "```steps",
      `${quiz}\`\`\`steps`,
    );
    expect(translationProblems(ENGLISH_POST, french)[0]).toMatch(
      /same, in the same order/,
    );
  });

  it("catches a changed code fence", () => {
    const body = translationProblems(
      ENGLISH_POST,
      change("// Picks the account", "// Choisit le compte"),
    );
    expect(body).toEqual(["Block 12 (ts): code must be copied exactly."]);
    const meta = translationProblems(
      ENGLISH_POST,
      change('```ts title="proxy.ts"', '```ts title="mandataire.ts"'),
    );
    expect(meta).toEqual(["Block 12 (ts): code must be copied exactly."]);
    const group = translationProblems(
      ENGLISH_POST,
      change('REAL_CLAUDE="$1"', 'VRAI_CLAUDE="$1"'),
    );
    expect(group).toHaveLength(1);
    expect(group[0]).toMatch(/^Block 6 \(codegroup\)/);
  });

  it("catches a changed link or image address", () => {
    expect(
      translationProblems(
        ENGLISH_POST,
        change("https://example.com/docs", "https://example.com/fr/docs"),
      ),
    ).toEqual([
      "The links must keep their addresses: none added, dropped or changed.",
    ]);
    expect(
      translationProblems(
        ENGLISH_POST,
        change("settings.webp#wide", "settings.webp"),
      ),
    ).toEqual([
      "The images must keep their addresses: none added, dropped or changed.",
    ]);
  });

  it("catches a translated attribute name, command, file name or marker", () => {
    const cases: [string, string, RegExp][] = [
      ["callout type=tip", "callout genre=tip", /attribute names/],
      ["callout type=tip", "callout type=warning", /Block 1 \(callout\)/],
      ["icon: user-group", "icon: users", /Block 2 \(steps\)/],
      ["highlight: 3", "highlight: 2", /Block 3 \(compare\)/],
      [".claude-acme/  #", ".claude-acmé/  #", /Block 4 \(filetree\)/],
      [
        'case "$PWD/" in             // @ On',
        'cas "$PWD/" in             // @ On',
        /Block 5 \(typewriter\)/,
      ],
      [
        "$ echo $CLAUDE_CONFIG_DIR",
        "$ afficher $CLAUDE_CONFIG_DIR",
        /Block 8 \(terminal\)/,
      ],
      ["org --> folder", "org --> dossier", /./],
      ["[org|icon:cloud", "[organisation|icon:cloud", /./],
      ["*) CLAUDE_CONFIG_DIR", ") CLAUDE_CONFIG_DIR", /./],
      [
        "session id=4f9c1a from=3",
        "session id=4f9c1a from=4",
        /Block 11 \(session\)/,
      ],
      [
        "transfer: 0.09\nfree",
        "transfer: 0.08\nfree",
        /Block 13 \(calculator\)/,
      ],
      ["t3.small | 0.0208", "t3.small | 0.028", /Block 13 \(calculator\)/],
      ["allumé | 2 Go | 730", "allumé | 2 Go | 73", /Block 13 \(calculator\)/],
      ["Toujours allumé | 2 Go", "Toujours allumé | 2 GB", /./],
      ["rest: 300, 150", "rest: 300, 15", /Block 14 \(race\)/],
      ["upload/a.jpg", "upload/b.jpg", /Block 14 \(race\)/],
    ];
    for (const [from, to, expected] of cases) {
      const problems = translationProblems(ENGLISH_POST, change(from, to));
      expect(problems.length, `${from} → ${to}`).toBeGreaterThan(0);
      expect(problems.join("\n"), `${from} → ${to}`).toMatch(expected);
    }
  });

  it("does not blame the translation for a problem the English already has", () => {
    const english = "![](https://example.com/a.webp)\n\nText.";
    const french = "![](https://example.com/a.webp)\n\nTexte.";
    expect(translationProblems(english, french)).toEqual([]);
  });

  it("catches a block the translation broke", () => {
    const french = change("E: Elle indique", "Explication : Elle indique");
    expect(translationProblems(ENGLISH_POST, french).length).toBeGreaterThan(0);
  });
});
