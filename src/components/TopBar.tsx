import { compassLabel, type WindVector } from "../lib/physics";
import type { DistanceUnit } from "../lib/units";
import { GearIcon } from "./icons";
import { UnitToggle } from "./UnitToggle";

interface TopBarProps {
  courseName: string;
  wind: WindVector | null;
  unit: DistanceUnit;
  onUnitChange: (unit: DistanceUnit) => void;
  onWindClick: () => void;
  onSettingsClick: () => void;
}

export function TopBar({
  courseName,
  wind,
  unit,
  onUnitChange,
  onWindClick,
  onSettingsClick,
}: TopBarProps) {
  const windLabel =
    wind && wind.speedKmh >= 1
      ? `${Math.round(wind.speedKmh)} ${compassLabel(wind.directionFromDeg)}`
      : "Calm";

  return (
    <header className="top-bar">
      <p className="top-bar-name">{courseName}</p>
      <button
        type="button"
        className="wind-pill"
        onClick={onWindClick}
        aria-label={`Wind ${windLabel}. Open Wind tab`}
      >
        {windLabel}
      </button>
      <UnitToggle unit={unit} onChange={onUnitChange} />
      <button
        type="button"
        className="icon-btn"
        aria-label="Course and data settings"
        onClick={onSettingsClick}
      >
        <GearIcon />
      </button>
    </header>
  );
}
