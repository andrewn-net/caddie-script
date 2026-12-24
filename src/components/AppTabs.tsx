export type AppTab = "hole" | "bag" | "wind";

interface AppTabsProps {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
}

const TABS: Array<{ id: AppTab; label: string }> = [
  { id: "hole", label: "Hole" },
  { id: "bag", label: "Bag" },
  { id: "wind", label: "Wind" },
];

export function AppTabs({ tab, onChange }: AppTabsProps) {
  return (
    <div
      className="grid grid-cols-3 gap-1 rounded-full border border-[#d7d0bf] bg-white p-1"
      role="tablist"
      aria-label="Caddie Script panels"
    >
      {TABS.map((item) => {
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${
              active ? "bg-[#1b5c34] text-white" : "text-[#1c2b22]"
            }`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
