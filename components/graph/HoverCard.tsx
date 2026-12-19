'use client';

// Cartão que aparece sobre o nó sob o mouse: foto, intérprete, filmes e,
// quando há um personagem em foco, os filmes que os dois dividem.
import type { Character, Work } from '@/lib/types';

export type HoverInfo = { id: string; x: number; y: number; radius: number };

type Props = { info: HoverInfo; character: Character; with?: string; shared: Work[] };

const MAX_TITLES = 4;

export default function HoverCard({ info, character: c, with: partner, shared }: Props) {
  const photo = c.image ? `https://image.tmdb.org/t/p/w185${c.image}` : null;
  const actor = c.variants.map((v) => v.actor).join(', ');
  return (
    <div
      className="pointer-events-none absolute z-20 w-64 -translate-x-1/2 -translate-y-full"
      style={{ left: info.x, top: info.y - info.radius - 10 }}
      role="tooltip"
    >
      <div className="glass animate-card overflow-hidden rounded-xl shadow-2xl shadow-black/60">
        <div className="flex items-center gap-3 p-3">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="size-11 shrink-0 rounded-full object-cover object-top ring-1 ring-line" />
          ) : (
            <div className="grid size-11 shrink-0 place-items-center rounded-full bg-raised font-semibold text-dim">{c.name[0]}</div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{c.name}</p>
            {actor && <p className="truncate text-xs text-dim">{actor}</p>}
            <p className="font-mono text-[11px] text-quiet">
              {c.works.length} {c.works.length === 1 ? 'filme' : 'filmes'}
            </p>
          </div>
        </div>
        {partner && shared.length > 0 && (
          <div className="border-t border-line px-3 py-2.5">
            <p className="mb-1.5 text-xs text-dim">
              <span className="font-semibold text-accent">{shared.length}</span> {shared.length === 1 ? 'filme' : 'filmes'} com {partner}
            </p>
            <ul className="grid gap-0.5 text-xs text-quiet">
              {shared.slice(0, MAX_TITLES).map((w) => (
                <li key={w.id} className="flex gap-2">
                  <span className="font-mono">{w.year}</span>
                  <span className="truncate">{w.title}</span>
                </li>
              ))}
              {shared.length > MAX_TITLES && <li>+ {shared.length - MAX_TITLES}</li>}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
