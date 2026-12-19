// Etapa 4: aparições → nós e arestas com peso.
// Saída: data/raw/graph-unlaid.json (sem posições).
import type { Work } from '../lib/types.ts';
import { buildGraph } from './lib/graph.ts';
import { loadConfig, P, readJson, writeJson } from './lib/io.ts';
import type { Normalized } from './lib/types.ts';

export async function run(): Promise<void> {
  const cfg = await loadConfig();
  const works = await readJson<Work[]>(P.works);
  const { appearances, characters } = await readJson<Normalized>(P.normalized);
  const g = buildGraph(works, appearances, characters, cfg.graph);
  await writeJson(P.unlaid, g, false);
  const co = g.edges.filter((e) => e.kind === 'co').length;
  console.log(`4 · grafo: ${g.characters.length} personagens, ${co} arestas de coaparição, ${g.edges.length - co} de variante`);
}

if (import.meta.main) await run();
