import { describe, expect, it } from "vitest";
import { badgeDate, fullDate } from "./dates";
import { storyScreens } from "./story";
import { parseVideoUrl, playerUrl } from "./video";

const plain = (story: string) =>
  storyScreens(story).map(({ parts }) => parts.map((p) => p.text).join(""));

describe("a story's screens", () => {
  it("starts a new one at an empty line, not at a line break", () => {
    expect(plain("One\nstill one.\n\nTwo.\r\n \r\n\r\nThree.")).toEqual([
      "One still one.",
      "Two.",
      "Three.",
    ]);
    expect(storyScreens(" \n\n ")).toEqual([]);
    expect(storyScreens(null)).toEqual([]);
  });

  it("cuts a long paragraph at the ends of sentences, never inside one", () => {
    const a = `${"a".repeat(120)}.`;
    const b = `${"b".repeat(120)}!`;
    const c = "Built with Node.js 24.1 that day.";
    expect(plain(`${a} ${b} ${c}`)).toEqual([a, `${b} ${c}`]);
    const endless = "word ".repeat(80).trim();
    expect(plain(endless)).toEqual([endless]);
  });

  it("loses no words, whatever the text", () => {
    const text = `${"Is this a *very long. circled* one? ".repeat(12)}« Oui\u00a0! » Fin`;
    expect(plain(text).join(" ")).toBe(text.replaceAll("*", ""));
  });

  it("circles words between two stars and leaves other stars alone", () => {
    expect(storyScreens("I met *my people* there.")[0].parts).toEqual([
      { text: "I met ", circled: false },
      { text: "my people", circled: true },
      { text: " there.", circled: false },
    ]);
    expect(plain("2 * 3 * 4 and *one")).toEqual(["2 * 3 * 4 and *one"]);
  });

  it("marks short screens, not counting the stars", () => {
    expect(storyScreens(`*${"a".repeat(75)}*`)[0].short).toBe(true);
    expect(storyScreens("a".repeat(76))[0].short).toBe(false);
  });

  it("keeps markup as text", () => {
    expect(plain("<b>hi</b>")).toEqual(["<b>hi</b>"]);
  });
});

describe("an event's date", () => {
  const on = (startDate: string | null, endDate: string | null = null) => ({
    startDate,
    endDate,
    dateLabel: null,
  });

  it("is short on the badge", () => {
    expect(badgeDate(on("2027-09-03"))).toBe("Sep 2027");
    expect(badgeDate(on("2027-09-03"), "fr")).toBe("sept. 2027");
  });

  it("is in full on the back, with its last day", () => {
    expect(fullDate(on("2027-03-03"))).toBe("3 March 2027");
    expect(fullDate(on("2027-03-03", "2027-03-03"))).toBe("3 March 2027");
    expect(fullDate(on("2027-03-03", "2027-03-05"))).toBe("3 to 5 March 2027");
    expect(fullDate(on("2027-03-30", "2027-04-02"))).toBe(
      "30 March to 2 April 2027",
    );
    expect(fullDate(on("2027-12-31", "2028-01-02"))).toBe(
      "31 December 2027 to 2 January 2028",
    );
    expect(fullDate(on("2027-03-03", "2027-03-05"), "fr")).toBe(
      "3 au 5 mars 2027",
    );
  });

  it("is what the owner typed when they are not sure", () => {
    const event = { ...on(null), dateLabel: "2019 or 2020" };
    expect(badgeDate(event)).toBe("2019 or 2020");
    expect(fullDate(event)).toBe("2019 or 2020");
  });
});

describe("a video link", () => {
  const id = "abcDEF_12-3";

  it("is read from the usual YouTube and Vimeo addresses", () => {
    for (const link of [
      `https://www.youtube.com/watch?v=${id}&t=42s`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}?si=x`,
      `https://youtube.com/shorts/${id}`,
      `https://www.youtube.com/live/${id}`,
      `https://www.youtube.com/embed/${id}`,
    ])
      expect(parseVideoUrl(link), link).toEqual({ provider: "youtube", id });
    expect(parseVideoUrl("https://vimeo.com/123456789")).toEqual({
      provider: "vimeo",
      id: "123456789",
    });
    for (const link of [
      "https://vimeo.com/123456789/abcdef1234",
      "https://player.vimeo.com/video/123456789?h=abcdef1234",
    ])
      expect(parseVideoUrl(link), link).toMatchObject({ hash: "abcdef1234" });
  });

  it("is refused from anywhere else", () => {
    for (const link of [
      "",
      "nope",
      `http://youtu.be/${id}`,
      `https://youtube.com.evil.example/watch?v=${id}`,
      `https://evil.example/?u=https://youtu.be/${id}`,
      "https://www.youtube.com/@someone",
      'https://youtu.be/"><script>',
      "https://vimeo.com/channels/staffpicks",
      "javascript:alert(1)",
    ])
      expect(parseVideoUrl(link), link).toBeNull();
  });

  it("opens in the player that sets the fewest cookies", () => {
    expect(playerUrl({ provider: "youtube", id })).toMatch(
      `https://www.youtube-nocookie.com/embed/${id}?`,
    );
    expect(
      playerUrl({ provider: "vimeo", id: "123456789", hash: "abcdef1234" }),
    ).toBe(
      "https://player.vimeo.com/video/123456789?dnt=1&autoplay=1&h=abcdef1234",
    );
  });
});
