/** Знак GO: буквы на тёмном поле, «О» — глобус с экватором и меридианом */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size * 1.3} height={size} viewBox="0 0 42 32" aria-hidden="true" className="shrink-0">
      <rect width="42" height="32" rx="3" fill="var(--accent)" />
      <g fill="none" stroke="var(--on-accent)" strokeLinecap="square">
        <path d="M17.2 11.2A7 7 0 1 0 18.6 16H13.4" strokeWidth="2.6" />
        <circle cx="29.5" cy="16" r="7" strokeWidth="2.6" />
        <ellipse cx="29.5" cy="16" rx="2.8" ry="7" strokeWidth="1" />
        <path d="M22.5 16h14" strokeWidth="1" />
      </g>
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark size={size} />
      <span className="font-semibold tracking-tight" style={{ fontSize: size * 0.66 }}>
        GeoPhys
      </span>
    </span>
  );
}
