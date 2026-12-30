"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import {
  MONTH_HOURS,
  type Calculator as Data,
  type CalculatorPlan,
} from "@/lib/blog/blocks";
import {
  PARTS,
  plansOf,
  quote,
  stopsOf,
  usageOf,
  type Bill,
  type Part,
  type Usage,
} from "@/lib/blog/calculator";
import { useLang } from "@/components/shared/LangProvider";
import { LOCALES } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import type { BlockText } from "@/lib/i18n/ui";
import { useBlockText } from "./useBlockText";

const PART_TEXT: Record<Part, keyof BlockText> = {
  server: "calcServer",
  disk: "calcDisk",
  address: "calcAddress",
  traffic: "calcTraffic",
};
const PLAN_TEXT: Record<CalculatorPlan, keyof BlockText> = {
  none: "calcPlanNone",
  year1: "calcPlanYear1",
  year3: "calcPlanYear3",
};
const tint = (part: Part) =>
  ({ "--part": `var(--cost-${part})` }) as CSSProperties;

// `calculator` (design.md §13.90): what one server costs a month, bought in parts and
// as a bundle. The post holds the prices (lib/blog/blocks.ts) and lib/blog/calculator.ts
// does the sums; nothing is saved or sent. The table under the bars carries every
// figure, so the bars are decoration to a screen reader.
export function Calculator(props: { data: Data; note: ReactNode }) {
  // The key starts it again when the block changes under it, in the editor's preview:
  // what was chosen may be a size or a slider stop that is gone.
  return <Controls key={JSON.stringify(props.data)} {...props} />;
}

