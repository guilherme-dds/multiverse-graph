// Monta nós e arestas a partir das aparições, e calcula o layout.
import { UndirectedGraph } from 'graphology';
import fa2 from 'graphology-layout-forceatlas2';
import type { Character, Edge, GraphFile, Variant, Work } from '../../lib/types.ts';
import type { Appearance, CharMeta } from './types.ts';

// Pacote CommonJS: no Node o import default já é a função; os tipos dizem `.default`.
const forceAtlas2 = fa2 as unknown as typeof fa2.default;

export type BuildOptions = { minWorks: number; maxOrderSingle: number };

/** Peso de um papel pela posição no elenco: protagonistas 1, coadjuvantes 0,5, pontas 0,25. */
export const roleWeight = (order: number) => (order < 10 ? 1 : order < 25 ? 0.5 : 0.25);

export function buildGraph(
  works: Work[],
  appearances: Appearance[],
  metas: CharMeta[],
  opts: BuildOptions,
): GraphFile {
  const workIdx = new Map(works.map((w, i) => [w.id, i]));
  const apps = appearances.filter((a) => workIdx.has(a.workId));

  // quem fica no grafo: todo personagem configurado, mais os recorrentes ou de destaque
  const metaById = new Map(metas.map((m) => [m.id, m]));
  const byChar = new Map<string, Appearance[]>();
  for (const a of apps) {
    if (!byChar.has(a.characterId)) byChar.set(a.characterId, []);
    byChar.get(a.characterId)!.push(a);
  }
  const keep = new Set(
    [...byChar]
      .filter(
        ([id, list]) =>
          metaById.get(id)?.configured || list.length >= opts.minWorks || list.some((a) => a.order < opts.maxOrderSingle),
      )
      .map(([id]) => id),
  );

  const characters: Character[] = [...keep].map((id) => {
    const list = byChar.get(id)!.sort((a, b) => workIdx.get(a.workId)! - workIdx.get(b.workId)!);
    const variants = new Map<number, Variant>();
    for (const a of list) {
      const v = variants.get(a.actorId) ?? { actorId: a.actorId, actor: a.actor, works: 0 };
      v.works++;
      v.image ??= a.profilePath;
      variants.set(a.actorId, v);
    }
    const vs = [...variants.values()].sort((a, b) => b.works - a.works || a.actor.localeCompare(b.actor));
    const meta = metaById.get(id);
    const name = meta?.name ?? id;
    return {
      id,
      name,
      aliases: (meta?.names ?? []).filter((n) => n !== name),
      variants: vs,
      works: list.map((a) => a.workId),
      ...(meta?.variantOf && keep.has(meta.variantOf) ? { variantOf: meta.variantOf } : {}),
      image: vs.find((v) => v.image)?.image,
      x: 0,
      y: 0,
    };
  });

  // arestas de coaparição
  const perWork = new Map<number, Appearance[]>();
  for (const a of apps) {
    if (!keep.has(a.characterId)) continue;
    if (!perWork.has(a.workId)) perWork.set(a.workId, []);
    perWork.get(a.workId)!.push(a);
  }
  const edges = new Map<string, Edge>();
  for (const w of works) {
    const cast = (perWork.get(w.id) ?? []).sort((a, b) => a.characterId.localeCompare(b.characterId));
    for (let i = 0; i < cast.length; i++) {
      for (let j = i + 1; j < cast.length; j++) {
        const [a, b] = [cast[i], cast[j]];
        const k = `${a.characterId}|${b.characterId}`;
        const e = edges.get(k) ?? { source: a.characterId, target: b.characterId, weight: 0, score: 0, works: [], kind: 'co' as const };
        e.weight++;
        e.score += Math.min(roleWeight(a.order), roleWeight(b.order));
        e.works.push(w.id);
        edges.set(k, e);
      }
    }
  }
  const out = [...edges.values()].map((e) => ({ ...e, score: Math.round(e.score * 100) / 100 }));

  // arestas de variante (multiverso)
  for (const c of characters) {
    if (c.variantOf) out.push({ source: c.id, target: c.variantOf, weight: 0, score: 1, works: [], kind: 'variant' });
  }

  out.sort((a, b) => b.weight - a.weight || a.source.localeCompare(b.source) || a.target.localeCompare(b.target));
  characters.sort((a, b) => b.works.length - a.works.length || a.id.localeCompare(b.id));

  return { generatedAt: new Date().toISOString(), source: 'TMDB', works, characters, edges: out };
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** ForceAtlas2 determinístico; grava x, y (arredondados) em cada personagem. */
export function layoutGraph(g: GraphFile, opts: { iterations: number; seed: number }): GraphFile {
  const rnd = mulberry32(opts.seed);
  const graph = new UndirectedGraph<{ x: number; y: number; size: number }, { weight: number }>();
  for (const c of g.characters) graph.addNode(c.id, { x: rnd() * 1000, y: rnd() * 1000, size: 1 + c.works.length });
  for (const e of g.edges) {
    const w = e.score || 0.1;
    if (graph.hasEdge(e.source, e.target)) graph.updateEdgeAttribute(e.source, e.target, 'weight', (x = 0) => x + w);
    else graph.addEdge(e.source, e.target, { weight: w });
  }
  if (graph.order > 1) {
    const settings = { ...forceAtlas2.inferSettings(graph), adjustSizes: false, edgeWeightInfluence: 1 };
    forceAtlas2.assign(graph, { iterations: opts.iterations, settings, getEdgeWeight: 'weight' });
  }
  const characters = g.characters.map((c) => ({
    ...c,
    x: Math.round(graph.getNodeAttribute(c.id, 'x') * 100) / 100,
    y: Math.round(graph.getNodeAttribute(c.id, 'y') * 100) / 100,
  }));
  return { ...g, characters };
}
