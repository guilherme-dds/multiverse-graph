'use client';

import Image from 'next/image';
import { useState } from 'react';
import { coStars, type GraphIndex, mostConnected, tmdbImage, variantsOf, worksOf } from '@/lib/queries';

const INITIAL_ROWS = 12;

type Props = {
  ix: GraphIndex;
  id: string | null;
  minWeight: number;
  onSelect: (id: string | null) => void;
};

export default function CharacterPanel(props: Props) {
  // key: a lista volta a ficar recolhida ao trocar de personagem
  return props.id ? <Selected key={props.id} {...props} id={props.id} /> : <Intro {...props} />;
}

function Label({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 px-2 font-mono text-[11px] tracking-wider text-quiet uppercase">{children}</h3>;
}

function Intro({ ix, onSelect }: Props) {
  const top = mostConnected(ix, 8);
  const max = top[0]?.degree ?? 1;
  return (
    <div className="flex flex-col gap-6 p-5">
      <div className="px-2">
        <h2 className="text-xl font-semibold tracking-tight">Escolha um personagem</h2>
        <p className="mt-2 text-sm leading-relaxed text-dim">
          Cada ponto é um personagem dos {ix.data.works.length} filmes do MCU, ligado a quem dividiu a tela com ele. Clique num ponto, busque pelo nome
          ou comece pelos mais conectados.
        </p>
      </div>
      <section>
        <Label>Mais conectados</Label>
        <ol className="grid">
          {top.map(({ character, degree }, i) => (
            <li key={character.id}>
              <button
                type="button"
                onClick={() => onSelect(character.id)}
                className="group flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm transition-colors hover:bg-raised"
              >
                <span className="w-4 font-mono text-xs text-quiet">{i + 1}</span>
                <span className="flex-1 truncate text-text">{character.name}</span>
                <span className="h-1 w-16 overflow-hidden rounded-full bg-line">
                  <span className="block h-full rounded-full bg-dim group-hover:bg-accent" style={{ width: `${(degree / max) * 100}%` }} />
                </span>
                <span className="w-8 text-right font-mono text-xs text-dim">{degree}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <p className="px-2 font-mono text-[11px] text-quiet">
        <kbd className="rounded border border-line px-1">/</kbd> busca · <kbd className="rounded border border-line px-1">esc</kbd> limpa a seleção
      </p>
    </div>
  );
}

function Selected({ ix, id, minWeight, onSelect }: Props & { id: string }) {
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const c = ix.byId.get(id);
  if (!c) return null;

  const partners = coStars(ix, id, minWeight);
  const total = coStars(ix, id).length;
  const variants = variantsOf(ix, id);
  const films = worksOf(ix, id);
  const top = partners[0]?.weight ?? 1;
  const rows = showAll ? partners : partners.slice(0, INITIAL_ROWS);
  const photo = tmdbImage(c.image);

  return (
    <div className="flex flex-col gap-6 p-5">
      <div className="flex items-center gap-4 px-2">
        {photo ? (
          <Image
            src={photo}
            alt={c.variants[0] ? `${c.variants[0].actor} como ${c.name}` : c.name}
            width={64}
            height={64}
            className="size-16 shrink-0 rounded-full object-cover object-top ring-1 ring-line"
          />
        ) : (
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-raised text-2xl font-semibold text-dim ring-1 ring-line">{c.name[0]}</div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-semibold tracking-tight">{c.name}</h2>
          {c.variants.length > 0 && (
            <p className="mt-0.5 text-sm text-dim">{c.variants.map((v, i) => (i ? ', ' : '') + v.actor + (c.variants.length > 1 ? ` (${v.works})` : '')).join('')}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          aria-label="Fechar"
          className="grid size-9 shrink-0 place-items-center self-start rounded-lg text-quiet transition-colors hover:bg-raised hover:text-text"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <dl className="grid grid-cols-2 divide-x divide-line rounded-xl border border-line">
        <Stat value={films.length} label={films.length === 1 ? 'filme' : 'filmes'} />
        <Stat value={total} label="parceiros de cena" />
      </dl>

      {variants.length > 0 && (
        <section>
          <Label>{c.variantOf ? 'Outras versões' : 'Variantes do multiverso'}</Label>
          <div className="flex flex-wrap gap-2 px-2">
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelect(v.id)}
                className="rounded-full border border-line px-3 py-1.5 text-sm text-dim transition-colors hover:border-quiet hover:text-text"
              >
                {v.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <Label>Com quem mais contracenou</Label>
        {partners.length === 0 ? (
          <p className="px-2 text-sm text-quiet">Ninguém com esse mínimo de filmes em comum.</p>
        ) : (
          <ol className="grid">
            {rows.map((p) => {
              const expanded = open === p.character.id;
              return (
                <li key={p.character.id} className="rounded-lg transition-colors hover:bg-raised/60">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelect(p.character.id)}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left text-sm"
                    >
                      <span className="flex-1 truncate text-text">{p.character.name}</span>
                      <span className="h-1 w-20 shrink-0 overflow-hidden rounded-full bg-line">
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${(p.weight / top) * 100}%` }} />
                      </span>
                      <span className="w-5 shrink-0 text-right font-mono text-xs text-dim">{p.weight}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : p.character.id)}
                      aria-expanded={expanded}
                      aria-label={`Filmes com ${p.character.name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-lg text-quiet hover:text-text"
                    >
                      <svg viewBox="0 0 24 24" className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                  {expanded && (
                    <ul className="grid gap-1 px-2 pb-3 text-xs text-dim">
                      {p.works.map((w) => (
                        <li key={w.id} className="flex gap-3">
                          <span className="w-9 shrink-0 font-mono text-quiet">{w.year}</span>
                          <span>{w.title}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {partners.length > INITIAL_ROWS && (
          <button
            type="button"
            onClick={() => setShowAll((s) => !s)}
            className="mt-1 min-h-10 w-full rounded-lg text-sm text-dim transition-colors hover:bg-raised hover:text-text"
          >
            {showAll ? 'Mostrar menos' : `Mostrar todos os ${partners.length}`}
          </button>
        )}
      </section>

      <section>
        <Label>Filmes</Label>
        <ol className="grid gap-1.5 px-2 text-sm">
          {films.map((w) => (
            <li key={w.id} className="flex gap-3">
              <span className="w-9 shrink-0 font-mono text-xs leading-5 text-quiet">{w.year}</span>
              <span className="text-dim">{w.title}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse px-4 py-3">
      <dt className="text-xs text-quiet">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}
