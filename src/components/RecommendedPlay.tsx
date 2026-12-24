import { effectiveCarryM, effectiveTotalM } from "../lib/bag";
import { formatSurfaceBreakdown } from "../lib/optimizer";
import type {
  CandidateResult,
  HoleOptimization,
  Strategy,
} from "../lib/optimizer";
import { formatDistance, type DistanceUnit } from "../lib/units";

interface RecommendedPlayProps {
  plan: HoleOptimization | null;
  unit: DistanceUnit;
  strategy: Strategy;
  previewId: string | null;
  busy?: boolean;
  onStrategyChange: (strategy: Strategy) => void;
  onPreview: (candidateId: string | null) => void;
}

const STRATEGY_OPTIONS: Array<{ id: Strategy; label: string }> = [
  { id: "safe", label: "Safe" },
  { id: "balanced", label: "Balanced" },
  { id: "aggressive", label: "Aggressive" },
];

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function ResultSummary({
  result,
  unit,
  featured,
}: {
  result: CandidateResult;
  unit: DistanceUnit;
  featured?: boolean;
}) {
  return (
    <div>
      <p className={`font-semibold ${featured ? "text-lg" : "text-sm"}`}>
        {result.candidate.club.shortLabel} · {result.candidate.club.name} ·{" "}
        {result.candidate.aim.label}
      </p>
      <p className="mt-1 text-xs text-[#4b5a50]">
        Carry {formatDistance(effectiveCarryM(result.candidate.club), unit)} · total{" "}
        {formatDistance(effectiveTotalM(result.candidate.club), unit)}
      </p>
      <p className="mt-1 text-sm text-[#4b5a50]">
        Expected {result.expectedScore.toFixed(2)} · blowup {pct(result.blowupRate)} ·
        mean landing {formatDistance(result.meanLanding.y, unit)}
      </p>
      <p className="mt-1 text-xs text-[#4b5a50]">
        {formatSurfaceBreakdown(result.surfaces)}
      </p>
      {featured ? (
        <p className="mt-2 text-sm leading-5 text-[#1c2b22]">{result.rationale}</p>
      ) : null}
    </div>
  );
}

export function RecommendedPlay({
  plan,
  unit,
  strategy,
  previewId,
  busy = false,
  onStrategyChange,
  onPreview,
}: RecommendedPlayProps) {
  const preview =
    plan?.ranked.find((item) => item.candidate.id === previewId) ??
    plan?.recommended ??
    null;

  return (
    <section className="rounded-2xl border border-[#d7d0bf] bg-[#fffdf7] p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold">Recommended Play</h3>
          <p className="text-sm text-[#4b5a50]">
            2,000 seeded shots per line · Broadie-inspired strokes proxy
          </p>
        </div>
        <div
          className="inline-flex rounded-full border border-[#d7d0bf] bg-white p-1"
          role="group"
          aria-label="Strategy dial"
        >
          {STRATEGY_OPTIONS.map((option) => {
            const active = strategy === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  active ? "bg-[#1b5c34] text-white" : "text-[#1c2b22]"
                }`}
                onClick={() => onStrategyChange(option.id)}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {busy || !plan || !preview ? (
        <p className="mt-3 text-sm text-[#4b5a50]">Scoring aim lines…</p>
      ) : (
        <>
          <div className="mt-3 rounded-xl border border-[#d7d0bf] bg-white p-3">
            <p className="text-xs font-semibold tracking-[0.14em] text-[#1b5c34] uppercase">
              {previewId ? "Previewing alternative" : "Top pick"} · {plan.par.par}{" "}
              par
              {plan.par.source === "inferred" ? " · inferred" : ""}
              {plan.par.source === "user" ? " · your par" : ""}
            </p>
            <div className="mt-2">
              <ResultSummary result={preview} unit={unit} featured />
            </div>
            <p className="mt-2 font-mono text-xs text-[#1b5c34]">
              {previewId
                ? `${preview.candidate.club.shortLabel} ${preview.candidate.aim.label} preview`
                : plan.cue}
            </p>
          </div>

          {plan.alternatives.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs font-semibold text-[#4b5a50]">
                Ranked alternatives — tap to preview on the map
              </p>
              <ul className="mt-2 grid gap-2">
                {plan.alternatives.map((item, index) => {
                  const active = preview.candidate.id === item.candidate.id;
                  return (
                    <li key={item.candidate.id}>
                      <button
                        type="button"
                        className={`w-full rounded-xl border px-3 py-2 text-left ${
                          active
                            ? "border-[#1b5c34] bg-[#eef6ea]"
                            : "border-[#d7d0bf] bg-white"
                        }`}
                        onClick={() =>
                          onPreview(active ? null : item.candidate.id)
                        }
                      >
                        <p className="text-xs font-semibold text-[#4b5a50]">
                          #{index + 2}
                        </p>
                        <ResultSummary result={item} unit={unit} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {previewId ? (
                <button
                  type="button"
                  className="mt-2 text-sm font-semibold text-[#1b5c34] underline"
                  onClick={() => onPreview(null)}
                >
                  Back to top pick
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