function Controls({ data, note }: { data: Data; note: ReactNode }) {
  const t = useBlockText();
  const lang = useLang();
  const id = useId();
  const [usage, setUsage] = useState<Usage>(() => usageOf(data.examples[0]));
  const [hovered, setHovered] = useState<Part | null>(null);

  const stops = stopsOf(data);
  const plans = plansOf(data, usage.size);
  const { parts, bundle, partsTotal, bundleTotal, breakEven } = quote(
    data,
    usage,
  );
  const size = data.sizes[usage.size];

  const dollars = new Intl.NumberFormat(LOCALES[lang], {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
  });
  const money = (value: number) => dollars.format(value);
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(LOCALES[lang], {
      maximumFractionDigits: digits,
    }).format(value);
  const gb = (count: number) => format(t.calcGb, { count: number(count) });
  const perDay = (hours: number) => number((hours / MONTH_HOURS) * 24, 1);

  const set = (change: Partial<Usage>) =>
    setUsage((now) => {
      const next = { ...now, ...change };
      // A size without this commitment goes back to none.
      if (!plansOf(data, next.size).includes(next.plan)) next.plan = "none";
      return next;
    });

  const gap = partsTotal - bundleTotal;
  const verdict =
    Math.abs(gap) < 0.5
      ? t.calcSame
      : format(t.calcCheaper, {
          name: gap > 0 ? data.bundle : data.parts,
          amount: money(Math.abs(gap)),
        });
  const why = format(
    usage.plan !== "none"
      ? t.calcCommitted
      : breakEven >= MONTH_HOURS
        ? t.calcAlways
        : breakEven <= 0
          ? t.calcNever
          : t.calcBreakEven,
    {
      name: data.parts,
      hours: number(Math.round(breakEven)),
      day: perDay(breakEven),
    },
  );
  const hoursText =
    usage.hours >= MONTH_HOURS
      ? t.calcAllMonth
      : usage.hours === 0
        ? t.calcOff
        : format(t.calcHoursOn, {
            hours: number(usage.hours),
            day: perDay(usage.hours),
          });

  const widest = Math.max(partsTotal, bundleTotal, 0.01);
  const bar = (name: string, bill: Bill, total: number) => (
    <div>
      <div className="flex justify-between gap-3 text-[0.9375rem] leading-[1.4]">
        <span>{name}</span>
        <span className="font-semibold tabular-nums">{money(total)}</span>
      </div>
      <div className="mt-1.5 flex h-6 gap-0.5">
        {PARTS.filter((part) => bill[part] > 0).map((part) => (
          <span
            key={part}
            onMouseEnter={() => setHovered(part)}
            onMouseLeave={() => setHovered(null)}
            style={{
              ...tint(part),
              width: `calc(${(bill[part] / widest) * 100}% - 2px)`,
            }}
            className="shrink-0 bg-(--part) transition-[width] duration-300 ease-out last:rounded-r-[4px] motion-reduce:transition-none"
          />
        ))}
      </div>
    </div>
  );

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="my-10 rounded-lg bg-tile p-5 text-foreground sm:p-6"
    >
      <p
        id={data.title ? undefined : `${id}-title`}
        className="type-label text-muted"
      >
        {t.calculator}
      </p>
      {data.title && (
        <p id={`${id}-title`} className="mt-2 text-h3">
          {data.title}
        </p>
      )}

      {data.examples.length > 1 && (
        <div
          role="group"
          aria-label={t.calcExamples}
          className="mt-4 flex flex-wrap gap-2"
        >
          {data.examples.map((example, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setUsage(usageOf(example))}
              className="min-h-11 rounded-full border border-border bg-surface-raised px-4 py-1.5 text-left text-sm transition-colors duration-150 [@media(hover:hover)]:hover:border-muted/50"
            >
              {example.label}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-5">
        <Choice
          legend={data.sizeName}
          name={`${id}-size`}
          options={data.sizes.map((entry, index) => ({
            value: index,
            label: entry.label,
          }))}
          value={usage.size}
          onChange={(next) => set({ size: next })}
        />
        <Slider
          label={t.calcHours}
          shown={hoursText}
          max={MONTH_HOURS}
          value={usage.hours}
          onChange={(hours) => set({ hours })}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Slider
            label={t.calcOut}
            shown={gb(usage.out)}
            max={stops.traffic.length - 1}
            value={stops.traffic.indexOf(usage.out)}
            onChange={(at) => set({ out: stops.traffic[at] })}
          />
          <Slider
            label={t.calcIn}
            shown={gb(usage.in)}
            max={stops.traffic.length - 1}
            value={stops.traffic.indexOf(usage.in)}
            onChange={(at) => set({ in: stops.traffic[at] })}
          />
        </div>
        <Slider
          label={t.calcDiskNeed}
          shown={gb(usage.disk)}
          max={stops.disk.length - 1}
          value={stops.disk.indexOf(usage.disk)}
          onChange={(at) => set({ disk: stops.disk[at] })}
        />
        {plans.length > 1 && (
          <Choice
            legend={format(t.calcPlan, { name: data.parts })}
            name={`${id}-plan`}
            options={plans.map((plan) => ({
              value: plan,
              label: t[PLAN_TEXT[plan]],
            }))}
            value={usage.plan}
            onChange={(plan) => set({ plan })}
          />
        )}
      </div>

      <div className="mt-7 rounded-md bg-surface-raised p-4 sm:p-5">
        <p role="status" className="text-h3">
          {verdict}
        </p>
        <p className="mt-2 text-[0.9375rem] leading-[1.55] text-muted">{why}</p>
        <div aria-hidden="true" className="mt-5 grid gap-3.5">
          {bar(
            [data.parts, size.type].filter(Boolean).join(" "),
            parts,
            partsTotal,
          )}
          {bar(`${data.bundle} ${size.label}`, bundle, bundleTotal)}
        </div>
        <table className="mt-5 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="type-label py-2.5 pr-2 text-left text-muted"
              >
                {t.calcPerMonth}
              </th>
              {[data.parts, data.bundle].map((name) => (
                <th
                  key={name}
                  scope="col"
                  className="type-label py-2.5 pl-2 text-right text-muted"
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PARTS.map((part) => (
              <tr
                key={part}
                className={cn(
                  "border-b border-border",
                  hovered === part && "bg-tile",
                )}
              >
                <th scope="row" className="py-2.5 pr-2 text-left font-normal">
                  <span
                    aria-hidden="true"
                    style={tint(part)}
                    className="mr-2 inline-block size-2.5 rounded-[3px] bg-(--part)"
                  />
                  {t[PART_TEXT[part]]}
                </th>
                <td className="py-2.5 pl-2 text-right tabular-nums">
                  {money(parts[part])}
                </td>
                <td className="py-2.5 pl-2 text-right tabular-nums">
                  {bundle[part] > 0 ? money(bundle[part]) : t.calcIncluded}
                </td>
              </tr>
            ))}
            <tr className="font-semibold">
              <th scope="row" className="py-2.5 pr-2 text-left font-semibold">
                {t.calcTotal}
              </th>
              <td className="py-2.5 pl-2 text-right tabular-nums">
                {money(partsTotal)}
              </td>
              <td className="py-2.5 pl-2 text-right tabular-nums">
                {money(bundleTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {note && (
        <p className="mt-4 text-[0.8125rem] leading-[1.55] text-muted">
          {note}
        </p>
      )}
    </section>
  );
}

// One choice of a few, as pills over native radio buttons.
function Choice<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[0.9375rem] font-medium">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label key={option.value} className="relative cursor-pointer">
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <span className="grid min-h-11 min-w-13 place-items-center rounded-md border border-border bg-surface-raised px-3.5 text-[0.9375rem] transition-colors duration-150 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// A native range input with its value in words beside its label.
function Slider({
  label,
  shown,
  max,
  value,
  onChange,
}: {
  label: string;
  shown: string;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[0.9375rem] font-medium">
          {label}
        </label>
        <span
          aria-hidden="true"
          className="text-right text-[0.9375rem] text-muted"
        >
          {shown}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        value={value}
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        className="block h-11 w-full cursor-pointer accent-primary"
      />
    </div>
  );
}
