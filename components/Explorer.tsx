'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import GraphCanvas from '@/components/graph/GraphCanvas';
import CharacterPanel from '@/components/panel/CharacterPanel';
import { indexGraph } from '@/lib/queries';
import type { GraphFile } from '@/lib/types';

export default function Explorer() {
  const [data, setData] = useState<GraphFile | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const ix = useMemo(() => (data ? indexGraph(data) : null), [data]);

  useEffect(() => {
    fetch('/graph.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setError(true));
  }, []);

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 bg-hero px-4 py-3 text-white">
        <Image src="/logo.svg" alt="" width={36} height={36} priority />
        <h1 className="font-display text-3xl tracking-wide">Grafo do Multiverso</h1>
      </header>

      <main className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,45%)] md:grid-cols-[minmax(0,1fr)_400px] md:grid-rows-1">
        <div className="halftone relative min-h-0 border-b-3 border-ink md:border-r-3 md:border-b-0">
          {data ? (
            <GraphCanvas data={data} selected={selected} minWeight={1} onSelect={setSelected} />
          ) : (
            <p className="grid h-full place-items-center text-lg text-muted">
              {error ? 'Não foi possível carregar o grafo.' : 'Carregando o multiverso…'}
            </p>
          )}
        </div>

        <aside className="flex min-h-0 flex-col overflow-y-auto bg-paper" aria-live="polite">
          {ix && <CharacterPanel ix={ix} id={selected} minWeight={1} onSelect={setSelected} />}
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
