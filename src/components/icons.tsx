interface IconProps {
  className?: string;
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function PlayIcon({ className }: IconProps) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 20V5l7 3 7-3v15l-7 3-7-3z" {...stroke} />
      <path d="M12 8v12" {...stroke} />
    </svg>
  );
}

export function BagIcon({ className }: IconProps) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 8h10l1.2 11.2A2 2 0 0 1 16.2 21H7.8a2 2 0 0 1-2-1.8L7 8z" {...stroke} />
      <path d="M9 8V6.5A3 3 0 0 1 12 3.5 3 3 0 0 1 15 6.5V8" {...stroke} />
    </svg>
  );
}

export function WindIcon({ className }: IconProps) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9h10a2.5 2.5 0 1 0-2.2-3.7" {...stroke} />
      <path d="M4 13h13.5a2.5 2.5 0 1 1-2.2 3.7" {...stroke} />
      <path d="M4 17h7" {...stroke} />
    </svg>
  );
}

export function CardIcon({ className }: IconProps) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="3.5" width="14" height="17" rx="2" {...stroke} />
      <path d="M8 8h8M8 12h8M8 16h5" {...stroke} />
    </svg>
  );
}

export function GearIcon({ className }: IconProps) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3" {...stroke} />
      <path
        d="M12 3.5v2.2M12 18.3v2.2M4.9 6.5l1.6 1.6M17.5 15.9l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.9 17.5l1.6-1.6M17.5 8.1l1.6-1.6"
        {...stroke}
      />
    </svg>
  );
}
