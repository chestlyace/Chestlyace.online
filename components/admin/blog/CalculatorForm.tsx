"use client";

import { useId, useState } from "react";
import { FormField } from "@/components/shared/FormField";
import {
  CALCULATOR_RATES,
  MONTH_HOURS,
  type Calculator,
  type CalculatorExample,
  type CalculatorPlan,
  type CalculatorSize,
} from "@/lib/blog/blocks";
import { plansOf, withPricedPlans } from "@/lib/blog/calculator";
import {
  AddButton,
  Card,
  TextArea,
  TextInput,
  inputClass,
  moved,
  replaced,
} from "./formParts";

// The calculator's form (design.md §13.90): the two services, their rates, the sizes
// and the examples. The prices are typed here, so a new price is an edit to the post.

type RateKey = (typeof CALCULATOR_RATES)[number][1];

const RATE_LABELS: Record<RateKey, string> = {
  address: "Public address, an hour",
  diskRate: "Disk, a GB a month",
  transferRate: "Traffic out, a GB",
  freeTransfer: "Free traffic out, GB a month",
  bundleDiskRate: "Extra disk, a GB a month",
  bundleTransferRate: "Extra traffic, a GB",
};
const PLAN_LABELS: Record<CalculatorPlan, string> = {
  none: "None",
  year1: "One year",
  year3: "Three years",
};

const read = (text: string): number | null =>
  /^\d*\.?\d+$/.test(text.trim()) ? Number(text) : null;
const write = (value: number | null) =>
  value === null ? "" : value.toFixed(10).replace(/\.?0+$/, "") || "0";

// A price or an amount. What is typed stays in the box until you leave it, so "0." on
// the way to "0.08" is not lost; only a number reaches the block, and leaving the box
// shows the number the block has.
export function NumberInput({
  label,
  value,
  onChange,
  optional,
  max,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  optional?: boolean;
  max?: number;
}) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? write(value);
  const number = read(text);
  const wrong =
    text.trim() === ""
      ? !optional
      : number === null || (max !== undefined && number > max);
  return (
    <FormField
      id={id}
      label={label}
      optional={optional}
      error={
        wrong
          ? max !== undefined
            ? `A number up to ${max}.`
            : "A number, like 0.08."
          : undefined
      }
    >
      <input
        id={id}
        inputMode="decimal"
        value={text}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? `${id}-error` : undefined}
        onChange={(event) => {
          const next = event.target.value;
          setTyped(next);
          const parsed = read(next);
          if (parsed !== null && (max === undefined || parsed <= max))
            onChange(parsed);
          else if (optional && next.trim() === "") onChange(null);
        }}
        onBlur={() => setTyped(null)}
        className={inputClass}
      />
    </FormField>
  );
}

