"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/shared/Button";
import { resizedUrl } from "@/lib/cloudinary";
import type { Size } from "@/lib/admin/communityForm";
import { Dropzone, useUploads } from "../BulkUpload";

// Uploads on the Community screens (design.md §13.22, §14.31). The editor needs to know
// that some are running: leaving asks first, and saving waits for them.

type Report = (id: string, running: number) => void;
const UploadsContext = createContext<Report>(() => undefined);

/** How many uploads are running inside `provider`. */
export function useRunningUploads() {
  const [running, setRunning] = useState<Record<string, number>>({});
  const report = useMemo<Report>(
    () => (id, count) =>
      setRunning((all) =>
        (all[id] ?? 0) === count ? all : { ...all, [id]: count },
      ),
    [],
  );
  const total = Object.values(running).reduce((sum, n) => sum + n, 0);
  const provider = (children: ReactNode) => (
    <UploadsContext.Provider value={report}>{children}</UploadsContext.Provider>
  );
  return { total, provider };
}

export function useCommunityUploads(onDone: (image: Size) => void) {
  const uploads = useUploads("community", onDone);
  const report = useContext(UploadsContext);
  const id = useId();
  const running = uploads.jobs.filter((job) => !job.error).length;
  useEffect(() => {
    report(id, running);
  }, [report, id, running]);
  useEffect(() => () => report(id, 0), [report, id]);
  return uploads;
}

/** One picture: upload it, replace it, remove it. What describes it goes in `children`. */
export function OnePicture({
  picture,
  onPicture,
  label,
  children,
}: {
  picture: Size | null;
  onPicture: (picture: Size | null) => void;
  label: string;
  children?: ReactNode;
}) {
  const uploads = useCommunityUploads(onPicture);
  const chooser = useRef<HTMLInputElement>(null);
  if (!picture)
    return (
      <Dropzone
        use="community"
        multiple={false}
        label={label}
        onFiles={uploads.add}
        jobs={uploads.jobs}
        onDismiss={uploads.dismiss}
      />
    );
  const failed = uploads.jobs.find((job) => job.error);
  return (
    <div className="grid gap-4">
      {children ?? (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
        <img
          src={resizedUrl(picture.url, 480)}
          alt=""
          className="max-h-44 w-fit max-w-full rounded-sm bg-surface object-contain"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          magnetic={false}
          loading={uploads.jobs.some((job) => !job.error)}
          aria-label={`Replace: ${label}`}
          onClick={() => chooser.current?.click()}
        >
          Replace
        </Button>
        <Button
          variant="ghost"
          size="sm"
          magnetic={false}
          aria-label={`Remove: ${label}`}
          onClick={() => onPicture(null)}
        >
          Remove
        </Button>
        {failed && (
          <p role="alert" className="text-sm text-danger">
            {failed.error}
          </p>
        )}
      </div>
      <input
        ref={chooser}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.avif"
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          for (const job of uploads.jobs)
            if (job.error) uploads.dismiss(job.id);
          if (file) uploads.add([file]);
          event.target.value = "";
        }}
      />
    </div>
  );
}
