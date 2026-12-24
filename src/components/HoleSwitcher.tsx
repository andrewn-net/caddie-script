interface HoleSwitcherProps {
  refs: number[];
  activeRef: number;
  onChange: (ref: number) => void;
}

export function HoleSwitcher({ refs, activeRef, onChange }: HoleSwitcherProps) {
  return (
    <div
      className="grid grid-cols-9 gap-2 sm:grid-cols-[repeat(18,minmax(0,1fr))]"
      role="tablist"
      aria-label="Hole switcher"
    >
      {refs.map((ref) => {
        const active = ref === activeRef;
        return (
          <button
            key={ref}
            type="button"
            role="tab"
            aria-selected={active}
            className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full border text-sm font-semibold ${
              active
                ? "border-[#1b5c34] bg-[#1b5c34] text-white"
                : "border-[#d7d0bf] bg-white text-[#1c2b22]"
            }`}
            onClick={() => onChange(ref)}
          >
            {ref}
          </button>
        );
      })}
    </div>
  );
}