export function CalculatorForm({
  data,
  onChange,
}: {
  data: Calculator;
  onChange: (next: Calculator) => void;
}) {
  const setSize = (index: number, change: Partial<CalculatorSize>) =>
    onChange(
      withPricedPlans({
        ...data,
        sizes: replaced(data.sizes, index, { ...data.sizes[index], ...change }),
      }),
    );
  const setExample = (index: number, change: Partial<CalculatorExample>) =>
    onChange(
      withPricedPlans({
        ...data,
        examples: replaced(data.examples, index, {
          ...data.examples[index],
          ...change,
        }),
      }),
    );
  // An example names its size by place, so it follows a size that moves.
  const withSizes = (sizes: CalculatorSize[]) =>
    onChange(
      withPricedPlans({
        ...data,
        sizes,
        examples: data.examples.map((example) => ({
          ...example,
          size: Math.max(0, sizes.indexOf(data.sizes[example.size])),
        })),
      }),
    );
  const rate = (key: RateKey) => (
    <NumberInput
      key={key}
      label={RATE_LABELS[key]}
      value={data[key]}
      onChange={(value) => onChange({ ...data, [key]: value ?? 0 })}
    />
  );

  return (
    <div className="grid gap-6">
      <TextInput
        label="Title"
        optional
        value={data.title ?? ""}
        onChange={(title) => onChange({ ...data, title: title || null })}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <fieldset className="grid content-start gap-4">
          <legend className="type-label mb-3 text-muted">
            Sold in parts, in US dollars
          </legend>
          <TextInput
            label="Service"
            placeholder="EC2"
            value={data.parts}
            onChange={(parts) => onChange({ ...data, parts })}
          />
          {(
            ["address", "diskRate", "transferRate", "freeTransfer"] as const
          ).map(rate)}
        </fieldset>
        <fieldset className="grid content-start gap-4">
          <legend className="type-label mb-3 text-muted">
            Sold as a bundle, in US dollars
          </legend>
          <TextInput
            label="Service"
            placeholder="Lightsail"
            value={data.bundle}
            onChange={(bundle) => onChange({ ...data, bundle })}
          />
          {(["bundleDiskRate", "bundleTransferRate"] as const).map(rate)}
        </fieldset>
      </div>

      <TextInput
        label="What a size is"
        placeholder="Memory"
        value={data.sizeName}
        onChange={(sizeName) => onChange({ ...data, sizeName })}
      />
      <ol aria-label="Sizes" className="grid gap-4">
        {data.sizes.map((size, index) => (
          <Card
            key={index}
            label={`Size ${index + 1}`}
            index={index}
            total={data.sizes.length}
            onMove={(to) => withSizes(moved(data.sizes, index, to))}
            onRemove={() => withSizes(data.sizes.filter((_, i) => i !== index))}
            canRemove={data.sizes.length > 1}
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <TextInput
                label="Name"
                placeholder="2 GB"
                value={size.label}
                onChange={(label) => setSize(index, { label })}
              />
              <TextInput
                label="Type"
                placeholder="t3.small"
                value={size.type}
                onChange={(type) => setSize(index, { type })}
              />
              <NumberInput
                label="Price an hour"
                value={size.hourly}
                onChange={(hourly) => setSize(index, { hourly: hourly ?? 0 })}
              />
              <NumberInput
                label="With one year"
                optional
                value={size.year1}
                onChange={(year1) => setSize(index, { year1 })}
              />
              <NumberInput
                label="With three years"
                optional
                value={size.year3}
                onChange={(year3) => setSize(index, { year3 })}
              />
              <NumberInput
                label="Bundle a month"
                value={size.bundle}
                onChange={(bundle) => setSize(index, { bundle: bundle ?? 0 })}
              />
              <NumberInput
                label="Disk in it, GB"
                value={size.disk}
                onChange={(disk) => setSize(index, { disk: disk ?? 0 })}
              />
              <NumberInput
                label="Traffic in it, GB"
                value={size.transfer}
                onChange={(transfer) =>
                  setSize(index, { transfer: transfer ?? 0 })
                }
              />
            </div>
          </Card>
        ))}
      </ol>
      <AddButton
        onClick={() =>
          onChange({
            ...data,
            sizes: [
              ...data.sizes,
              {
                label: "",
                type: "",
                hourly: 0,
                year1: null,
                year3: null,
                bundle: 0,
                disk: 0,
                transfer: 0,
              },
            ],
          })
        }
      >
        Add a size
      </AddButton>

      <div>
        <p className="type-label text-muted">Examples</p>
        <p className="mt-1 text-sm text-muted">
          Buttons that fill the calculator in. It opens on the first.
        </p>
      </div>
      <ol aria-label="Examples" className="grid gap-4">
        {data.examples.map((example, index) => (
          <Card
            key={index}
            label={`Example ${index + 1}`}
            index={index}
            total={data.examples.length}
            onMove={(to) =>
              onChange({ ...data, examples: moved(data.examples, index, to) })
            }
            onRemove={() =>
              onChange({
                ...data,
                examples: data.examples.filter((_, i) => i !== index),
              })
            }
            canRemove={data.examples.length > 1}
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <TextInput
                label="Name"
                value={example.label}
                onChange={(label) => setExample(index, { label })}
              />
              <Select
                label="Size"
                value={String(example.size)}
                options={data.sizes.map((size, i) => [
                  String(i),
                  size.label || `Size ${i + 1}`,
                ])}
                onChange={(size) => setExample(index, { size: Number(size) })}
              />
              <NumberInput
                label="Hours a month"
                max={MONTH_HOURS}
                value={example.hours}
                onChange={(hours) => setExample(index, { hours: hours ?? 0 })}
              />
              <NumberInput
                label="Traffic out, GB"
                value={example.out}
                onChange={(out) => setExample(index, { out: out ?? 0 })}
              />
              <NumberInput
                label="Traffic in, GB"
                value={example.in}
                onChange={(into) => setExample(index, { in: into ?? 0 })}
              />
              <NumberInput
                label="Disk, GB"
                value={example.disk}
                onChange={(disk) => setExample(index, { disk: disk ?? 0 })}
              />
              <Select
                label="Commitment"
                value={example.plan}
                options={plansOf(data, example.size).map((plan) => [
                  plan,
                  PLAN_LABELS[plan],
                ])}
                onChange={(plan) =>
                  setExample(index, { plan: plan as CalculatorPlan })
                }
              />
            </div>
          </Card>
        ))}
      </ol>
      <AddButton
        onClick={() =>
          onChange({
            ...data,
            examples: [
              ...data.examples,
              { ...data.examples[data.examples.length - 1], label: "" },
            ],
          })
        }
      >
        Add an example
      </AddButton>
      <TextArea
        label="Note"
        optional
        rows={3}
        value={data.note ?? ""}
        onChange={(note) => onChange({ ...data, note: note || null })}
        helper="Small print under the calculator: where the prices come from and when you checked them."
      />
    </div>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <FormField id={id} label={label}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      >
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </FormField>
  );
}
