'use client';

import Image from 'next/image';
import { useState } from 'react';
import { coStars, type GraphIndex, mostConnected, tmdbImage, variantsOf, worksOf } from '@/lib/queries';

const INITIAL_ROWS = 15;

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

function Intro({ ix, onSelect }: Props) {
  const top = mostConnected(ix, 8);
  return (
    <div className="flex flex-col gap-4 p-5">
      <h2 className="font-display text-4xl leading-none text-hero">Escolha um herói</h2>
      <p className="text-muted">
        Cada ponto é um personagem dos {ix.data.works.length} filmes do MCU. Clique em um para ver com quem ele mais contracenou e em quais filmes, ou
        comece pelos mais conectados:
      </p>
      <ol className="grid gap-2">
        {top.map(({ character, degree }) => (
          <li key={character.id}>
            <button
              type="button"
              onClick={() => onSelect(character.id)}
              className="flex min-h-11 w-full items-center justify-between rounded-lg border-2 border-ink bg-paper px-3 py-2 text-left font-cond text-lg font-bold shadow-[3px_3px_0_#141414] transition-transform hover:-translate-y-0.5 hover:bg-gold"
            >
              <span>{character.name}</span>
              <span className="text-sm font-semibold text-muted">{degree} parceiros</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Selected({ ix, id, minWeight, onSelect }: Props & { id: string }) {
  const [showAll, setShowAll] = useState(false);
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
    <div className="flex flex-col gap-5 p-5">
      <div className="flex items-start gap-4">
        {photo ? (
          <Image
            src={photo}
            alt={c.variants[0] ? `${c.variants[0].actor} como ${c.name}` : c.name}
            width={84}
            height={84}
            className="size-21 shrink-0 rounded-full border-3 border-ink object-cover object-top shadow-[3px_3px_0_#141414]"
          />
        ) : (
          <div className="grid size-21 shrink-0 place-items-center rounded-full border-3 border-ink bg-gold font-display text-4xl">{c.name[0]}</div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-4xl leading-none text-hero">{c.name}</h2>
          {c.variants.length > 0 && (
            <p className="mt-1 text-sm text-muted">
              Interpretado por {c.variants.map((v, i) => (i ? ', ' : '') + v.actor + (c.variants.length > 1 ? ` (${v.works})` : '')).join('')}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          aria-label="Fechar"
          className="grid size-11 shrink-0 place-items-center rounded-lg text-2xl text-muted hover:bg-mist hover:text-ink"
        >
          ×
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <Stat value={films.length} label={films.length === 1 ? 'filme' : 'filmes'} />
        <Stat value={total} label="parceiros de cena" />
      </dl>

      {variants.length > 0 && (
        <p className="rounded-lg bg-mist px-3 py-2 text-sm">
          <span className="font-semibold">{c.variantOf ? 'Outras versões: ' : 'Variantes do multiverso: '}</span>
          {variants.map((v, i) => (
            <span key={v.id}>
              {i > 0 && ', '}
              <button type="button" onClick={() => onSelect(v.id)} className="font-semibold text-hero underline">
                {v.name}
              </button>
            </span>
          ))}
        </p>
      )}

      <section>
        <h3 className="mb-3 font-cond text-xl font-bold">Com quem mais contracenou</h3>
        {partners.length === 0 ? (
          <p className="text-muted">Ninguém com esse mínimo de filmes em comum.</p>
        ) : (
          <ol className="grid gap-1">
            {rows.map((p) => (
              <li key={p.character.id}>
                <button
                  type="button"
                  onClick={() => onSelect(p.character.id)}
                  className="block w-full rounded-md px-2 py-2 text-left hover:bg-mist focus-visible:bg-mist"
                >
                  <span className="flex items-baseline justify-between gap-2 font-cond text-lg font-bold">
                    <span>{p.character.name}</span>
                    <span className="shrink-0 text-base">
                      {p.weight} {p.weight === 1 ? 'filme' : 'filmes'}
                    </span>
                  </span>
                  <span className="my-1 block h-2.5 overflow-hidden rounded-full border-2 border-ink bg-mist">
                    <span className="block h-full bg-hero" style={{ width: `${(p.weight / top) * 100}%` }} />
                  </span>
                  <span className="block text-sm leading-snug text-muted">{p.works.map((w) => `${w.title} (${w.year})`).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {partners.length > INITIAL_ROWS && (
          <button
            type="button"
            onClick={() => setShowAll((s) => !s)}
            className="mt-2 min-h-11 w-full rounded-lg border-2 border-ink font-semibold hover:bg-gold"
          >
            {showAll ? 'Mostrar menos' : `Mostrar todos os ${partners.length}`}
          </button>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-cond text-xl font-bold">Filmes</h3>
        <ol className="grid gap-1 text-sm">
          {films.map((w) => (
            <li key={w.id} className="flex gap-3">
              <span className="w-10 shrink-0 font-semibold text-muted">{w.year}</span>
              <span>{w.title}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg border-2 border-ink px-3 py-2">
      <dt className="sr-only">{label}</dt>
      <dd className="font-display text-4xl leading-none">{value}</dd>
      <dd className="text-sm text-muted">{label}</dd>
    </div>
  );
}
