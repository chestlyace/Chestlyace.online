import { CommunityNotFound } from "@/components/community/BadgePage";

// An event's page has no header, so neither has its 404.
export default function EventNotFound() {
  return (
    <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <CommunityNotFound />
    </main>
  );
}
