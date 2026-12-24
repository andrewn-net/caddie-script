import { Attribution } from "./Attribution";
import { CourseLoader } from "./CourseLoader";
import type { CoursePack } from "../lib/osm/types";

interface CourseDataSheetProps {
  open: boolean;
  pack: CoursePack;
  sourceLabel: string;
  offlineReady: boolean;
  weatherCached: boolean;
  onClose: () => void;
  onLoad: (pack: CoursePack, sourceLabel: string) => void;
}

export function CourseDataSheet({
  open,
  pack,
  sourceLabel,
  offlineReady,
  weatherCached,
  onClose,
  onLoad,
}: CourseDataSheetProps) {
  if (!open) return null;
  return (
    <>
      <button
        type="button"
        className="sheet-backdrop"
        aria-label="Close course and data"
        onClick={onClose}
      />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="course-data-title">
        <div className="flex items-center justify-between gap-3">
          <h2 id="course-data-title">Course & data</h2>
          <button type="button" className="ghost-btn" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="muted">
          {pack.holes.length} holes · {sourceLabel}
        </p>
        <p className="offline-pill">
          {offlineReady
            ? weatherCached
              ? "Offline ready · course pack + cached weather"
              : "Offline shell ready · Queens Park pack cached"
            : "Caching app shell for offline use…"}
        </p>
        <CourseLoader pack={pack} onLoad={onLoad} />
        <Attribution weatherActive />
      </div>
    </>
  );
}
