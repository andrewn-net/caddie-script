import { useRef, useState, type PointerEvent } from "react";
import type { HolePack } from "../lib/osm/types";
import type { HoleOptimization, Strategy } from "../lib/optimizer";
import { compassLabel, type WindVector } from "../lib/physics";
import type { ClubOverlayPlan } from "../lib/shotPlan";
import { formatDistance, type DistanceUnit } from "../lib/units";
import { HoleMap, shotTargetLabel } from "./HoleMap";
import { HoleSwitcher } from "./HoleSwitcher";
import { RecommendedPlay } from "./RecommendedPlay";

export type OverlayMode = "cloud" | "club" | "clean";

interface PlayViewProps {
  refs: number[];
  hole: HolePack;
  unit: DistanceUnit;
  par: number | null;
  strokeIndex: number | null;
  wind: WindVector | null;
  overlay: ClubOverlayPlan | null;
  plan: HoleOptimization | null;
  previewId: string | null;
  strategy: Strategy;
  overlayMode: OverlayMode;
  onHoleChange: (ref: number) => void;
  onParChange: (value: string) => void;
  onStrokeIndexChange: (value: string) => void;
  onOverlayMode: (mode: OverlayMode) => void;
  onStrategyChange: (strategy: Strategy) => void;
  onPreview: (candidateId: string | null) => void;
}

export function PlayView({
  refs,
  hole,
  unit,
  par,
  strokeIndex,
  wind,
  overlay,
  plan,
  previewId,
  strategy,
  overlayMode,
  onHoleChange,
  onParChange,
  onStrokeIndexChange,
  onOverlayMode,
  onStrategyChange,
  onPreview,
}: PlayViewProps) {
  const [scoreOpen, setScoreOpen] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const preview =
    plan?.ranked.find((item) => item.candidate.id === previewId) ??
    plan?.recommended ??
    null;
  const optimizer = overlayMode === "cloud" ? preview : null;
  const clubOverlay = overlayMode === "club" ? overlay : null;
  const shotLabel = shotTargetLabel(optimizer, clubOverlay, unit);
  const index = refs.indexOf(hole.ref);

  function go(delta: number) {
    const next = refs[index + delta];
    if (next != null) onHoleChange(next);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    swipe.current = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!swipe.current) return;
    const dx = event.clientX - swipe.current.x;
    const dy = event.clientY - swipe.current.y;
    swipe.current = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    go(dx < 0 ? 1 : -1);
  }

  const map = (
    <div
      className="hero-map"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <HoleMap
        hole={hole}
        unit={unit}
        wind={wind}
        overlay={clubOverlay}
        optimizer={optimizer}
        fill
      />
      <div className="map-float map-float-tl">
        {wind && wind.speedKmh >= 1 ? (
          <span className="wind-compass-pill">
            {Math.round(wind.speedKmh)} {compassLabel(wind.directionFromDeg)}
          </span>
        ) : (
          <span className="wind-compass-pill">Calm</span>
        )}
      </div>
      <div className="map-float map-float-tr">
        <div className="overlay-toggle" role="group" aria-label="Map overlay">
          {(["cloud", "club", "clean"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={overlayMode === mode}
              onClick={() => onOverlayMode(mode)}
            >
              {mode === "cloud" ? "Cloud" : mode === "club" ? "Club" : "Clean"}
            </button>
          ))}
        </div>
      </div>
      {shotLabel ? (
        <div className="map-float map-float-bl">
          <span className="shot-pill">{shotLabel}</span>
        </div>
      ) : null}
      <button
        type="button"
        className="map-nav map-nav-prev"
        aria-label="Previous hole"
        onClick={() => go(-1)}
      >
        ‹
      </button>
      <button
        type="button"
        className="map-nav map-nav-next"
        aria-label="Next hole"
        onClick={() => go(1)}
      >
        ›
      </button>
    </div>
  );

  const header = (
    <>
      <HoleSwitcher refs={refs} activeRef={hole.ref} onChange={onHoleChange} />
      <div className="hole-badge-row relative">
        <h2 className="hole-badge">
          H{hole.ref} · Par {par ?? plan?.par.par ?? "—"} ·{" "}
          {formatDistance(hole.lengthMetres, unit)}
        </h2>
        <button
          type="button"
          className="score-pill"
          onClick={() => setScoreOpen((open) => !open)}
        >
          Par {par ?? "—"} · SI {strokeIndex ?? "—"}
        </button>
        {scoreOpen ? (
          <div className="popover">
            <label className="field">
              Par
              <input
                inputMode="numeric"
                value={par ?? ""}
                placeholder="—"
                onChange={(event) => onParChange(event.target.value)}
              />
            </label>
            <label className="field mt-2">
              Stroke index
              <input
                inputMode="numeric"
                value={strokeIndex ?? ""}
                placeholder="—"
                onChange={(event) => onStrokeIndexChange(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="ghost-btn mt-2 w-full"
              onClick={() => setScoreOpen(false)}
            >
              Done
            </button>
          </div>
        ) : null}
      </div>
    </>
  );

  const rec = (
    <RecommendedPlay
      plan={plan}
      unit={unit}
      strategy={strategy}
      previewId={previewId}
      onStrategyChange={onStrategyChange}
      onPreview={onPreview}
    />
  );

  return (
    <div className="play-screen">
      <div className="play-split">
        <div className="play-left">
          {header}
          {map}
        </div>
        <div className="play-right">{rec}</div>
      </div>
    </div>
  );
}
