"use client";

export interface CrosstabQuadrantProps {
  wonBoth: { games: number; winRate: number };
  efficiencyOnly: { games: number; winRate: number };
  explosivenessOnly: { games: number; winRate: number };
  wonNeither: { games: number; winRate: number };
}

function pct(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function nLabel(games: number) {
  return `n = ${games.toLocaleString()}`;
}

/** Hand-authored SVG quadrant diagram: efficiency (y) vs explosiveness (x),
 *  each axis split into "won" / "lost", with the two "only" cells linked by
 *  a dashed diagonal to show they're opposite corners of the same tradeoff. */
export default function CrosstabQuadrant({
  wonBoth,
  efficiencyOnly,
  explosivenessOnly,
  wonNeither,
}: CrosstabQuadrantProps) {
  return (
    <svg
      viewBox="0 0 300 315"
      width="100%"
      style={{ display: "block" }}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Efficiency vs explosiveness quadrant diagram"
    >
      <defs>
        <linearGradient id="quadrantWonBothGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--accent-gold)" />
          <stop offset="100%" stopColor="var(--accent-cyan)" />
        </linearGradient>
      </defs>

      {/* diagonal linking the two "only" quadrants, drawn first so cells sit on top */}
      <line
        x1="91"
        y1="81"
        x2="219"
        y2="209"
        stroke="var(--text-muted)"
        strokeWidth="1.25"
        strokeDasharray="4 4"
      />

      {/* top-left: efficiency won, explosiveness lost */}
      <rect x="30" y="20" width="122" height="122" rx="6" fill="var(--accent-gold)" />
      <text
        x="91"
        y="70"
        fontSize="15"
        fontWeight="700"
        fill="var(--foreground)"
        textAnchor="middle"
      >
        {pct(efficiencyOnly.winRate)}
      </text>
      <text x="91" y="89" fontSize="10.5" fill="var(--foreground)" opacity="0.85" textAnchor="middle">
        Efficiency only
      </text>
      <text x="91" y="103" fontSize="9.5" fill="var(--foreground)" opacity="0.65" textAnchor="middle">
        {nLabel(efficiencyOnly.games)}
      </text>

      {/* top-right: both won */}
      <rect x="158" y="20" width="122" height="122" rx="6" fill="url(#quadrantWonBothGrad)" />
      <text
        x="219"
        y="70"
        fontSize="15"
        fontWeight="700"
        fill="var(--foreground)"
        textAnchor="middle"
      >
        {pct(wonBoth.winRate)}
      </text>
      <text x="219" y="89" fontSize="10.5" fill="var(--foreground)" opacity="0.85" textAnchor="middle">
        Won both
      </text>
      <text x="219" y="103" fontSize="9.5" fill="var(--foreground)" opacity="0.65" textAnchor="middle">
        {nLabel(wonBoth.games)}
      </text>

      {/* bottom-left: won neither */}
      <rect
        x="30"
        y="148"
        width="122"
        height="122"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--text-muted)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <text
        x="91"
        y="198"
        fontSize="15"
        fontWeight="700"
        fill="var(--text-secondary)"
        textAnchor="middle"
      >
        {pct(wonNeither.winRate)}
      </text>
      <text x="91" y="217" fontSize="10.5" fill="var(--text-secondary)" textAnchor="middle">
        Won neither
      </text>
      <text x="91" y="231" fontSize="9.5" fill="var(--text-muted)" textAnchor="middle">
        {nLabel(wonNeither.games)}
      </text>

      {/* bottom-right: explosiveness won, efficiency lost */}
      <rect x="158" y="148" width="122" height="122" rx="6" fill="var(--accent-cyan)" />
      <text
        x="219"
        y="198"
        fontSize="15"
        fontWeight="700"
        fill="var(--foreground)"
        textAnchor="middle"
      >
        {pct(explosivenessOnly.winRate)}
      </text>
      <text x="219" y="217" fontSize="10.5" fill="var(--foreground)" opacity="0.85" textAnchor="middle">
        Explosiveness only
      </text>
      <text x="219" y="231" fontSize="9.5" fill="var(--foreground)" opacity="0.65" textAnchor="middle">
        {nLabel(explosivenessOnly.games)}
      </text>

      {/* diagonal label */}
      <text
        x="155"
        y="150"
        fontSize="9.5"
        fill="var(--text-secondary)"
        textAnchor="middle"
        transform="rotate(38 155 150)"
      >
        opposite corners
      </text>

      {/* axes */}
      <line x1="30" y1="285" x2="280" y2="285" stroke="var(--text-muted)" strokeWidth="1" />
      <path d="M 275 281 L 280 285 L 275 289" fill="none" stroke="var(--text-muted)" strokeWidth="1" />
      <text x="155" y="303" fontSize="10.5" fill="var(--text-muted)" textAnchor="middle">
        Explosiveness (lost &rarr; won)
      </text>

      <line x1="10" y1="270" x2="10" y2="20" stroke="var(--text-muted)" strokeWidth="1" />
      <path d="M 6 25 L 10 20 L 14 25" fill="none" stroke="var(--text-muted)" strokeWidth="1" />
      <text x="10" y="12" fontSize="10.5" fill="var(--text-muted)" textAnchor="middle">
        Efficiency (won &uarr;)
      </text>
    </svg>
  );
}
