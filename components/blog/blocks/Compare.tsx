"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useReveal } from "./useReveal";
import { useBlockText } from "./useBlockText";

// `compare` (design.md §13.39): a titled table with an optional recommended
// column. Rows fade up in turn when the block enters; the recommended column's
// tint arrives after the last row. In a narrow column (a phone) each row becomes a
// heading with its options under it, each with its name, so nothing scrolls sideways.
// The roles are written out because some browsers stop calling a table one once its
// parts are displayed as blocks.
export function Compare({
  title,
  highlight,
  header,
  rows,
}: {
  title: string | null;
  highlight: number | null;
  header: ReactNode[];
  rows: ReactNode[][];
}) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref);
  const t = useBlockText();
  const tint = (column: number) =>
    column === highlight &&
    "bg-primary/6 transition-colors delay-[600ms] duration-300 group-data-[phase=armed]/compare:bg-transparent";

  return (
    <div
      ref={ref}
      className="group/compare my-10 rounded-lg bg-tile p-5 sm:p-6"
    >
      <p className="type-label text-muted">{t.compare}</p>
      {title && (
        <p className="mt-1 text-body font-semibold text-foreground">{title}</p>
      )}
      <div
        role="region"
        aria-label={title ?? t.comparison}
        tabIndex={0}
        className="@container/options mt-4 overflow-x-auto outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {highlight !== null && (
          <p
            aria-hidden="true"
            className="hidden border-l-2 border-primary pl-3 text-sm text-foreground @max-xl/options:block"
          >
            <span className="type-label block text-primary-text">
              {t.recommended}
            </span>
            {header[highlight]}
          </p>
        )}
        <table
          role="table"
          className="w-full min-w-max border-collapse text-left text-[0.9375rem] @max-xl/options:block @max-xl/options:min-w-0"
        >
          <thead role="rowgroup" className="@max-xl/options:sr-only">
            <tr role="row">
              {header.map((cell, column) => (
                <th
                  key={column}
                  role="columnheader"
                  scope="col"
                  className={cn(
                    "type-label border-b border-border px-4 py-3 align-bottom text-muted first:sticky first:left-0 first:bg-tile",
                    column === highlight && "border-b-2 border-b-primary",
                    tint(column),
                  )}
                >
                  {column === highlight && (
                    <span className="mb-2 block text-primary-text">
                      {t.recommended}
                    </span>
                  )}
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="@max-xl/options:block">
            {rows.map((row, index) => (
              <tr
                key={index}
                role="row"
                style={{ transitionDelay: `${index * 60}ms` }}
                className={cn(
                  "transition-[opacity,transform,background-color] duration-[400ms] ease-out group-data-[phase=armed]/compare:translate-y-2 group-data-[phase=armed]/compare:opacity-0 hover:bg-tile-hover",
                  "@max-xl/options:grid @max-xl/options:gap-x-4 @max-xl/options:gap-y-3 @max-xl/options:border-b @max-xl/options:border-border @max-xl/options:py-4 @max-xl/options:last:border-b-0 @max-xl/options:last:pb-0 @max-xl/options:hover:bg-transparent",
                  // Two options sit side by side under what they are compared on; more
                  // than two are read one under the other.
                  header.length <= 3 && "@max-xl/options:grid-cols-2",
                )}
              >
                {row.map((cell, column) => {
                  const Cell = column === 0 ? "th" : "td";
                  return (
                    <Cell
                      key={column}
                      {...(column === 0
                        ? { scope: "row" as const, role: "rowheader" }
                        : { role: "cell" })}
                      className={cn(
                        "border-b border-border px-4 py-3 text-left align-top text-[0.9375rem] font-normal text-muted transition-colors duration-150 hover:text-foreground @max-xl/options:block @max-xl/options:border-0 @max-xl/options:p-0 @max-xl/options:wrap-anywhere @max-xl/options:text-foreground",
                        column === 0 &&
                          "sticky left-0 bg-tile font-medium text-foreground @max-xl/options:static @max-xl/options:col-span-full @max-xl/options:font-semibold",
                        tint(column),
                        column === highlight &&
                          "@max-xl/options:bg-transparent",
                      )}
                    >
                      {column > 0 && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "type-label mb-0.5 hidden text-muted @max-xl/options:block",
                            column === highlight && "text-primary-text",
                          )}
                        >
                          {header[column]}
                        </span>
                      )}
                      {cell}
                    </Cell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
