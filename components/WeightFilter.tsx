'use client';

// Controle segmentado: mínimo de filmes em comum para uma ligação aparecer.
type Props = { value: number; max: number; onChange: (value: number) => void };

export default function WeightFilter({ value, max, onChange }: Props) {
  const options = Array.from({ length: max }, (_, i) => i + 1);
  return (
    <div role="radiogroup" aria-label="Mínimo de filmes juntos" className="glass flex h-11 items-center gap-1 rounded-xl px-1 sm:pl-3">
      <span className="mr-1 hidden text-xs whitespace-nowrap text-quiet sm:inline">Juntos em</span>
      {options.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === value}
          aria-label={`${n} ou mais filmes`}
          onClick={() => onChange(n)}
          className={`h-8 min-w-8 rounded-lg px-1.5 font-mono text-xs transition-colors ${
            n === value ? 'bg-text text-canvas' : 'text-dim hover:bg-raised hover:text-text'
          }`}
        >
          {n}+
        </button>
      ))}
    </div>
  );
}
