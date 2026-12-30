import Image from "next/image";
import type { PostSummary } from "@/lib/blog/data";
import { COVER_HEIGHT, COVER_WIDTH } from "@/lib/covers/card";
import { cardCover } from "@/lib/covers/data";

export const hasCover = (post: PostSummary) =>
  post.coverCard || Boolean(post.coverUrl);

// A post's cover (design.md §13.27): its image, or its Share card (D106). The card is
// drawn as a large PNG, so it goes through `next/image`, which sends each screen a small
// WebP and keeps it. It only repeats the title and the tags beside it, so it is
// decorative, whatever the cover's description says.
export function PostCover({
  post,
  alt,
  className,
  loading,
  ...rest
}: {
  post: PostSummary;
  alt: string;
  className?: string;
  loading?: "lazy";
  "data-post-image"?: boolean;
}) {
  const card = cardCover(post);
  if (card)
    return (
      <Image
        {...rest}
        src={card}
        alt=""
        width={COVER_WIDTH}
        height={COVER_HEIGHT}
        sizes="(min-width: 1280px) 1200px, 100vw"
        loading={loading ?? "eager"}
        className={className}
      />
    );
  if (!post.coverUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary or site address
    <img
      {...rest}
      src={post.coverUrl}
      alt={alt}
      loading={loading}
      className={className}
    />
  );
}
