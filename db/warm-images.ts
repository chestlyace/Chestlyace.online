import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { warmImages } from "@/lib/warm/images";
import {
  communityEventUrls,
  communitySettingsUrls,
  photoEventUrls,
} from "@/lib/warm/urls";
import { communityEvents, communitySettings, photoEvents } from "./schema";

// `pnpm images:warm`: asks Cloudinary once for every size of the pictures of every
// published event, Creatives' and Community's, and of Community's opening photo, for
// those saved before saving did it (lib/warm/afterSave.ts). Only reads the database; safe
// to run again.
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Set DATABASE_URL (or DIRECT_URL) first.");
  process.exit(1);
}

const pool = new Pool({ connectionString });
const db = drizzle(pool);
let missed = 0;
const warm = async (name: string, urls: string[]) => {
  const { warmed, failed } = await warmImages(urls);
  missed += failed;
  console.log(`${name}: ${warmed} ready${failed ? `, ${failed} failed` : ""}`);
};

try {
  for (const row of await db
    .select()
    .from(photoEvents)
    .where(eq(photoEvents.isPublished, true))
    .orderBy(asc(photoEvents.orderIndex)))
    await warm(`Creatives, ${row.slug}`, photoEventUrls(row));
  for (const row of await db
    .select()
    .from(communityEvents)
    .where(eq(communityEvents.isPublished, true))
    .orderBy(asc(communityEvents.orderIndex)))
    await warm(`Community, ${row.slug}`, communityEventUrls(row));
  for (const row of await db.select().from(communitySettings))
    await warm("Community, opening photo", communitySettingsUrls(row));
} finally {
  await pool.end();
}
if (missed > 0) process.exitCode = 1;
