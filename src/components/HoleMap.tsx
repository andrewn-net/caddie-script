import type { HolePack, MetrePoint } from "../lib/osm/types";
import type { CandidateResult, SurfaceLie } from "../lib/optimizer";
import {
  bearingToHoleFrame,
  compassLabel,
  windTowardDeg,
  type WindVector,
} from "../lib/physics";
import type { ClubOverlayPlan } from "../lib/shotPlan";
import { formatDistance, type DistanceUnit } from "../lib/units";

interface HoleMapProps {
  hole: HolePack;
  unit: DistanceUnit;
  wind?: WindVector | null;
  overlay?: ClubOverlayPlan | null;
  optimizer?: CandidateResult | null;
}

interface ViewBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

const SURFACE_DOT: Record<SurfaceLie, string> = {
  water: "#2f6f96",
  green: "#1f7a32",
  bunker: "#c4a45e",
  fairway: "#2f7a3a",
  wood: "#3d5a32",
  rough: "#8a9a72",
};

function collectFramePoints(
  hole: HolePack,
  overlay?: ClubOverlayPlan | null,
  optimizer?: CandidateResult | null,
): MetrePoint[] {
  const local = hole.local;
  const points: MetrePoint[] = [
    local.tee,
    ...(local.pin ? [local.pin] : []),
    ...local.centerline,
    ...(local.green ?? []),
    ...local.fairways.flat(),
    ...local.bunkers.flat(),
    ...local.tees.flatMap((tee) => [
      ...(tee.point ? [tee.point] : []),
      ...(tee.ring ?? []),
    ]),
    ...local.water.flat(),
    ...local.woods.flat(),
    ...local.trees,
  ];
  if (overlay) {
    points.push(overlay.stillAir, overlay.adjusted, overlay.aim);
    points.push({
      x: overlay.adjusted.x + overlay.ellipse2.rx,
      y: overlay.adjusted.y + overlay.ellipse2.ry,
    });
    points.push({
      x: overlay.adjusted.x - overlay.ellipse2.rx,
      y: overlay.adjusted.y - overlay.ellipse2.ry,
    });
  }
  if (optimizer) {
    points.push(
      optimizer.candidate.aim.target,
      optimizer.stillAir,
      optimizer.adjustedAim,
      optimizer.meanLanding,
    );
    points.push({
      x: optimizer.adjustedAim.x + optimizer.ellipse2.rx,
      y: optimizer.adjustedAim.y + optimizer.ellipse2.ry,
    });
    points.push({
      x: optimizer.adjustedAim.x - optimizer.ellipse2.rx,
      y: optimizer.adjustedAim.y - optimizer.ellipse2.ry,
    });
    for (const shot of optimizer.cloud) {
      points.push({ x: shot.x, y: shot.y });
    }
  }
  return points;
}

function viewBoxFor(
  hole: HolePack,
  overlay?: ClubOverlayPlan | null,
  optimizer?: CandidateResult | null,
): ViewBox {
  const points = collectFramePoints(hole, overlay, optimizer);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const pad = 16;
  minX -= pad;
  maxX += pad;
  minY -= pad;
  maxY += pad;
  return {
    minX,
    minY,
    width: Math.max(40, maxX - minX),
    height: Math.max(80, maxY - minY),
  };
}

function pathFromRing(ring: MetrePoint[], view: ViewBox): string {
  if (ring.length === 0) return "";
  return (
    ring
      .map((point, index) => {
        const x = point.x - view.minX;
        const y = view.height - (point.y - view.minY);
        return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
      })
      .join(" ") + " Z"
  );
}

