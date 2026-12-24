import type { DistanceUnit } from "../lib/units";

interface UnitToggleProps {
  unit: DistanceUnit;
  onChange: (unit: DistanceUnit) => void;
}

export function UnitToggle({ unit, onChange }: UnitToggleProps) {
  return (
    <div
      className="inline-flex rounded-full border border-[#d7d0bf] bg-white p-1"
      role="group"
      aria-label="Distance units"
    >
      {(["metres", "yards"] as const).map((value) => (
        <button
          key={value}
          type="button"
          className={`rounded-full px-3 py-1 text-sm font-semibold ${
            unit === value ? "bg-[#1b5c34] text-white" : "text-[#1c2b22]"
          }`}
          aria-pressed={unit === value}
          onClick={() => onChange(value)}
        >
          {value === "metres" ? "Metres" : "Yards"}
        </button>
      ))}
    </div>
  );
}
