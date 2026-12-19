'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import GraphCanvas from '@/components/graph/GraphCanvas';
import type { GraphFile } from '@/lib/types';

export default function Explorer() {
  const [data, setData] = useState<GraphFile | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    fetch('/graph.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setError(true));
  }, []);

  const current = data && selected ? data.characters.find((c) => c.id === selected) : null;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 bg-hero px-4 py-3 text-white">
        <Image src="/logo.svg" alt="" width={36} height={36} priority />
        <h1 className="font-display text-3xl tracking-wide">Grafo do Multiverso</h1>
      </header>

      <main className="halftone relative flex-1">
        {data ? (
          <GraphCanvas data={data} selected={selected} minWeight={1} onSelect={setSelected} />
        ) : (
          <p className="grid h-full place-items-center text-lg text-muted">
            {error ? 'Não foi possível carregar o grafo.' : 'Carregando o multiverso…'}
          </p>
        )}
        {data && (
          <p className="pointer-events-none absolute bottom-3 left-3 rounded-lg border-2 border-ink bg-paper px-3 py-2 font-cond text-lg font-bold shadow-[3px_3px_0_#141414]">
            {current ? `${current.name} · ${current.works.length} filmes` : 'Clique num personagem'}
          </p>
        )}
      </main>
    </div>
  );
}
