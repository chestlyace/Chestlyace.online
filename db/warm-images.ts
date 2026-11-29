import { eventImageUrls, warmImages } from "../lib/creatives/warm.ts";

// `pnpm images:warm`: asks Cloudinary for every size of every event's images once,
// so events saved before the admin warmed them on save (lib/creatives/warm.ts) are
// ready for their first visitor too. Read-only on the database; safe to run again.
if (import.meta.main) {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Set DATABASE_URL (or DIRECT_URL) first.");
    process.exit(1);
  }

  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString });
  try {
    const { rows } = await pool.query<{
      slug: string;
      cover_url: string;
      images: { url: string }[];
    }>("select slug, cover_url, images from photo_events order by order_index");
    for (const row of rows) {
      const urls = eventImageUrls({
        coverUrl: row.cover_url,
        images: row.images,
      });
      const { warmed, failed } = await warmImages(urls);
      console.log(
        `${row.slug}: ${warmed} warmed${failed ? `, ${failed} failed` : ""}`,
      );
    }
  } finally {
    await pool.end();
  }
}
