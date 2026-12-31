import { describe, expect, it } from "vitest";
import { comment, exportChanges, markdownForDev } from "./devtoExport";

const URL = "https://blog.example/my-post";

describe("markdownForDev", () => {
  it("writes each custom block as plain markdown and closes with where it was first published", () => {
    const md = [
      "Intro **text**.",
      '```callout type=tip title="Heads up"\nBe careful.\n```',
      "```steps\n## One\nDo this.\n---\n## Two\n```",
      "```compare\ntitle: A vs B\n| X | A | B |\n| speed | slow | fast |\n```",
      "```filetree\napp/\n  page.tsx  # The page\n```",
      '```typewriter lang=bash title="a.sh"\necho hi  // @ Say hi\n```',
      "```codegroup\n--- ts a.ts\nconst a = 1;\n--- json a.json\n{}\n```",
      "```diff lang=ts\n- old\n+ new\n```",
      "```terminal\n$ ls\nfile\n```",
      "```flow\n[a|group] Group\n[b|parent:a|desc:Inside] Box\n[c] Other\nb --> c : calls\n```",
      "```quiz\nQ: Which?\n) A\n*) B\nE: Because.\n```",
      "```calculator\ntitle: One server\nparts: EC2\nbundle: Lightsail\naddress: 0.005\ndisk: 0.08\ntransfer: 0.09\nfree-transfer: 100\nbundle-disk: 0.1\nbundle-transfer: 0.09\nexample: Always on | 2 GB | 730 | 50 | 0 | 30 | none\n| Memory | Type | Per hour | 1 year | 3 years | Bundle | Disk | Transfer |\n| 2 GB | t3.small | 0.0208 | 0.012 |  | 12 | 60 | 3072 |\n```",
      "```race\ntitle: Same photos\ngallery: 60\nrest: 314, 150, 130, 92\n| Photo | Address | Pixels | Stored KB | Cut KB | Newest KB | Cut and newest KB |\n| A wall | https://res.cloudinary.com/demo/image/upload/a.jpg | 2048x1365 | 436 | 164 | 201 | 109 |\n```",
    ].join("\n\n");
    const out = markdownForDev(md, URL);
    expect(out).toContain("Intro **text**.");
    expect(out).toContain("> **Tip: Heads up**\n>\n> Be careful.");
    expect(out).toContain("### 1. One\n\nDo this.\n\n### 2. Two");
    expect(out).toContain(
      "**A vs B**\n\n| X | A | B |\n| --- | --- | --- |\n| speed | slow | fast |",
    );
    expect(out).toContain("```text\napp/\n  page.tsx  # The page\n```");
    expect(out).toContain("```bash\necho hi  # Say hi\n```");
    expect(out).toContain(
      "**a.ts**\n\n```ts\nconst a = 1;\n```\n\n**a.json**\n\n```json\n{}\n```",
    );
    expect(out).toContain("```diff\n- old\n+ new\n```");
    expect(out).toContain("```console\n$ ls\nfile\n```");
    expect(out).toContain("- Box: Inside (inside Group)");
    expect(out).toContain("- Box → Other: calls");
    expect(out).toContain(
      "### Quiz\n\n**1. Which?**\n\n- A\n- ✅ B\n\n*Because.*",
    );
    expect(out).toContain(
      "**One server**\n\n| Memory | EC2 per month | Lightsail per month |\n| --- | --- | --- |\n| 2 GB | $21.23 | $12.00 |",
    );
    expect(out).toContain(`in the calculator on the blog](${URL})`);
    expect(out).toContain(
      "*For 730 hours, 50 GB out, 0 GB in, a 30 GB disk and no commitment.",
    );
    expect(out).toContain(
      "**Same photos**\n\n| Network | The plain way | My way |\n| --- | --- | --- |\n| 3G | Sharp in 10.7 s, 19.0 MB | Sharp in 4.2 s, 937 KB |",
    );
    expect(out).toContain(`[Run the race on the blog](${URL})`);
    const committed = markdownForDev(
      md
        .replace("| 0 | 30 | none", "| 0 | 30 | year1")
        .replace(
          "| 12 | 60 | 3072 |",
          "| 12 | 60 | 3072 |\n| 4 GB | t3.medium | 0.0416 |  |  | 24 | 80 | 4096 |",
        ),
      URL,
    );
    expect(committed).toContain("| 2 GB | $14.81 | $12.00 |");
    expect(committed).toContain("| 4 GB | $36.42 (no commitment) | $24.00 |");
    expect(
      out.endsWith(`---\n\n*Originally published at [${URL}](${URL}).*\n`),
    ).toBe(true);
    expect(out).not.toMatch(
      /```(steps|compare|typewriter|codegroup|terminal|quiz|calculator|race|flow|filetree|callout)/,
    );
  });

  it("drops an image's wide and decorative marks and writes a session as a link", () => {
    const out = markdownForDev(
      "![Alt](https://x.test/a.webp#wide)\n\n```session id=3 from=1 to=4\n```",
      URL,
    );
    expect(out).toContain("![Alt](https://x.test/a.webp)");
    expect(out).not.toContain("#wide");
    expect(out).toContain(`[see it here](${URL})`);
    // the form's own block, with an id the form wrote
    const typed = markdownForDev(
      "```session id=4f9c1a8e from=1 to=4\n```",
      URL,
    );
    expect(typed).toContain(`[see it here](${URL})`);
    expect(typed).not.toContain("```session");
  });
});

describe("comment and exportChanges", () => {
  it("uses the language's own comment", () => {
    expect(comment("python", "x")).toBe("# x");
    expect(comment("sql", "x")).toBe("-- x");
    expect(comment("html", "x")).toBe("<!-- x -->");
    expect(comment("css", "x")).toBe("/* x */");
    expect(comment("ts", "x")).toBe("// x");
  });

  it("lists the custom blocks with counts, and nothing for plain text", () => {
    expect(exportChanges("Just text.\n\n## Heading")).toEqual([]);
    const changes = exportChanges(
      "```steps\n## A\n```\n\n```steps\n## B\n```\n\n```quiz\nQ: A?\n*) y\n) n\n```",
    );
    expect(changes.map((c) => [c.name, c.count])).toEqual([
      ["Steps", 2],
      ["Quiz", 1],
    ]);
  });
});
