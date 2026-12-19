import { describe, expect, it } from 'vitest';
import { coStars, indexGraph, mostConnected, normalizeText, searchCharacters, variantsOf, worksOf } from '../lib/queries';
import type { Character, GraphFile, Work } from '../lib/types';

const work = (id: number, title: string, year: number): Work => ({ id, kind: 'movie', title, originalTitle: title, date: `${year}-05-01`, year });
const char = (id: string, name: string, works: number[], extra: Partial<Character> = {}): Character => ({
  id,
  name,
  aliases: [],
  variants: [],
  works,
  x: 0,
  y: 0,
  ...extra,
});

const data: GraphFile = {
  generatedAt: '2026-12-19T00:00:00.000Z',
  source: 'TMDB',
  works: [work(1, 'Homem de Ferro', 2008), work(2, 'Homem de Ferro 2', 2010), work(3, 'Os Vingadores', 2012)],
  characters: [
    char('homem-de-ferro', 'Homem de Ferro', [1, 2, 3], { aliases: ['Tony Stark', 'Iron Man'] }),
    char('pepper-potts', 'Pepper Potts', [1, 2, 3]),
    char('viuva-negra', 'Viúva Negra', [2, 3], { aliases: ['Natasha Romanoff'] }),
    char('hulk', 'Hulk', [3], { aliases: ['Bruce Banner'] }),
    char('homem-aranha', 'Homem-Aranha', [3]),
    char('homem-aranha-raimi', 'Homem-Aranha (Tobey Maguire)', [3], { variantOf: 'homem-aranha' }),
  ],
  edges: [
    { source: 'homem-de-ferro', target: 'pepper-potts', weight: 3, score: 3, works: [1, 2, 3], kind: 'co' },
    { source: 'homem-de-ferro', target: 'viuva-negra', weight: 2, score: 1.25, works: [2, 3], kind: 'co' },
    { source: 'hulk', target: 'homem-de-ferro', weight: 1, score: 1, works: [3], kind: 'co' },
    { source: 'homem-aranha', target: 'homem-de-ferro', weight: 1, score: 0.25, works: [3], kind: 'co' },
    { source: 'homem-aranha-raimi', target: 'homem-aranha', weight: 0, score: 1, works: [], kind: 'variant' },
  ],
};
const ix = indexGraph(data);

describe('coStars', () => {
  it('ordena por filmes em comum, depois por destaque', () => {
    expect(coStars(ix, 'homem-de-ferro').map((c) => [c.character.id, c.weight])).toEqual([
      ['pepper-potts', 3],
      ['viuva-negra', 2],
      ['hulk', 1],
      ['homem-aranha', 1],
    ]);
  });
  it('resolve os filmes de cada parceria', () => {
    expect(coStars(ix, 'viuva-negra')[0].works.map((w) => w.title)).toEqual(['Homem de Ferro 2', 'Os Vingadores']);
  });
  it('respeita o mínimo de filmes em comum', () => {
    expect(coStars(ix, 'homem-de-ferro', 2).map((c) => c.character.id)).toEqual(['pepper-potts', 'viuva-negra']);
  });
  it('não lista arestas de variante como parceria', () => {
    expect(coStars(ix, 'homem-aranha').map((c) => c.character.id)).toEqual(['homem-de-ferro']);
  });
});

describe('variantsOf', () => {
  it('liga o principal às variantes e vice-versa', () => {
    expect(variantsOf(ix, 'homem-aranha').map((c) => c.id)).toEqual(['homem-aranha-raimi']);
    expect(variantsOf(ix, 'homem-aranha-raimi').map((c) => c.id)).toEqual(['homem-aranha']);
    expect(variantsOf(ix, 'hulk')).toEqual([]);
  });
});

describe('mostConnected e worksOf', () => {
  it('conta parceiros distintos', () => {
    expect(mostConnected(ix, 2).map((m) => [m.character.id, m.degree])).toEqual([
      ['homem-de-ferro', 4],
      ['homem-aranha', 1],
    ]);
  });
  it('lista os filmes em ordem', () => {
    expect(worksOf(ix, 'viuva-negra').map((w) => w.year)).toEqual([2010, 2012]);
  });
});

describe('searchCharacters', () => {
  const ids = (q: string) => searchCharacters(ix, q).map((r) => r.character.id);
  it('ignora acentos e caixa', () => {
    expect(normalizeText('Viúva NEGRA')).toBe('viuva negra');
    expect(ids('viuva')).toEqual(['viuva-negra']);
  });
  it('prioriza nome que começa com o termo e, no empate, quem tem mais filmes', () => {
    expect(ids('homem')).toEqual(['homem-de-ferro', 'homem-aranha', 'homem-aranha-raimi']);
  });
  it('acha pelo nome do crédito e diz qual foi', () => {
    expect(searchCharacters(ix, 'tony')).toEqual([{ character: ix.byId.get('homem-de-ferro'), via: 'Tony Stark' }]);
    expect(ids('banner')).toEqual(['hulk']);
  });
  it('termo vazio não retorna nada', () => {
    expect(ids('  ')).toEqual([]);
  });
});
