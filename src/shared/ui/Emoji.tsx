/// Un emoji dibujado como ícono (IW1-B / E26): toma su tamaño de `className`, como los íconos del sistema.
/// No habla solo: siempre va acompañado por el nombre visible.
export function Emoji({ emoji, className }: { emoji: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <text x="12" y="12.5" textAnchor="middle" dominantBaseline="central" fontSize="19" fill="currentColor">{emoji}</text>
    </svg>
  );
}
