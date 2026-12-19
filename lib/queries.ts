// Consultas sobre o graph.json usadas pelo site. Funções puras, sem React,
// para serem testadas sem navegador.
import type { Character, Edge, GraphFile, Work } from './types';

export type GraphIndex = {
  data: GraphFile;
  byId: Map<string, Character>;
  works: Map<number, Work>;
  edgesOf: Map<string, Edge[]>;
};

export type CoStar = {
  character: Character;
  weight: number;
  score: number;
  works: Work[];
};

export function indexGraph(data: GraphFile): GraphIndex {
  const edgesOf = new Map<string, Edge[]>();
  for (const e of data.edges) {
    for (const id of [e.source, e.target]) {
      if (!edgesOf.has(id)) edgesOf.set(id, []);
      edgesOf.get(id)!.push(e);
    }
  }
  return {
    data,
    byId: new Map(data.characters.map((c) => [c.id, c])),
    works: new Map(data.works.map((w) => [w.id, w])),
    edgesOf,
  };
}

const byName = (a: Character, b: Character) => a.name.localeCompare(b.name, 'pt-BR');

/** Com quem o personagem contracenou, do mais frequente ao menos. */
export function coStars(ix: GraphIndex, id: string, minWeight = 1): CoStar[] {
  return (ix.edgesOf.get(id) ?? [])
    .filter((e) => e.kind === 'co' && e.weight >= minWeight)
    .map((e) => ({
      character: ix.byId.get(e.source === id ? e.target : e.source)!,
      weight: e.weight,
      score: e.score,
      works: e.works.map((w) => ix.works.get(w)!).filter(Boolean),
    }))
    .sort((a, b) => b.weight - a.weight || b.score - a.score || byName(a.character, b.character));
}

/** Outras versões do mesmo personagem no multiverso (nas duas direções). */
export function variantsOf(ix: GraphIndex, id: string): Character[] {
  const me = ix.byId.get(id);
  if (!me) return [];
  const root = me.variantOf ?? me.id;
  return ix.data.characters.filter((c) => c.id !== id && (c.id === root || c.variantOf === root)).sort(byName);
}

/** Personagens com mais parceiros de cena distintos. */
export function mostConnected(ix: GraphIndex, limit = 8): { character: Character; degree: number }[] {
  return ix.data.characters
    .map((c) => ({ character: c, degree: (ix.edgesOf.get(c.id) ?? []).filter((e) => e.kind === 'co').length }))
    .sort((a, b) => b.degree - a.degree || byName(a.character, b.character))
    .slice(0, limit);
}

/** Filmes do personagem, em ordem de lançamento. */
export function worksOf(ix: GraphIndex, id: string): Work[] {
  return (ix.byId.get(id)?.works ?? []).map((w) => ix.works.get(w)!).filter(Boolean);
}

export const normalizeText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Busca por nome em português e pelos nomes dos créditos ("Tony Stark",
 * "Iron Man"). Ordem: nome que começa com o termo, nome que contém o termo,
 * alias; empates pelo número de filmes.
 */
export function searchCharacters(ix: GraphIndex, query: string, limit = 8): { character: Character; via?: string }[] {
  const q = normalizeText(query);
  if (!q) return [];
  const hits: { character: Character; rank: number; via?: string }[] = [];
  for (const c of ix.data.characters) {
    const name = normalizeText(c.name);
    if (name.startsWith(q) || name.split(' ').some((w) => w.startsWith(q))) {
      hits.push({ character: c, rank: name.startsWith(q) ? 0 : 1 });
    } else if (name.includes(q)) {
      hits.push({ character: c, rank: 2 });
    } else {
      const alias = c.aliases.find((a) => normalizeText(a).includes(q));
      if (alias) hits.push({ character: c, rank: 3, via: alias });
    }
  }
  return hits
    .sort((a, b) => a.rank - b.rank || b.character.works.length - a.character.works.length || byName(a.character, b.character))
    .slice(0, limit)
    .map(({ character, via }) => ({ character, via }));
}

export const tmdbImage = (path: string | undefined, size: 'w185' | 'w342' = 'w185') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;
