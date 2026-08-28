"use client";

interface CompareToggleProps {
  active: boolean;
  onToggle: () => void;
}

export default function CompareToggle({ active, onToggle }: CompareToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className="mt-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors"
      style={
        active
          ? {
              borderColor: "color-mix(in oklab, var(--accent-gold) 45%, var(--border))",
              background: "color-mix(in oklab, var(--accent-gold) 16%, var(--surface))",
              color: "var(--accent-gold)",
            }
          : {
              borderColor: "var(--border)",
              background: "var(--surface)",
              color: "var(--text-secondary)",
            }
      }
    >
      {active ? "Comparing Georgia vs. Alabama" : "Compare: Georgia vs. Alabama"}
    </button>
  );
}
