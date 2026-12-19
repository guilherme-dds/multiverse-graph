'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import GraphCanvas from '@/components/graph/GraphCanvas';
import CharacterPanel from '@/components/panel/CharacterPanel';
import SearchBox from '@/components/SearchBox';
import WeightFilter from '@/components/WeightFilter';
import { indexGraph } from '@/lib/queries';
import type { GraphFile } from '@/lib/types';

export default function Explorer() {
  const [data, setData] = useState<GraphFile | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [minWeight, setMinWeight] = useState(1);
  const ix = useMemo(() => (data ? indexGraph(data) : null), [data]);
  const maxWeight = useMemo(() => (data ? Math.max(...data.edges.map((e) => e.weight)) : 1), [data]);

  useEffect(() => {
    fetch('/graph.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setError(true));
  }, []);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-hero px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <Image src="/logo.svg" alt="" width={36} height={36} priority />
          <h1 className="font-display text-2xl tracking-wide whitespace-nowrap md:text-3xl">Grafo do Multiverso</h1>
        </div>
        {ix && (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-x-6 gap-y-2 lg:w-auto lg:flex-1">
            <div className="min-w-0 flex-1 basis-60 lg:max-w-md">
              <SearchBox ix={ix} onSelect={setSelected} />
            </div>
            <WeightFilter value={minWeight} max={maxWeight} onChange={setMinWeight} />
          </div>
        )}
      </header>

      <main className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,45%)] md:grid-cols-[minmax(0,1fr)_400px] md:grid-rows-1">
        <div className="halftone relative min-h-0 border-b-3 border-ink md:border-r-3 md:border-b-0">
          {data ? (
            <GraphCanvas data={data} selected={selected} minWeight={minWeight} onSelect={setSelected} />
          ) : (
            <p className="grid h-full place-items-center text-lg text-muted">
              {error ? 'Não foi possível carregar o grafo.' : 'Carregando o multiverso…'}
            </p>
          )}
        </div>

        <aside className="flex min-h-0 flex-col overflow-y-auto bg-paper" aria-live="polite">
          {ix && <CharacterPanel ix={ix} id={selected} minWeight={minWeight} onSelect={setSelected} />}
          <p className="mt-auto px-5 pt-2 pb-4 text-xs text-muted">
            Dados do{' '}
            <a href="https://www.themoviedb.org" className="underline">
              TMDB
            </a>
            . This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </aside>
      </main>
    </div>
  );
}