function lineFromPoints(points: MetrePoint[], view: ViewBox): string {
  return points
    .map((point, index) => {
      const x = point.x - view.minX;
      const y = view.height - (point.y - view.minY);
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function svgPoint(point: MetrePoint, view: ViewBox): { x: number; y: number } {
  return {
    x: point.x - view.minX,
    y: view.height - (point.y - view.minY),
  };
}

function WindIndicator({
  hole,
  wind,
  view,
}: {
  hole: HolePack;
  wind: WindVector;
  view: ViewBox;
}) {
  const toward = windTowardDeg(wind.directionFromDeg);
  const frame = bearingToHoleFrame(toward, hole.local.axisBearingDeg);
  const rotation = (Math.atan2(frame.x, frame.y) * 180) / Math.PI;
  const cx = view.width - 16;
  const cy = 16;
  return (
    <g aria-label={`Wind from ${compassLabel(wind.directionFromDeg)}`}>
      <circle cx={cx} cy={cy} r="11" fill="#fffdf7" stroke="#d7d0bf" strokeWidth="0.6" />
      <g transform={`rotate(${rotation.toFixed(2)} ${cx} ${cy})`}>
        <line
          x1={cx}
          y1={cy + 6}
          x2={cx}
          y2={cy - 5}
          stroke="#1b5c34"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d={`M${cx} ${cy - 8} l3.2 4.4 h-6.4 z`}
          fill="#1b5c34"
        />
      </g>
    </g>
  );
}

function ClubOverlay({
  overlay,
  view,
  unit,
}: {
  overlay: ClubOverlayPlan;
  view: ViewBox;
  unit: DistanceUnit;
}) {
  const still = svgPoint(overlay.stillAir, view);
  const adjusted = svgPoint(overlay.adjusted, view);
  const tee = svgPoint({ x: 0, y: 0 }, view);
  return (
    <g>
      <ellipse
        cx={adjusted.x}
        cy={adjusted.y}
        rx={overlay.ellipse2.rx}
        ry={overlay.ellipse2.ry}
        fill="#1b5c34"
        fillOpacity="0.08"
        stroke="#1b5c34"
        strokeWidth="0.6"
        strokeDasharray="2 1.4"
      />
      <ellipse
        cx={adjusted.x}
        cy={adjusted.y}
        rx={overlay.ellipse1.rx}
        ry={overlay.ellipse1.ry}
        fill="#1b5c34"
        fillOpacity="0.16"
        stroke="#1b5c34"
        strokeWidth="0.7"
      />
      <path
        d={`M${tee.x.toFixed(2)} ${tee.y.toFixed(2)} L${still.x.toFixed(2)} ${still.y.toFixed(2)}`}
        fill="none"
        stroke="#1c2b22"
        strokeWidth="0.7"
        strokeDasharray="1.6 1.4"
        opacity="0.55"
      />
      <line
        x1={still.x}
        y1={still.y}
        x2={adjusted.x}
        y2={adjusted.y}
        stroke="#c44536"
        strokeWidth="1.1"
      />
      <circle cx={still.x} cy={still.y} r="1.6" fill="#fffdf7" stroke="#1c2b22" strokeWidth="0.5" />
      <circle cx={adjusted.x} cy={adjusted.y} r="2.1" fill="#c44536" />
      <text
        x={adjusted.x + 3.4}
        y={adjusted.y - 3.2}
        fontSize="7"
        fontWeight="700"
        fill="#1c2b22"
      >
        {overlay.club.shortLabel} {formatDistance(overlay.adjusted.y, unit)}
      </text>
    </g>
  );
}

function OptimizerOverlay({
  plan,
  view,
  unit,
}: {
  plan: CandidateResult;
  view: ViewBox;
  unit: DistanceUnit;
}) {
  const tee = svgPoint({ x: 0, y: 0 }, view);
  const target = svgPoint(plan.candidate.aim.target, view);
  const adjusted = svgPoint(plan.adjustedAim, view);
  const mean = svgPoint(plan.meanLanding, view);
  // Hole-frame aim is clockwise from +Y; SVG Y is flipped, so negate.
  const rotation = -plan.ellipse1.rotationDeg;
  return (
    <g>
      {plan.cloud.map((shot, index) => {
        const point = svgPoint(shot, view);
        return (
          <circle
            key={`cloud-${index}`}
            cx={point.x}
            cy={point.y}
            r="1.15"
            fill={SURFACE_DOT[shot.surface]}
            fillOpacity="0.72"
          />
        );
      })}
      <ellipse
        cx={adjusted.x}
        cy={adjusted.y}
        rx={plan.ellipse2.rx}
        ry={plan.ellipse2.ry}
        fill="#1b5c34"
        fillOpacity="0.07"
        stroke="#1b5c34"
        strokeWidth="0.6"
        strokeDasharray="2 1.4"
        transform={`rotate(${rotation.toFixed(2)} ${adjusted.x} ${adjusted.y})`}
      />
      <ellipse
        cx={adjusted.x}
        cy={adjusted.y}
        rx={plan.ellipse1.rx}
        ry={plan.ellipse1.ry}
        fill="#1b5c34"
        fillOpacity="0.14"
        stroke="#1b5c34"
        strokeWidth="0.7"
        transform={`rotate(${rotation.toFixed(2)} ${adjusted.x} ${adjusted.y})`}
      />
      <path
        d={`M${tee.x.toFixed(2)} ${tee.y.toFixed(2)} L${target.x.toFixed(2)} ${target.y.toFixed(2)}`}
        fill="none"
        stroke="#1b5c34"
        strokeWidth="0.9"
        strokeDasharray="2.2 1.6"
      />
      <circle cx={target.x} cy={target.y} r="1.7" fill="#fffdf7" stroke="#1b5c34" strokeWidth="0.6" />
      <circle cx={adjusted.x} cy={adjusted.y} r="2.2" fill="#c44536" />
      <circle cx={mean.x} cy={mean.y} r="1.5" fill="#1c2b22" />
      <text
        x={adjusted.x + 3.4}
        y={adjusted.y - 3.2}
        fontSize="7"
        fontWeight="700"
        fill="#1c2b22"
        stroke="#fffdf7"
        strokeWidth="1.6"
        paintOrder="stroke"
      >
        {plan.candidate.club.shortLabel} {plan.candidate.aim.label}{" "}
        {formatDistance(plan.adjustedAim.y, unit)}
      </text>
    </g>
  );
}

export function HoleMap({ hole, unit, wind, overlay, optimizer }: HoleMapProps) {
  const view = viewBoxFor(hole, overlay, optimizer);
  const pin = hole.local.pin ?? hole.local.centerline[hole.local.centerline.length - 1];
  const pinSvg = pin ? svgPoint(pin, view) : null;
  const teeSvg = svgPoint(hole.local.tee, view);

  const aspect = view.width / view.height;

  return (
    <div
      className="hole-map-frame mx-auto"
      style={{
        width: `min(100%, 480px, calc(70vh * ${aspect.toFixed(4)}))`,
        aspectRatio: `${view.width} / ${view.height}`,
      }}
    >
    <svg
      className="hole-map block h-full w-full"
      viewBox={`0 0 ${view.width.toFixed(2)} ${view.height.toFixed(2)}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Hole ${hole.ref} map from tee to green`}
    >
      <rect width={view.width} height={view.height} fill="#d7e4c8" rx="8" />
      {hole.local.woods.map((ring, index) => (
        <path
          key={`wood-${index}`}
          d={pathFromRing(ring, view)}
          fill="#5d864f"
          fillOpacity="0.45"
        />
      ))}
      {hole.local.water.map((ring, index) => (
        <path
          key={`water-${index}`}
          d={pathFromRing(ring, view)}
          fill="#6aa7c9"
          fillOpacity="0.9"
          stroke="#3d7ea3"
          strokeWidth="0.6"
        />
      ))}
      {hole.local.fairways.map((ring, index) => (
        <path
          key={`fairway-${index}`}
          d={pathFromRing(ring, view)}
          fill="#7fb56a"
          stroke="#5f944e"
          strokeWidth="0.5"
        />
      ))}
      {hole.local.green ? (
        <path
          d={pathFromRing(hole.local.green, view)}
          fill="#3f9a4c"
          stroke="#2d7338"
          strokeWidth="0.6"
        />
      ) : null}
      {hole.local.bunkers.map((ring, index) => (
        <path
          key={`bunker-${index}`}
          d={pathFromRing(ring, view)}
          fill="#e2c98a"
          stroke="#c4a45e"
          strokeWidth="0.5"
        />
      ))}
      {hole.local.tees.map((tee, index) =>
        tee.ring ? (
          <path
            key={`tee-ring-${index}`}
            d={pathFromRing(tee.ring, view)}
            fill="#c9b27a"
            stroke="#8d7844"
            strokeWidth="0.4"
          />
        ) : null,
      )}
      {hole.local.trees.map((tree, index) => {
        const point = svgPoint(tree, view);
        return (
          <circle
            key={`tree-${index}`}
            cx={point.x}
            cy={point.y}
            r="2.4"
            fill="#2f5a2c"
          />
        );
      })}
      <path
        d={lineFromPoints(hole.local.centerline, view)}
        fill="none"
        stroke="#1c2b22"
        strokeWidth="0.9"
        strokeDasharray="2.4 1.8"
        opacity="0.7"
      />
      {optimizer ? (
        <OptimizerOverlay plan={optimizer} view={view} unit={unit} />
      ) : null}
      {overlay ? <ClubOverlay overlay={overlay} view={view} unit={unit} /> : null}
      <rect
        x={teeSvg.x - 3.2}
        y={teeSvg.y - 2.2}
        width="6.4"
        height="4.4"
        rx="0.5"
        fill="#f4f1e6"
        stroke="#1c2b22"
        strokeWidth="0.5"
      />
      {pinSvg ? (
        <g>
          <circle cx={pinSvg.x} cy={pinSvg.y} r="1.8" fill="#1c2b22" />
          <line
            x1={pinSvg.x}
            y1={pinSvg.y}
            x2={pinSvg.x}
            y2={pinSvg.y - 10}
            stroke="#1c2b22"
            strokeWidth="0.7"
          />
          <path
            d={`M${pinSvg.x} ${pinSvg.y - 10} l7 2.4 l-7 2.4 z`}
            fill="#c44536"
          />
        </g>
      ) : null}
      {wind && wind.speedKmh > 0 ? (
        <WindIndicator hole={hole} wind={wind} view={view} />
      ) : null}
    </svg>
    </div>
  );
}
