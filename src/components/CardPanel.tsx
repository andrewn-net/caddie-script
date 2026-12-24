import { useState } from "react";
import {
  copyText,
  formatWatchCueExport,
  formatWatchCueLine,
  shareOrCopy,
  type PocketCardModel,
  type WatchCueExportInput,
} from "../lib/export";
import type { HoleOptimization } from "../lib/optimizer";
import { formatDistance, type DistanceUnit } from "../lib/units";

interface CardPanelProps {
  busy: boolean;
  unit: DistanceUnit;
  plans: HoleOptimization[] | null;
  watchInput: WatchCueExportInput | null;
  pocket: PocketCardModel | null;
  onJumpToHole: (ref: number) => void;
}

export function CardPanel({
  busy,
  unit,
  plans,
  watchInput,
  pocket,
  onJumpToHole,
}: CardPanelProps) {
  const [status, setStatus] = useState("");
  const exportText = watchInput ? formatWatchCueExport(watchInput) : "";

  async function copyAll() {
    if (!exportText) return;
    const ok = await copyText(exportText);
    setStatus(ok ? "Copied 18 Watch cues" : "Copy failed");
  }

  async function copyOne() {
    if (!watchInput?.holes[0]) return;
    const line = formatWatchCueLine(watchInput.holes[0], watchInput.unit);
    const ok = await copyText(line);
    setStatus(ok ? "Copied hole cue" : "Copy failed");
  }

  async function shareAll() {
    if (!exportText) return;
    const result = await shareOrCopy(exportText);
    setStatus(
      result === "shared"
        ? "Shared Watch cues"
        : result === "copied"
          ? "Copied 18 Watch cues"
          : "Share cancelled",
    );
  }

  return (
    <section className="panel-card">
      <h2>On-course card</h2>
      <p className="helper-note mt-1">
        Compiles all 18 holes with the current bag, wind, and strategy. Copy the
        Watch cues or print a foldable pocket yardage card.
      </p>

      {busy || !plans || !watchInput || !pocket ? (
        <p className="muted mt-3">Compiling 18-hole card…</p>
      ) : (
        <>
          <div className="mt-3 flex flex-col gap-2">
            <button type="button" className="primary-btn" onClick={() => void copyAll()}>
              Copy 18 Watch cues
            </button>
            <div className="flex gap-2">
              <button type="button" className="ghost-btn flex-1" onClick={() => void copyOne()}>
                Copy single cue
              </button>
              <button type="button" className="ghost-btn flex-1" onClick={() => void shareAll()}>
                Share
              </button>
            </div>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => window.print()}
            >
              Print pocket card
            </button>
            {status ? <p className="muted">{status}</p> : null}
          </div>

          <pre className="watch-preview">{exportText}</pre>

          <div className="summary-list">
            {pocket.holes.map((row) => {
              const plan = plans.find((item) => item.holeRef === row.ref);
              return (
                <button
                  key={row.ref}
                  type="button"
                  className="summary-row"
                  onClick={() => onJumpToHole(row.ref)}
                >
                  <span className="font-bold">H{row.ref}</span>
                  <span>
                    Par {row.parLabel} · {row.clubAim}
                    <span className="muted block text-xs">{row.watchCue}</span>
                  </span>
                  <span>
                    {plan
                      ? formatDistance(
                          plan.recommended.meanLanding.y,
                          unit,
                        )
                      : row.distLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
