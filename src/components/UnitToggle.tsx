import type { DistanceUnit } from "../lib/units";

interface UnitToggleProps {
  unit: DistanceUnit;
  onChange: (unit: DistanceUnit) => void;
}

export function UnitToggle({ unit, onChange }: UnitToggleProps) {
  return (
    <div className="unit-pill" role="group" aria-label="Distance units">
      {(["metres", "yards"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={unit === value}
          onClick={() => onChange(value)}
        >
          {value === "metres" ? "m" : "yd"}
        </button>
      ))}
    </div>
  );
}
