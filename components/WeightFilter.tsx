'use client';

type Props = { value: number; max: number; onChange: (value: number) => void };

export default function WeightFilter({ value, max, onChange }: Props) {
  return (
    <label htmlFor="min-weight" className="flex shrink-0 items-center gap-3 font-semibold whitespace-nowrap">
      <span>
        Juntos em <span className="inline-block w-4 text-center font-display text-2xl">{value}</span>+ {value === 1 ? 'filme' : 'filmes'}
      </span>
      <input
        id="min-weight"
        type="range"
        min={1}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-11 w-28 accent-gold"
      />
    </label>
  );
}
