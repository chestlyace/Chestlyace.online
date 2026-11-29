import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PostList } from "@/components/blog/PostList";
import { Button } from "@/components/shared/Button";
import { Link } from "@/components/shared/Link";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Tag } from "@/components/shared/Tag";
import { getMessages } from "@/content/messages";
import type { PostSummary } from "@/lib/blog/data";
import { metaParts } from "@/lib/blog/format";
import { localizedPath, type Lang } from "@/lib/i18n";
import type { Band } from "@/lib/sections";
import { siteUrl } from "@/lib/sites";
import { Section } from "./Section";

// Latest writing (design.md §14.28): the blog's three newest posts as Post items
// (§13.27) without their cover, each linking to the post on the blog, then an
// "All posts" button to the blog home. The entrance is the post list's.
export function WritingSection({
  lang,
  posts,
  index,
  band,
}: {
  lang: Lang;
  /** The newest published posts, newest first; the section shows the first three. */
  posts: PostSummary[];
  index?: string;
  band: Band;
}) {
  const m = getMessages(lang);
  return (
    <Section id="writing" band={band} narrow>
      <SectionHeading
        index={index}
        label={m.home.writing.label}
        title={m.home.writing.title}
      />
      <PostList className="mt-12 flex flex-col gap-12 md:mt-16 md:gap-16">
        {posts.slice(0, 3).map((post) => (
          <WritingItem key={post.slug} post={post} lang={lang} />
        ))}
      </PostList>
      <div className="mt-12 flex md:mt-16">
        <Button
          href={siteUrl("blog", localizedPath("/", lang))}
          variant="secondary"
          size="lg"
          trailingIcon={<ArrowRight />}
          className="w-full sm:w-auto"
        >
          {m.home.writing.allPosts}
        </Button>
      </div>
    </Section>
  );
}

function WritingItem({ post, lang }: { post: PostSummary; lang: Lang }) {
  const m = getMessages(lang).blog;
  const { published, reading } = metaParts(post, m.meta.minRead);
  // On the French page a post without French is in English (docs/i18n.md §5).
  const foreign = post.lang !== lang;
  const textLang = foreign ? post.lang : undefined;
  return (
    <li data-post className="list-none">
      <Link
        href={siteUrl("blog", localizedPath(`/${post.slug}`, lang))}
        className="group/post block rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring"
      >
        <div data-post-text>
          <p className="type-label text-muted">
            <time dateTime={post.publishedAt}>{published}</time>
            {" · "}
            {reading}
            {post.tags[0] && ` · ${post.tags[0]}`}
            {foreign && (
              <>
                {" · "}
                <Tag
                  aria-label={m.onlyEnglish.markLabel}
                  className="ml-1 h-5 px-1.5"
                >
                  {m.onlyEnglish.mark}
                </Tag>
              </>
            )}
          </p>
          <div className="mt-2 flex items-start justify-between gap-4">
            <h3
              lang={textLang}
              className="font-display text-display-lg text-foreground uppercase transition-colors duration-150 group-hover/post:text-primary-text"
            >
              {post.title}
            </h3>
            <ArrowUpRight
              className="mt-2 hidden size-6 shrink-0 text-muted transition-[transform,color] duration-150 ease-out group-hover/post:translate-x-1 group-hover/post:-translate-y-1 group-hover/post:text-foreground sm:block"
              aria-hidden="true"
            />
          </div>
          <p
            lang={textLang}
            className="mt-3 line-clamp-2 max-w-[52ch] text-lead text-muted sm:line-clamp-none"
          >
            {post.description}
          </p>
        </div>
      </Link>
    </li>
  );
}
