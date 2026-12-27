"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BrandLoader } from "@/components/shared/BrandLoader";
import { openRadius, shutterHole } from "@/lib/community/blades";
import { prefersReducedMotionNow } from "@/lib/media";

// The way from a badge into its event (design.md §13.81). It lives in the site's layout,
// so it is still there when the page behind it has changed.

const CLOSE = 260;
const OPEN = 520;
/** How long the first picture may hold it closed: with OPEN, 800ms at most. */
const PICTURE = 280;
const LOADER_AFTER = 400;
/** A page that never comes must not leave the screen dark. */
const GIVE_UP = 10_000;

/** Goes to a page through the shutter; false when it can't, for the link to go plainly. */
const ShutterContext = createContext<(href: string) => boolean>(() => false);
export const useShutter = () => useContext(ShutterContext);

const firstPicture = () =>
  new Promise<void>((done) => {
    const image = document.querySelector<HTMLImageElement>(".event-picture");
    if (!image || image.complete) return done();
    image.addEventListener("load", () => done(), { once: true });
    setTimeout(done, PICTURE);
  });

export function ShutterProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const blades = useRef<HTMLDivElement>(null);
  // The page being waited for; null when nothing is under way.
  const going = useRef<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [waiting, setWaiting] = useState(false);

  const open = useCallback(() => {
    const element = blades.current;
    if (going.current === null || !element) return;
    going.current = null;
    timers.current.forEach(clearTimeout);
    setWaiting(false);
    const { innerWidth: width, innerHeight: height } = window;
    const clipPath = [
      shutterHole(width, height, 0, 1.1),
      shutterHole(width, height, openRadius(width, height), 2.4),
    ];
    const opening = element.animate(
      { clipPath },
      {
        duration: OPEN,
        easing: "cubic-bezier(.2,.6,.2,1)",
        fill: "forwards",
      },
    );
    const finish = () => {
      // Stepped in again meanwhile.
      if (going.current !== null) return;
      if (element.matches(":popover-open")) element.hidePopover();
      element.getAnimations().forEach((animation) => animation.cancel());
    };
    opening.finished.then(finish, () => {});
  }, []);

  // The event's page has come.
  useEffect(() => {
    if (going.current === null || going.current !== pathname) return;
    let gone = false;
    void firstPicture().then(() => !gone && open());
    return () => {
      gone = true;
    };
  }, [pathname, open]);

  useEffect(() => {
    // Back while it is closed: the page it waits for is no longer the one wanted.
    window.addEventListener("popstate", open);
    return () => window.removeEventListener("popstate", open);
  }, [open]);

  const enter = useCallback(
    (href: string) => {
      const element = blades.current;
      if (!element?.showPopover || prefersReducedMotionNow()) return false;
      if (going.current !== null) return true;
      going.current = new URL(href, window.location.href).pathname;
      element.getAnimations().forEach((animation) => animation.cancel());
      // A popover, because the badge in the hand is a dialog: both are in the top layer.
      if (!element.matches(":popover-open")) element.showPopover();
      const { innerWidth: width, innerHeight: height } = window;
      const clipPath = [
        shutterHole(width, height, openRadius(width, height), 0),
        shutterHole(width, height, 0, 1.1),
      ];
      element.animate(
        { clipPath },
        {
          duration: CLOSE,
          easing: "cubic-bezier(.5,0,.8,.5)",
          fill: "forwards",
        },
      );
      timers.current = [
        setTimeout(() => router.push(href), CLOSE),
        setTimeout(() => setWaiting(true), CLOSE + LOADER_AFTER),
        setTimeout(open, GIVE_UP),
      ];
      return true;
    },
    [router, open],
  );

  return (
    <ShutterContext value={enter}>
      {children}
      <div ref={blades} popover="manual" className="shutter">
        {waiting && <BrandLoader />}
      </div>
    </ShutterContext>
  );
}
