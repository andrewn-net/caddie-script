import { useState } from "react";
import { effectiveCarryM, effectiveTotalM } from "../lib/bag";
import { copyText } from "../lib/export";
import type {
  CandidateResult,
  HoleOptimization,
  Strategy,
  SurfaceBreakdown,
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

const SURFACE_COLORS: Array<{ key: keyof SurfaceBreakdown; color: string; label: string }> = [
  { key: "fairway", color: "#7fb56a", label: "FW" },
  { key: "green", color: "#3f9a4c", label: "GR" },
  { key: "rough", color: "#8a9a72", label: "RGH" },
  { key: "bunker", color: "#e2c98a", label: "Bnk" },
  { key: "wood", color: "#4f7a45", label: "Wd" },
  { key: "water", color: "#6aa7c9", label: "Wtr" },
];

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function SurfaceBar({ surfaces }: { surfaces: SurfaceBreakdown }) {
  return (
    <div>
      <div className="surface-bar" aria-hidden="true">
        {SURFACE_COLORS.map((item) => {
          const width = Math.max(0, surfaces[item.key] * 100);
          if (width < 0.4) return null;
          return (
            <span
              key={item.key}
              style={{ width: `${width}%`, background: item.color }}
            />
          );
        })}
      </div>
      <div className="surface-legend">
        {SURFACE_COLORS.map((item) => (
          <span key={item.key}>
            {item.label} {pct(surfaces[item.key])}
          </span>
        ))}
      </div>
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
  const [copied, setCopied] = useState(false);
  const preview =
    plan?.ranked.find((item) => item.candidate.id === previewId) ??
    plan?.recommended ??
    null;

  async function copyCue() {
    if (!plan) return;
    const ok = await copyText(plan.cue);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <>
      <section className="rec-card">
        {busy || !plan || !preview ? (
          <p className="muted">Scoring aim lines…</p>
        ) : (
          <>
            <div className="rec-hero">
              <p className="rec-call">
                {preview.candidate.club.shortLabel} · {preview.candidate.aim.label}
              </p>
              {previewId ? (
                <button
                  type="button"
                  className="text-xs font-bold text-[#134e32] underline"
                  onClick={() => onPreview(null)}
                >
                  Top pick
                </button>
              ) : null}
            </div>
            <div className="chip-row">
              <span className="stat-chip">
                Expected {preview.expectedScore.toFixed(2)}
              </span>
              <span className="stat-chip">{pct(preview.blowupRate)} blowup</span>
            </div>
            <p className="carry-line">
              Carry {formatDistance(effectiveCarryM(preview.candidate.club), unit)} ·
              Total {formatDistance(effectiveTotalM(preview.candidate.club), unit)}
            </p>
            <div className="strategy-pill" role="group" aria-label="Strategy dial">
              {STRATEGY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={strategy === option.id}
                  onClick={() => onStrategyChange(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {plan && preview ? (
        <div className="play-details">
          <section className="panel-card">
            <p className="m-0 text-sm leading-5">{preview.rationale}</p>
            <div className="mt-3">
              <SurfaceBar surfaces={preview.surfaces} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="m-0 font-mono text-xs text-[#134e32]">{plan.cue}</p>
              <button type="button" className="ghost-btn" onClick={() => void copyCue()}>
                {copied ? "Copied" : "Copy hole cue"}
              </button>
            </div>
          </section>

          {plan.alternatives.length > 0 ? (
            <section>
              <p className="muted mb-2">Ranked alternatives — tap to preview</p>
              <div className="alt-row">
                {plan.alternatives.map((item, index) => {
                  const active = preview.candidate.id === item.candidate.id;
                  return (
                    <AlternativeCard
                      key={item.candidate.id}
                      rank={index + 2}
                      result={item}
                      unit={unit}
                      active={active}
                      onClick={() => onPreview(active ? null : item.candidate.id)}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function AlternativeCard({
  rank,
  result,
  unit,
  active,
  onClick,
}: {
  rank: number;
  result: CandidateResult;
  unit: DistanceUnit;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="alt-card"
      aria-pressed={active}
      onClick={onClick}
    >
      <p className="m-0 text-[11px] font-bold text-[#4d5c52]">#{rank}</p>
      <p className="m-0 text-sm font-bold">
        {result.candidate.club.shortLabel} · {result.candidate.aim.label}
      </p>
      <p className="m-0 mt-1 text-xs tabular-nums text-[#4d5c52]">
        {result.expectedScore.toFixed(2)} · {pct(result.blowupRate)} ·{" "}
        {formatDistance(result.meanLanding.y, unit)}
      </p>
    </button>
  );
}
