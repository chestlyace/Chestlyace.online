"use client";

import { CommunityError } from "@/components/community/BadgePage";

// A page inside the site's header and footer failed (design.md §13.67, §14.29).
export default function HomeError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <CommunityError {...props} />;
}
