import { z } from "zod";
import { adminConfig } from "@/lib/admin/config";
import { communitySettingsSchema } from "@/lib/admin/schemas";
import {
  COMMUNITY_RESOURCES,
  CREATIVES_RESOURCES,
  NEWSLETTER_RESOURCE,
  RESOURCES,
  type Resource,
} from "@/lib/admin/resources";
import { TRANSLATABLE } from "@/lib/i18n/translatable";

// What the admin edits, described for an agent (`list_resources`, docs/mcp.md §5): each
// resource's name, what it is, whether it has a published switch and an order, which fields
// are translatable, and its fields as a JSON Schema built from the same strict Zod schema
// the admin validates with, so the description cannot drift from the rules.

type Entry = Omit<Resource, "id"> & { id: string; config: string };

const ENTRIES: readonly Entry[] = [
  ...RESOURCES.map((r) => ({ ...r, config: r.id })),
  ...CREATIVES_RESOURCES.map((r) => ({ ...r, config: r.id })),
  ...COMMUNITY_RESOURCES.map((r) => ({ ...r, config: r.id })),
  { ...NEWSLETTER_RESOURCE, config: "newsletter" },
];

export type ResourceInfo = {
  /** The name tools use: `projects_create`. The API's name, with `-` as `_`. */
  name: string;
  label: string;
  description: string;
  kind: "list" | "single";
  hasPublishedSwitch: boolean;
  translatableFields: string[];
  fields: unknown;
};

export const toolName = (api: string) => api.replace(/-/g, "_");

// The Community settings have an editor of their own and no entry in the admin's list of
// forms (lib/admin/config.ts).
const COMMUNITY_SETTINGS = {
  single: true,
  hasPublished: false,
  schema: communitySettingsSchema,
};

type JsonSchema = {
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
};

/** Whether a person agreed is not a field an agent has (docs/mcp.md §4, D98). */
function withoutAgreed(schema: JsonSchema) {
  delete schema.properties?.people?.items?.properties?.agreed;
  return schema;
}

export function describeResources(): ResourceInfo[] {
  return ENTRIES.flatMap((entry) => {
    const config =
      entry.id === "community-settings"
        ? COMMUNITY_SETTINGS
        : adminConfig(entry.config);
    if (!config) return [];
    const translatable = (
      TRANSLATABLE as Record<string, Record<string, string>>
    )[entry.api];
    return [
      {
        name: toolName(entry.api),
        label: entry.label,
        description: entry.description,
        kind: config.single ? "single" : "list",
        hasPublishedSwitch: config.hasPublished,
        translatableFields: translatable ? Object.keys(translatable) : [],
        fields: withoutAgreed(
          z.toJSONSchema(config.schema, {
            io: "input",
            unrepresentable: "any",
          }) as JsonSchema,
        ),
      },
    ];
  });
}
