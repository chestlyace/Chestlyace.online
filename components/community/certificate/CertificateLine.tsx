"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CertificateView } from "@/lib/community/certificate";
import { plainClick } from "../EventLink";
import { LargeCertificate, type CertificateWords } from "./LargeCertificate";
import { Paper } from "./Paper";

/** How each paper hangs, in degrees. */
const TILTS = [-1.6, 1.1, -1.2, 1.5];

// The certificates, hung up to dry on a wire (design.md §13.88).
export function CertificateLine({
  certificates,
  title,
  text,
  words,
}: {
  /** At least one, in the badges' order. */
  certificates: readonly CertificateView[];
  title: string;
  text: string;
  words: CertificateWords;
}) {
  const [large, setLarge] = useState<{
    certificate: CertificateView;
    opener: HTMLElement;
  } | null>(null);
  return (
    <section
      aria-labelledby="certificates"
      className="overflow-hidden bg-night pt-16 pb-14 min-[760px]:pt-[100px] min-[760px]:pb-20"
    >
      <header className="mx-auto max-w-[1240px] px-[18px] min-[760px]:px-10">
        <h2
          id="certificates"
          className="font-display text-[clamp(62px,17vw,170px)] leading-[0.88] text-balance break-words text-sun uppercase"
        >
          {title}
        </h2>
        <p className="mt-3 max-w-[44ch] text-[17px] font-medium">{text}</p>
      </header>
      <div className="certificate-wire">
        <ul role="list" className="certificate-line">
          {certificates.map((certificate, index) => (
            <Hung
              key={certificate.slug}
              certificate={certificate}
              tilt={TILTS[index % TILTS.length]}
              onOpen={(opener) => setLarge({ certificate, opener })}
            />
          ))}
        </ul>
      </div>
      {large && (
        <LargeCertificate
          {...large}
          words={words}
          onClose={() => setLarge(null)}
        />
      )}
    </section>
  );
}

function Hung({
  certificate,
  tilt,
  onOpen,
}: {
  certificate: CertificateView;
  tilt: number;
  onOpen: (opener: HTMLElement) => void;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const [near, setNear] = useState(false);
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const once = (then: () => void, options: IntersectionObserverInit) => {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        then();
        observer.disconnect();
      }, options);
      observer.observe(link.current!);
      return observer;
    };
    const observers = [
      once(() => setNear(true), { rootMargin: "300px" }),
      once(() => setLit(true), { threshold: 0.45 }),
    ];
    return () => observers.forEach((observer) => observer.disconnect());
  }, []);
  const { event, facts, alt, href } = certificate;
  return (
    <li>
      <a
        ref={link}
        href={href}
        aria-label={`${event}. ${alt}`}
        onClick={(click) => {
          if (!plainClick(click)) return;
          click.preventDefault();
          onOpen(click.currentTarget);
        }}
        className="certificate-hung"
        style={{ "--tilt": `${tilt}deg` } as CSSProperties}
      >
        <span aria-hidden="true" className="certificate-clip left-[16%]" />
        <span aria-hidden="true" className="certificate-clip right-[16%]" />
        <Paper
          picture={certificate}
          sizes="(min-width: 760px) 360px, 78vw"
          wanted={near}
          lit={lit}
        />
      </a>
      <h3 className="mt-5 font-display text-[30px] leading-none break-words uppercase">
        {event}
      </h3>
      {facts && (
        <p className="mt-1.5 text-base leading-[1.4] font-medium break-words text-[#d2d2d7]">
          {facts}
        </p>
      )}
    </li>
  );
}
