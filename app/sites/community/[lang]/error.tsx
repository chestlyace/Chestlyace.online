"use client";

import { CommunityError } from "@/components/community/BadgePage";

// An event's page, or the header and footer themselves, failed: no header here.
export default function CommunitySiteError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <CommunityError {...props} />
    </main>
  );
}
