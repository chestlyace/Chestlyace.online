import { describe, expect, it } from "vitest";
import { calculatorText } from "./blockText";
import { parseCalculator, type Calculator } from "./blocks";
import {
  plansOf,
  quote,
  stopsOf,
  usageOf,
  withPricedPlans,
} from "./calculator";

const TEXT = `title: What would it cost?
parts: EC2
bundle: Lightsail
address: 0.005
disk: 0.08
transfer: 0.09
free-transfer: 100
bundle-disk: 0.1
bundle-transfer: 0.09
example: Always on | 2 GB | 730 | 50 | 0 | 30 | none
example: Lots of traffic | 2 GB | 730 | 500 | 10 | 30 | none
example: Committed | 2 GB | 730 | 50 | 0 | 30 | year3
note: Prices checked in **December**.
| Memory | Type | Per hour | 1 year | 3 years | Bundle per month | Disk GB | Transfer GB |
| 2 GB | t3.small | 0.0208 | 0.012 | 0.008 | 12 | 60 | 3072 |
| 4 GB | t3.medium | 0.0416 |  |  | 24 | 80 | 4096 |`;

const read = (text: string): Calculator => {
  const result = parseCalculator(text);
  if (!result.ok) throw new Error(result.error);
  return result.data;
};
const error = (text: string) => {
  const result = parseCalculator(text);
  return result.ok ? null : result.error;
};
const cents = (value: number) => Math.round(value * 100) / 100;

describe("parseCalculator", () => {
  it("reads the services, rates, sizes and examples", () => {
    const data = read(TEXT);
    expect(data.title).toBe("What would it cost?");
    expect(data.sizeName).toBe("Memory");
    expect(data.freeTransfer).toBe(100);
    expect(data.sizes[1]).toEqual({
      label: "4 GB",
      type: "t3.medium",
      hourly: 0.0416,
      year1: null,
      year3: null,
      bundle: 24,
      disk: 80,
      transfer: 4096,
    });
    expect(data.examples[1]).toEqual({
      label: "Lots of traffic",
      size: 0,
      hours: 730,
      out: 500,
      in: 10,
      disk: 30,
      plan: "none",
    });
    expect(data.note).toBe("Prices checked in **December**.");
  });

  it("skips a separator row, as in a markdown table", () => {
    const text = TEXT.replace(
      "| 2 GB | t3.small",
      "| --- | --- | --- | --- | --- | --- | --- | --- |\n| 2 GB | t3.small",
    );
    expect(read(text)).toEqual(read(TEXT));
  });

  it("says what is wrong", () => {
    expect(error(TEXT.replace("parts: EC2\n", ""))).toMatch(/two services/);
    expect(error(TEXT.replace("disk: 0.08", "disk: cheap"))).toMatch(
      /“disk:” needs a number/,
    );
    expect(error(TEXT.replace("0.0208", "a lot"))).toMatch(/“2 GB” needs/);
    expect(error(TEXT.replace("| 4 GB", "| 2 GB"))).toMatch(/there twice/);
    expect(error(TEXT.replace("Always on | 2 GB", "Always on | 9 GB"))).toMatch(
      /isn't listed/,
    );
    expect(error(TEXT.replace("Committed | 2 GB", "Committed | 4 GB"))).toMatch(
      /without a price/,
    );
    expect(error(TEXT.replace("on | 2 GB | 730", "on | 2 GB | 800"))).toMatch(
      /up to 730/,
    );
    expect(error(TEXT.replace(/^example.*\n/gm, ""))).toMatch(/one example/);
    expect(error("Just text")).toMatch(/couldn't read/);
  });

  it("is written back the same", () => {
    const data = read(TEXT);
    expect(read(calculatorText(data))).toEqual(data);
    expect(calculatorText(read(calculatorText(data)))).toBe(
      calculatorText(data),
    );
  });
});

describe("quote", () => {
  const data = read(TEXT);
  const totals = (change: object) => {
    const bill = quote(data, { ...usageOf(data.examples[0]), ...change });
    return [cents(bill.partsTotal), cents(bill.bundleTotal)];
  };

  it("adds up a month in parts and as a bundle", () => {
    expect(totals({})).toEqual([21.23, 12]);
    expect(totals({ size: 1 })).toEqual([36.42, 24]);
  });

  it("charges traffic after each side's allowance", () => {
    expect(totals({ out: 100 })).toEqual([21.23, 12]);
    expect(totals({ out: 500 })).toEqual([57.23, 12]);
    // 28 GB past the bundle's 3,072.
    expect(totals({ out: 3100 })[1]).toBe(14.52);
    // Traffic in uses the allowance up, and only what goes out is charged.
    expect(totals({ out: 10, in: 5000 })[1]).toBe(12.9);
  });

  it("charges the disk past the bundle's own", () => {
    expect(totals({ disk: 80 })).toEqual([25.23, 14]);
  });

  it("follows the hours in parts only, and not under a commitment", () => {
    expect(totals({ hours: 0 })).toEqual([6.05, 12]);
    expect(totals({ hours: 0, plan: "year1" })).toEqual([14.81, 12]);
    expect(totals({ plan: "year3" })).toEqual([11.89, 12]);
  });

  it("finds the hours at which both cost the same", () => {
    const usage = usageOf(data.examples[0]);
    const { breakEven } = quote(data, usage);
    expect(Math.round(breakEven)).toBe(286);
    const there = quote(data, { ...usage, hours: breakEven });
    expect(cents(there.partsTotal)).toBe(cents(there.bundleTotal));
  });
});

describe("the calculator's controls", () => {
  const data = read(TEXT);

  it("offers only the commitments with a price", () => {
    expect(plansOf(data, 0)).toEqual(["none", "year1", "year3"]);
    expect(plansOf(data, 1)).toEqual(["none"]);
  });

  it("puts an example back to none when its commitment loses its price", () => {
    const [small, medium] = data.sizes;
    const cleared = withPricedPlans({
      ...data,
      sizes: [{ ...small, year3: null }, medium],
    });
    expect(cleared.examples.map((example) => example.plan)).toEqual([
      "none",
      "none",
      "none",
    ]);
    expect(withPricedPlans(data)).toEqual(data);
  });

  it("has a stop for every value the examples use", () => {
    const odd = read(
      TEXT.replace("730 | 50 | 0 | 30 | none", "730 | 55 | 3 | 33 | none"),
    );
    expect(stopsOf(odd).traffic).toContain(55);
    expect(stopsOf(odd).traffic).toContain(3);
    expect(stopsOf(odd).disk).toContain(33);
  });
});
