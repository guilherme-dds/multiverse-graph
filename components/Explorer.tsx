'use client';

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  const searchRef = useRef<HTMLInputElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const ix = useMemo(() => (data ? indexGraph(data) : null), [data]);
  const maxWeight = useMemo(() => (data ? Math.max(...data.edges.map((e) => e.weight)) : 1), [data]);

  useEffect(() => {
    fetch('/graph.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setError(true));
  }, []);

  // cada personagem novo começa do topo do painel
  useEffect(() => {
    asideRef.current?.scrollTo({ top: 0 });
  }, [selected]);

  // atalhos: "/" abre a busca, Esc limpa a seleção
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea');
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape' && !typing) {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="stage relative h-full overflow-hidden">
      {/* o grafo ocupa a área livre: acima do painel no celular, à esquerda dele no desktop */}
      <div className="absolute inset-x-0 top-16 bottom-[46%] md:right-[404px] md:bottom-0">
        {data ? (
          <GraphCanvas data={data} selected={selected} minWeight={minWeight} onSelect={setSelected} />
        ) : (
          <p className="grid h-full place-items-center text-sm text-quiet">{error ? 'Não foi possível carregar o grafo.' : 'Carregando o multiverso…'}</p>
        )}
        {data && (
          <div className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] overflow-x-auto rounded-xl sm:max-w-[calc(100%-9.5rem)]">
            <WeightFilter value={minWeight} max={maxWeight} onChange={setMinWeight} />
          </div>
        )}
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center gap-2 p-3 md:right-[404px]">
        <div className="glass pointer-events-auto flex h-11 items-center gap-2.5 rounded-xl px-3">
          <Image src="/logo.svg" alt="" width={22} height={22} priority />
          <h1 className="sr-only text-sm font-medium whitespace-nowrap sm:not-sr-only">Grafo do Multiverso</h1>
          {data && <span className="hidden font-mono text-xs text-quiet sm:inline">MCU · {data.works.length} filmes</span>}
        </div>
        {ix && (
          <div className="pointer-events-auto min-w-0 flex-1 sm:max-w-sm">
            <SearchBox ref={searchRef} ix={ix} onSelect={setSelected} />
          </div>
        )}
      </header>

      <aside
        ref={asideRef}
        className="glass absolute inset-x-2 bottom-2 z-10 flex h-[calc(46%-16px)] flex-col overflow-y-auto rounded-2xl md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:h-auto md:w-[388px]"
        aria-live="polite"
      >
        {ix && <CharacterPanel ix={ix} id={selected} minWeight={minWeight} onSelect={setSelected} />}
        <p className="mt-auto px-5 pt-3 pb-4 text-[11px] leading-relaxed text-quiet">
          Dados do{' '}
          <a href="https://www.themoviedb.org" className="underline decoration-line underline-offset-2 hover:text-dim">
            TMDB
          </a>
          . This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </aside>
    </div>
  );
}
