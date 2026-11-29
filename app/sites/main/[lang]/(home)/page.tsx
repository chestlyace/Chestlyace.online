import type { Metadata } from "next";
import { AboutSection } from "@/components/main/AboutSection";
import { ContactSection } from "@/components/main/ContactSection";
import { ExperienceSection } from "@/components/main/ExperienceSection";
import { FaqSection } from "@/components/main/FaqSection";
import { Hero } from "@/components/main/Hero";
import { ProjectsSection } from "@/components/main/ProjectsSection";
import { ServicesSection } from "@/components/main/ServicesSection";
import { SkillsSection } from "@/components/main/SkillsSection";
import { VolunteeringSection } from "@/components/main/VolunteeringSection";
import { WritingSection } from "@/components/main/WritingSection";
import { notFound } from "next/navigation";
import { getMessages } from "@/content/messages";
import { isLang, type Lang } from "@/lib/i18n";
import { JsonLd } from "@/components/shared/JsonLd";
import { getCachedPosts } from "@/lib/blog/cache";
import type { PostSummary } from "@/lib/blog/data";
import { getCachedHomepageData } from "@/lib/portfolio";
import { mainJsonLd, homeAlternates } from "@/lib/seo";
import {
  sectionBands,
  sectionNumbers,
  type HomeSectionId,
} from "@/lib/sections";

export async function generateMetadata({
  params,
}: PageProps<"/sites/main/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  // The home page's hreflang set; the layout's metadata is for every page.
  return isLang(lang) ? { alternates: homeAlternates("main", lang) } : {};
}

// The blog's newest posts for Latest writing (design.md §14.28). The home page must
// not fail because of the blog, so a failed read only hides that section.
async function latestPosts(lang: Lang): Promise<PostSummary[]> {
  try {
    return (await getCachedPosts(lang)).slice(0, 3);
  } catch (error) {
    console.error("Latest writing: could not read the blog's posts", error);
    return [];
  }
}

export default async function Home({
  params,
}: PageProps<"/sites/main/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [data, posts] = await Promise.all([
    getCachedHomepageData(lang),
    latestPosts(lang),
  ]);
  const { profile } = data;

  // The profile row is the page's source of truth; without it there is nothing
  // to show (an unseeded database).
  if (!profile) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 pt-32 pb-24">
        <p className="text-muted">{getMessages(lang).home.unavailable}</p>
      </div>
    );
  }

  // Sections with nothing to show are left out, and the index numbers and the
  // alternating bands are worked out from the ones that remain (design.md §14.0).
  const shown: HomeSectionId[] = [];
  if (profile.aboutQuote || profile.aboutBody) shown.push("about");
  if (data.skills.length > 0 || data.certifications.length > 0)
    shown.push("skills");
  if (data.services.length > 0) shown.push("services");
  if (data.projects.length > 0) shown.push("projects");
  if (posts.length > 0) shown.push("writing");
  if (data.experience.length > 0) shown.push("experience");
  if (data.volunteering.length > 0) shown.push("volunteering");
  shown.push("contact");
  if (data.faqs.length > 0) shown.push("faq");
  const numbers = sectionNumbers(shown);
  const bands = sectionBands(shown);

  return (
    <>
      <JsonLd data={mainJsonLd(data, undefined, lang)} />
      <Hero lang={lang} profile={profile} socials={data.socials} />
      {shown.includes("about") && (
        <AboutSection
          lang={lang}
          profile={profile}
          index={numbers.about}
          band={bands.about}
        />
      )}
      {shown.includes("skills") && (
        <SkillsSection
          lang={lang}
          skills={data.skills}
          certifications={data.certifications}
          index={numbers.skills}
          band={bands.skills}
        />
      )}
      {shown.includes("services") && (
        <ServicesSection
          lang={lang}
          services={data.services}
          index={numbers.services}
          band={bands.services}
        />
      )}
      {shown.includes("projects") && (
        <ProjectsSection
          lang={lang}
          projects={data.projects}
          index={numbers.projects}
          band={bands.projects}
        />
      )}
      {shown.includes("writing") && (
        <WritingSection
          lang={lang}
          posts={posts}
          index={numbers.writing}
          band={bands.writing}
        />
      )}
      {shown.includes("experience") && (
        <ExperienceSection
          lang={lang}
          entries={data.experience}
          index={numbers.experience}
          band={bands.experience}
        />
      )}
      {shown.includes("volunteering") && (
        <VolunteeringSection
          lang={lang}
          entries={data.volunteering}
          index={numbers.volunteering}
          band={bands.volunteering}
        />
      )}
      <ContactSection
        lang={lang}
        profile={profile}
        socials={data.socials}
        index={numbers.contact}
        band={bands.contact}
      />
      {shown.includes("faq") && (
        <FaqSection
          lang={lang}
          faqs={data.faqs}
          index={numbers.faq}
          band={bands.faq}
        />
      )}
    </>
  );
}
