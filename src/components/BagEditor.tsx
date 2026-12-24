import { blankClub, cloneDefaultBag, type BagProfile, type Club } from "../lib/bag";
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
  const value = convertDistance(metres, unit);
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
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
  function updateClub(id: string, patch: Partial<Club>) {
    onChange({
      clubs: bag.clubs.map((club) => (club.id === id ? { ...club, ...patch } : club)),
    });
  }

  function updateDistance(
    id: string,
    field: keyof Pick<
      Club,
      "carryMetres" | "longitudinalSdMetres" | "lateralSdMetres" | "biasMetres"
    >,
    raw: string,
  ) {
    const metres = parseDisplayDistance(raw, unit);
    if (metres == null) return;
    updateClub(id, { [field]: metres });
  }

  return (
    <section className="rounded-2xl border border-[#d7d0bf] bg-[#fffdf7] p-4 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Bag & dispersion</h2>
          <p className="mt-1 text-sm text-[#4b5a50]">
            Carries and spreads are stored in metres and shown in {unitLabel(unit)}.
            Bias is negative left, positive right.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-full bg-[#1b5c34] px-4 py-2 text-sm font-semibold text-white"
            onClick={() =>
              onChange({
                clubs: [...bag.clubs, blankClub()],
              })
            }
          >
            Add club
          </button>
          <button
            type="button"
            className="rounded-full border border-[#d7d0bf] bg-white px-4 py-2 text-sm font-semibold"
            onClick={() => onChange(cloneDefaultBag())}
          >
            Reset defaults
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {bag.clubs.map((club) => {
          const selected = club.id === selectedClubId;
          return (
            <article
              key={club.id}
              className={`rounded-xl border p-3 ${
                selected
                  ? "border-[#1b5c34] bg-[#f3f8ef]"
                  : "border-[#d7d0bf] bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="text-left text-sm font-semibold"
                  onClick={() => onSelectClub(club.id)}
                >
                  {selected ? "Selected for hole view" : "Use on hole view"}
                </button>
                <button
                  type="button"
                  className="text-sm font-semibold text-[#8d3b32] disabled:opacity-40"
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
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label className="text-xs font-semibold text-[#4b5a50]">
                  Name
                  <input
                    className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                    value={club.name}
                    onChange={(event) =>
                      updateClub(club.id, { name: event.target.value })
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-[#4b5a50]">
                  Label
                  <input
                    className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                    value={club.shortLabel}
                    maxLength={4}
                    onChange={(event) =>
                      updateClub(club.id, { shortLabel: event.target.value })
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-[#4b5a50]">
                  Carry ({unit === "yards" ? "yd" : "m"})
                  <input
                    className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                    inputMode="decimal"
                    value={displayDistance(club.carryMetres, unit)}
                    onChange={(event) =>
                      updateDistance(club.id, "carryMetres", event.target.value)
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-[#4b5a50]">
                  Long SD ({unit === "yards" ? "yd" : "m"})
                  <input
                    className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                    inputMode="decimal"
                    value={displayDistance(club.longitudinalSdMetres, unit)}
                    onChange={(event) =>
                      updateDistance(
                        club.id,
                        "longitudinalSdMetres",
                        event.target.value,
                      )
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-[#4b5a50]">
                  Lateral SD ({unit === "yards" ? "yd" : "m"})
                  <input
                    className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                    inputMode="decimal"
                    value={displayDistance(club.lateralSdMetres, unit)}
                    onChange={(event) =>
                      updateDistance(club.id, "lateralSdMetres", event.target.value)
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-[#4b5a50]">
                  L/R bias ({unit === "yards" ? "yd" : "m"})
                  <input
                    className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                    inputMode="decimal"
                    value={displayDistance(club.biasMetres, unit)}
                    onChange={(event) =>
                      updateDistance(club.id, "biasMetres", event.target.value)
                    }
                  />
                </label>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
