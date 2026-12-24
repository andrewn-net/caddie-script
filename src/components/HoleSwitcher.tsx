import { useEffect, useRef } from "react";

interface HoleSwitcherProps {
  refs: number[];
  activeRef: number;
  onChange: (ref: number) => void;
}

export function HoleSwitcher({ refs, activeRef, onChange }: HoleSwitcherProps) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const activeButton = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const strip = stripRef.current;
    const button = activeButton.current;
    if (!strip || !button) return;
    const left =
      button.offsetLeft - strip.clientWidth / 2 + button.clientWidth / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [activeRef]);

  return (
    <div
      ref={stripRef}
      className="hole-strip"
      role="tablist"
      aria-label="Hole switcher"
    >
      {refs.map((ref) => {
        const active = ref === activeRef;
        return (
          <button
            key={ref}
            ref={active ? activeButton : undefined}
            type="button"
            role="tab"
            aria-selected={active}
            className="hole-pill"
            onClick={() => onChange(ref)}
          >
            H{ref}
          </button>
        );
      })}
    </div>
  );
}
