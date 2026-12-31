"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";
import { prefersReducedMotionNow } from "@/lib/media";

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

// The entrance of a gallery's picture: it rises into place as it comes onto the screen
// and is never hidden, so a picture that has loaded (or its blur) is seen at once. Like
// useReveal, `data-phase="armed"` holds the start state and "played" ends it, once. A
// picture already on the screen stays where it is: moving it again after the page is
// drawn would only delay it.
export function useRise(ref: RefObject<HTMLElement | null>) {
  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotionNow()) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    element.dataset.phase = "armed";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        element.dataset.phase = "played";
        observer.disconnect();
      },
      // A little before the edge: the start state sits 24 to 32px lower.
      { rootMargin: "0px 0px 5% 0px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      delete element.dataset.phase;
    };
  }, [ref]);
}
