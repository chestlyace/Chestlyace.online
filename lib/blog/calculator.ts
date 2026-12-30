import {
  MONTH_HOURS,
  type Calculator,
  type CalculatorExample,
  type CalculatorPlan,
} from "./blocks";

// The sums of the `calculator` block (design.md §13.90): one server's month, priced
// by its parts and as a bundle. Pure, so the block, the DEV export and the tests
// share it.

export type Usage = Omit<CalculatorExample, "label">;

export const PARTS = ["server", "disk", "address", "traffic"] as const;
export type Part = (typeof PARTS)[number];
export type Bill = Record<Part, number>;

export type Quote = {
  parts: Bill;
  bundle: Bill;
  partsTotal: number;
  bundleTotal: number;
  /**
   * The hours a month below which the parts cost less, with this disk and traffic
   * and no commitment. Below 0: never. Above a month's hours: always.
   */
  breakEven: number;
};

const total = (bill: Bill) =>
  bill.server + bill.disk + bill.address + bill.traffic;

export function quote(data: Calculator, usage: Usage): Quote {
  const size = data.sizes[usage.size];
  const committed = usage.plan === "none" ? null : size[usage.plan];
  const parts: Bill = {
    // A commitment is paid for the whole month, on or off.
    server:
      committed === null ? size.hourly * usage.hours : committed * MONTH_HOURS,
    disk: usage.disk * data.diskRate,
    address: data.address * MONTH_HOURS,
    traffic: Math.max(0, usage.out - data.freeTransfer) * data.transferRate,
  };
  // Traffic both ways uses the bundle's allowance; only what goes out is charged.
  const over = Math.max(0, usage.out + usage.in - size.transfer);
  const bundle: Bill = {
    // A bundle is billed until it is deleted, so the hours don't matter.
    server: size.bundle,
    disk: Math.max(0, usage.disk - size.disk) * data.bundleDiskRate,
    address: 0,
    traffic: Math.min(over, usage.out) * data.bundleTransferRate,
  };
  const partsTotal = total(parts);
  const bundleTotal = total(bundle);
  return {
    parts,
    bundle,
    partsTotal,
    bundleTotal,
    breakEven:
      size.hourly > 0
        ? (bundleTotal - (partsTotal - parts.server)) / size.hourly
        : 0,
  };
}

/** The stops of the traffic and disk sliders, in GB. */
const TRAFFIC = [
  0, 10, 25, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500,
  10000,
];
const DISK = [8, 10, 20, 30, 40, 60, 80, 100, 160, 250, 320, 500, 640];

const withValues = (stops: number[], values: number[]) =>
  [...new Set([...stops, ...values])].sort((a, b) => a - b);

/** The sliders' stops, with every value the examples use among them. */
export const stopsOf = (data: Calculator) => ({
  traffic: withValues(
    TRAFFIC,
    data.examples.flatMap((example) => [example.out, example.in]),
  ),
  disk: withValues(
    DISK,
    data.examples.map((example) => example.disk),
  ),
});

/** The commitments a size has a price for. */
export const plansOf = (data: Calculator, size: number): CalculatorPlan[] => [
  "none",
  ...(data.sizes[size].year1 === null ? [] : (["year1"] as const)),
  ...(data.sizes[size].year3 === null ? [] : (["year3"] as const)),
];

/**
 * The data with every example on a commitment its size has a price for: one that lost
 * its price goes back to none, or the block could no longer be read.
 */
export const withPricedPlans = (data: Calculator): Calculator => ({
  ...data,
  examples: data.examples.map((example) =>
    plansOf(data, example.size).includes(example.plan)
      ? example
      : { ...example, plan: "none" },
  ),
});

export const usageOf = (example: CalculatorExample): Usage => ({
  size: example.size,
  hours: example.hours,
  out: example.out,
  in: example.in,
  disk: example.disk,
  plan: example.plan,
});
