import type { HolePack, MetrePoint } from "../lib/osm/types";

interface HoleMapProps {
  hole: HolePack;
}

interface ViewBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

function collectFramePoints(hole: HolePack): MetrePoint[] {
  const local = hole.local;
  return [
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
}

function viewBoxFor(hole: HolePack): ViewBox {
  const points = collectFramePoints(hole);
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

export function HoleMap({ hole }: HoleMapProps) {
  const view = viewBoxFor(hole);
  const pin = hole.local.pin ?? hole.local.centerline[hole.local.centerline.length - 1];
  const pinSvg = pin ? svgPoint(pin, view) : null;
  const teeSvg = svgPoint(hole.local.tee, view);

  const aspect = view.width / view.height;

  return (
    <div
      className="hole-map-frame mx-auto"
      style={{
        width: `min(100%, 420px, calc(62vh * ${aspect.toFixed(4)}))`,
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
    </svg>
    </div>
  );
}
