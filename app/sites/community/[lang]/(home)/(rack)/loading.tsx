import { RackSkeleton } from "@/components/community/RackSkeleton";

// The home page on its way (design.md §14.29). In a group of its own: an unknown address
// is answered outside this boundary, so it stays a real 404 (§13.67).
export default function Loading() {
  return <RackSkeleton />;
}
