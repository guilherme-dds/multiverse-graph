// Etapa 5: posições pré-calculadas com ForceAtlas2.
// Saída: data/graph.json — o arquivo que o site carrega.
import { stat } from 'node:fs/promises';
import type { GraphFile } from '../lib/types.ts';
import { layoutGraph } from './lib/graph.ts';
import { loadConfig, P, readJson, writeJson } from './lib/io.ts';

export async function run(): Promise<void> {
  const cfg = await loadConfig();
  const g = await readJson<GraphFile>(P.unlaid);
  const laid = layoutGraph(g, cfg.layout);
  await writeJson(P.graph, laid, false);
  const kb = Math.round((await stat(P.graph)).size / 1024);
  console.log(`5 · layout: data/graph.json (${kb} KB)`);
}

if (import.meta.main) await run();
