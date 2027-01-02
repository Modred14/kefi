/** Kefi's face. Its expression follows today's progress. */
export default function Companion({ percent }) {
  const mouth = percent >= 100 ? "M14 27q10 10 20 0" : percent >= 40 ? "M16 29q8 5 16 0" : "M17 30h14";
  return (
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" className="shrink-0 text-accent">
      <rect x="3" y="3" width="42" height="42" rx="16" fill="none" stroke="currentColor" strokeWidth="2.5" />
      {percent >= 100 ? (
        <path d="M13 20q3-4 6 0M29 20q3-4 6 0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      ) : (
        <g fill="currentColor">
          <circle cx="16" cy="19" r="2.5" />
          <circle cx="32" cy="19" r="2.5" />
        </g>
      )}
      <path d={mouth} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
