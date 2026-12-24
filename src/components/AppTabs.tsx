import { BagIcon, CardIcon, PlayIcon, WindIcon } from "./icons";

export type AppTab = "play" | "bag" | "wind" | "card";

interface AppTabsProps {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
  variant?: "bottom" | "desktop";
}

const TABS: Array<{
  id: AppTab;
  label: string;
  icon: typeof PlayIcon;
}> = [
  { id: "play", label: "Play", icon: PlayIcon },
  { id: "bag", label: "Bag", icon: BagIcon },
  { id: "wind", label: "Wind", icon: WindIcon },
  { id: "card", label: "Card", icon: CardIcon },
];

export function AppTabs({ tab, onChange, variant = "bottom" }: AppTabsProps) {
  if (variant === "desktop") {
    return (
      <div className="desktop-tabs" role="tablist" aria-label="Caddie Script panels">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <nav className="bottom-nav" role="tablist" aria-label="Caddie Script panels">
      {TABS.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className="nav-btn"
            onClick={() => onChange(item.id)}
          >
            <Icon />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
