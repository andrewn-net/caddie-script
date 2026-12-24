import { useState } from "react";
import {
  blankClub,
  cloneDefaultBag,
  setClubCarry,
  setClubTotal,
  type BagProfile,
  type Club,
} from "../lib/bag";
import { clubDistanceDisplay } from "../lib/export";
import {
  convertDistance,
  unitLabel,
  yardsToMetres,
  type DistanceUnit,
} from "../lib/units";

interface BagEditorProps {
  bag: BagProfile;
  unit: DistanceUnit;
  selectedClubId: string | null;
  onChange: (bag: BagProfile) => void;
  onSelectClub: (clubId: string) => void;
}

function displayDistance(metres: number, unit: DistanceUnit): string {
  return String(Math.round(convertDistance(metres, unit)));
}

function parseDisplayDistance(raw: string, unit: DistanceUnit): number | null {
  if (raw.trim() === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  return unit === "yards" ? yardsToMetres(value) : value;
}

export function BagEditor({
  bag,
  unit,
  selectedClubId,
  onChange,
  onSelectClub,
}: BagEditorProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function updateClub(id: string, patch: Partial<Club> | Club) {
    onChange({
      clubs: bag.clubs.map((club) =>
        club.id === id ? { ...club, ...patch } : club,
      ),
    });
  }

  function updateSpread(
    id: string,
    field: keyof Pick<
      Club,
      "longitudinalSdMetres" | "lateralSdMetres" | "biasMetres"
    >,
    raw: string,
  ) {
    const metres = parseDisplayDistance(raw, unit);
    if (metres == null) return;
    updateClub(id, { [field]: metres });
  }

  return (
    <section className="panel-card">
      <div className="bag-header">
        <h2>Bag</h2>
        <div className="bag-actions">
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              const next = blankClub();
              onChange({ clubs: [...bag.clubs, next] });
              setExpandedId(next.id);
            }}
          >
            Add club
          </button>
          <button
            type="button"
            className="ghost-btn"
            onClick={() => onChange(cloneDefaultBag())}
          >
            Reset defaults
          </button>
        </div>
      </div>
      <p className="helper-note">
        Distances shown in {unitLabel(unit)}. Tap a club to edit carry, total, or
        both. A muted est. value is auto-filled from the rollout table.
      </p>

      <div className="mt-3">
        {bag.clubs.map((club) => {
          const display = clubDistanceDisplay(club, unit);
          const expanded = expandedId === club.id;
          const selected = club.id === selectedClubId;
          return (
            <article key={club.id} className="bag-row">
              <button
                type="button"
                className="w-full text-left"
                onClick={() =>
                  setExpandedId((current) => (current === club.id ? null : club.id))
                }
              >
                <div className="bag-row-top">
                  <p className="m-0 text-sm font-bold">
                    {club.name} · {club.shortLabel}
                    {selected ? " · hole view" : ""}
                  </p>
                  <span className="badge">{display.badge}</span>
                </div>
                <div className="bag-row-meta">
                  <span>
                    {display.carryValue} carry · {display.totalValue}{" "}
                    {display.totalEstimated ? "est." : "total"}
                  </span>
                  <span>
                    ±{displayDistance(club.lateralSdMetres, unit)}{" "}
                    {display.unitSuffix}
                  </span>
                </div>
              </button>

              {expanded ? (
                <div className="bag-editor">
                  <label>
                    Name
                    <input
                      value={club.name}
                      onChange={(event) =>
                        updateClub(club.id, { name: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Label
                    <input
                      value={club.shortLabel}
                      maxLength={4}
                      onChange={(event) =>
                        updateClub(club.id, { shortLabel: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Carry ({display.unitSuffix})
                    {display.carryEstimated ? " · est." : ""}
                    <input
                      inputMode="decimal"
                      value={displayDistance(display.carryMetres, unit)}
                      onChange={(event) =>
                        updateClub(
                          club.id,
                          setClubCarry(
                            club,
                            parseDisplayDistance(event.target.value, unit),
                          ),
                        )
                      }
                    />
                    {!display.carryEstimated ? (
                      <button
                        type="button"
                        className="text-left text-[11px] font-semibold text-[#134e32] underline"
                        onClick={() => updateClub(club.id, setClubCarry(club, null))}
                      >
                        Auto carry
                      </button>
                    ) : null}
                  </label>
                  <label>
                    Total ({display.unitSuffix})
                    {display.totalEstimated ? " · est." : ""}
                    <input
                      inputMode="decimal"
                      value={displayDistance(display.totalMetres, unit)}
                      onChange={(event) =>
                        updateClub(
                          club.id,
                          setClubTotal(
                            club,
                            parseDisplayDistance(event.target.value, unit),
                          ),
                        )
                      }
                    />
                    {!display.totalEstimated ? (
                      <button
                        type="button"
                        className="text-left text-[11px] font-semibold text-[#134e32] underline"
                        onClick={() => updateClub(club.id, setClubTotal(club, null))}
                      >
                        Auto total
                      </button>
                    ) : null}
                  </label>
                  <label>
                    Long SD ({display.unitSuffix})
                    <input
                      inputMode="decimal"
                      value={displayDistance(club.longitudinalSdMetres, unit)}
                      onChange={(event) =>
                        updateSpread(
                          club.id,
                          "longitudinalSdMetres",
                          event.target.value,
                        )
                      }
                    />
                  </label>
                  <label>
                    Lateral SD ({display.unitSuffix})
                    <input
                      inputMode="decimal"
                      value={displayDistance(club.lateralSdMetres, unit)}
                      onChange={(event) =>
                        updateSpread(
                          club.id,
                          "lateralSdMetres",
                          event.target.value,
                        )
                      }
                    />
                  </label>
                  <label>
                    L/R bias ({display.unitSuffix})
                    <input
                      inputMode="decimal"
                      value={displayDistance(club.biasMetres, unit)}
                      onChange={(event) =>
                        updateSpread(club.id, "biasMetres", event.target.value)
                      }
                    />
                  </label>
                  <div className="flex flex-col justify-end gap-2">
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => onSelectClub(club.id)}
                    >
                      {selected ? "Used on hole view" : "Use on hole view"}
                    </button>
                    <button
                      type="button"
                      className="ghost-btn"
                      disabled={bag.clubs.length <= 1}
                      onClick={() =>
                        onChange({
                          clubs: bag.clubs.filter((item) => item.id !== club.id),
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                  {display.warning ? (
                    <p className="warning col-span-2">{display.warning}</p>
                  ) : (
                    <p className="muted col-span-2">
                      Physics uses carry {display.carryValue} {display.unitSuffix}
                      {display.carryEstimated ? " (estimated from total)" : ""}.
                    </p>
                  )}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
