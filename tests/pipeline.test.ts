import { describe, expect, it } from 'vitest';
import type { Work } from '../lib/types.ts';
import { buildGraph, layoutGraph } from '../pipeline/lib/graph.ts';
import { type AliasConfig, isGeneric, keyOf, resolveCredits, splitCharacter } from '../pipeline/lib/normalize.ts';
import type { CastEntry } from '../pipeline/lib/types.ts';

let pid = 0;
const cast = (name: string, character: string, order = 0): CastEntry => ({ id: actorIds[name] ?? (actorIds[name] = ++pid), name, character, order, profile_path: null });
const actorIds: Record<string, number> = {};

const work = (id: number, title: string, year: number): Work => ({ id, kind: 'movie', title, originalTitle: title, date: `${year}-05-01`, year });

const cfg: AliasConfig = {
  characters: {
    'homem-de-ferro': { name: 'Homem de Ferro', aliases: ['Tony Stark', 'Iron Man'] },
    'nick-fury': { name: 'Nick Fury', aliases: ['Nick Fury'] },
    'homem-aranha': { name: 'Homem-Aranha', aliases: ['Peter Parker', 'Spider-Man'] },
    'homem-aranha-raimi': { name: 'Homem-Aranha (Tobey Maguire)', variantOf: 'homem-aranha' },
    'sharon-carter': { name: 'Sharon Carter', aliases: ['Sharon Carter', 'Agent 13'] },
  },
  actorOverrides: [{ actor: 'Tobey Maguire', character: 'Peter Parker', to: 'homem-aranha-raimi' }],
  ignore: ['Stan Lee Cameo'],
};

describe('splitCharacter', () => {
  it('separa por barra e remove parênteses', () => {
    expect(splitCharacter('Tony Stark / Iron Man (voice)')).toEqual(['Tony Stark', 'Iron Man']);
    expect(splitCharacter('Groot (voice) (uncredited)')).toEqual(['Groot']);
    expect(splitCharacter('')).toEqual([]);
  });
});

describe('keyOf', () => {
  it('ignora caixa, acentos e pontuação', () => {
    expect(keyOf("T'Challa")).toBe('t challa');
    expect(keyOf('Lt. Col. James  Rhodes')).toBe('lt col james rhodes');
    expect(keyOf('Visão')).toBe('visao');
  });
  it('ignora um prefixo "The"/"Young"/"Baby"', () => {
    expect(keyOf('The Vision')).toBe('vision');
    expect(keyOf('Young Peter Quill')).toBe('peter quill');
    expect(keyOf('Baby Groot')).toBe('groot');
    expect(keyOf('Young')).toBe('young');
  });
  it('splitCharacter remove "Voice of"', () => {
    expect(splitCharacter('Voice of The Incredible Hulk / Security Guard')).toEqual(['The Incredible Hulk', 'Security Guard']);
  });
});

describe('isGeneric', () => {
  it.each(['Reporter #2', 'Himself', 'SHIELD Agent', 'Security Guard', 'Young Woman', 'Asgardian Soldier 3'])('"%s" é genérico', (n) => {
    expect(isGeneric(n)).toBe(true);
  });
  it.each(['Agent Coulson', 'Captain America', 'Doctor Strange', 'The Collector', 'Ultron'])('"%s" não é genérico', (n) => {
    expect(isGeneric(n)).toBe(false);
  });
  it.each(['On-Set Rocket', 'On Set Groot', 'Doom Performance Double', 'Young Ego Facial Reference', 'Kro On-Set Reader', "Ross's Aide", 'Crossbones’ Mercenary', 'S.H.I.E.L.D. Agent', 'Helicopter Pilot'])(
    'bastidor, possessivo ou genérico: "%s"',
    (n) => expect(isGeneric(n)).toBe(true),
  );
  it.each(["James 'Bucky' Barnes", "General 'Thunderbolt' Ross", "T'Challa", 'Young Thor'])('mantém "%s"', (n) => {
    expect(isGeneric(n)).toBe(false);
  });
  it('respeita a lista ignore', () => {
    expect(isGeneric('Stan Lee Cameo', new Set([keyOf('Stan Lee Cameo')]))).toBe(true);
  });
});

describe('resolveCredits', () => {
  const credits: Record<number, CastEntry[]> = {
    1: [
      cast('Robert Downey Jr.', 'Tony Stark / Iron Man', 0),
      cast('Samuel L. Jackson', 'Nick Fury (uncredited)', 30),
      cast('Clark Gregg', 'Agent Phil Coulson', 8),
      cast('Extra Um', 'Reporter #1', 40),
      cast('Stan Lee', 'Stan Lee Cameo', 50),
    ],
    2: [
      cast('Robert Downey Jr.', 'Iron Man', 0),
      cast('Clark Gregg', 'Phil Coulson / Agent Phil Coulson', 6),
      cast('Ben Mendelsohn', 'Talos / Nick Fury', 12),
      cast('Emily VanCamp', 'Agent 13', 20),
    ],
    3: [
      cast('Tom Holland', 'Peter Parker / Spider-Man', 0),
      cast('Tobey Maguire', 'Peter Parker / Spider-Man', 3),
      cast('Robert Downey Jr.', 'Tony Stark', 40),
      cast('Robert Downey Jr.', 'Tony Stark (archive footage)', 60),
    ],
  };
  const r = resolveCredits(credits, cfg);
  const ids = (w: number) => r.appearances.filter((a) => a.workId === w).map((a) => a.characterId).sort();

  it('junta nomes diferentes do mesmo personagem configurado', () => {
    expect(ids(1)).toContain('homem-de-ferro');
    expect(ids(2)).toContain('homem-de-ferro');
  });

  it('descarta figurantes e a lista ignore', () => {
    expect(ids(1)).toEqual(['agent-phil-coulson', 'homem-de-ferro', 'nick-fury']);
  });

  it('agrupa nomes não configurados que aparecem no mesmo crédito', () => {
    expect(ids(2)).toContain('agent-phil-coulson');
    const coulson = r.characters.find((c) => c.id === 'agent-phil-coulson')!;
    expect(coulson.configured).toBe(false);
    expect(coulson.names).toEqual(['Agent Phil Coulson', 'Phil Coulson']);
  });

  it('não funde parte não configurada com personagem configurado', () => {
    expect(ids(2)).toContain('nick-fury');
    expect(r.characters.some((c) => c.id === 'talos')).toBe(false);
  });

  it('alias configurado vence a regra de genérico', () => {
    expect(ids(2)).toContain('sharon-carter');
  });

  it('actorOverrides separa variantes do multiverso', () => {
    expect(ids(3)).toEqual(['homem-aranha', 'homem-aranha-raimi', 'homem-de-ferro']);
    expect(r.characters.find((c) => c.id === 'homem-aranha-raimi')?.variantOf).toBe('homem-aranha');
  });

  it('mantém uma aparição por obra com a melhor posição no elenco', () => {
    const tony3 = r.appearances.filter((a) => a.workId === 3 && a.characterId === 'homem-de-ferro');
    expect(tony3).toHaveLength(1);
    expect(tony3[0].order).toBe(40);
  });

  it('rejeita alias duplicado entre personagens', () => {
    expect(() => resolveCredits({}, { characters: { a: { name: 'A', aliases: ['X'] }, b: { name: 'B', aliases: ['x'] } } })).toThrow(/"x"/);
  });

  it('no conflito vence o primeiro nome do crédito', () => {
    const c = resolveCredits({ 9: [cast('Anthony Mackie', 'Sam Wilson / Captain America')] }, {
      characters: { falcao: { name: 'Falcão', aliases: ['Sam Wilson'] }, cap: { name: 'Cap', aliases: ['Captain America'] } },
    });
    expect(c.appearances[0].characterId).toBe('falcao');
  });

  it('não une personagens por créditos de bastidor', () => {
    const c = resolveCredits({ 9: [cast('Sean Gunn', 'Kraglin / On-Set Rocket'), cast('Terry Notary', 'On-Set Groot / Cull Obsidian')] }, { characters: {} });
    expect(c.characters.map((x) => x.id).sort()).toEqual(['cull-obsidian', 'kraglin']);
  });

  it('reporta conflitos entre personagens configurados', () => {
    const c = resolveCredits({ 9: [cast('Alguém', 'Nick Fury / Tony Stark')] }, cfg);
    expect(c.review.conflicts).toHaveLength(1);
    expect(c.review.conflicts[0].ids).toEqual(['nick-fury', 'homem-de-ferro']);
  });
});

describe('buildGraph', () => {
  const works = [work(1, 'Filme A', 2008), work(2, 'Filme B', 2010), work(3, 'Filme C', 2012)];
  const a = (workId: number, characterId: string, order = 0, actorId = 1) => ({ workId, characterId, actorId, actor: `Ator ${actorId}`, order });
  const appearances = [
    a(1, 'tony', 0), a(1, 'pepper', 1, 2), a(1, 'figurante', 40, 9),
    a(2, 'tony', 0), a(2, 'pepper', 1, 2), a(2, 'natasha', 30, 3),
    a(3, 'tony', 0), a(3, 'natasha', 2, 3), a(3, 'spidey-raimi', 3, 4), a(3, 'spidey', 4, 5),
  ];
  const metas = [
    { id: 'tony', name: 'Tony', names: ['Tony Stark', 'Iron Man'], configured: true },
    { id: 'spidey', name: 'Aranha', names: ['Peter Parker'], configured: true },
    { id: 'spidey-raimi', name: 'Aranha (Raimi)', names: ['Peter Parker'], configured: true, variantOf: 'spidey' },
  ];
  const g = buildGraph(works, appearances, metas, { minWorks: 2, maxOrderSingle: 10 });
  const edge = (s: string, t: string) => g.edges.find((e) => (e.source === s && e.target === t) || (e.source === t && e.target === s));

  it('filtra personagens de uma obra só e fora do topo do elenco', () => {
    expect(g.characters.map((c) => c.id).sort()).toEqual(['natasha', 'pepper', 'spidey', 'spidey-raimi', 'tony']);
  });

  it('personagem configurado entra mesmo com uma obra e papel pequeno', () => {
    const g2 = buildGraph(works, [...appearances, a(3, 'spidey-webb', 30, 6)], [...metas, { id: 'spidey-webb', name: 'Webb', names: [], configured: true, variantOf: 'spidey' }], {
      minWorks: 2,
      maxOrderSingle: 10,
    });
    expect(g2.characters.some((c) => c.id === 'spidey-webb')).toBe(true);
    expect(g2.edges.filter((e) => e.kind === 'variant')).toHaveLength(2);
  });

  it('peso conta obras em comum e lista as obras', () => {
    expect(edge('tony', 'pepper')).toMatchObject({ weight: 2, works: [1, 2], kind: 'co' });
    expect(edge('tony', 'natasha')).toMatchObject({ weight: 2, works: [2, 3] });
  });

  it('score reduz papéis menores', () => {
    expect(edge('tony', 'pepper')!.score).toBe(2);
    expect(edge('tony', 'natasha')!.score).toBe(1.25); // 0,25 (ponta no filme B) + 1
  });

  it('cria aresta de variante', () => {
    expect(g.edges.filter((e) => e.kind === 'variant')).toEqual([
      { source: 'spidey-raimi', target: 'spidey', weight: 0, score: 1, works: [], kind: 'variant' },
    ]);
  });

  it('obras do personagem em ordem cronológica e aliases sem o nome exibido', () => {
    const tony = g.characters.find((c) => c.id === 'tony')!;
    expect(tony.works).toEqual([1, 2, 3]);
    expect(tony.aliases).toEqual(['Tony Stark', 'Iron Man']);
    expect(tony.variants).toEqual([{ actorId: 1, actor: 'Ator 1', works: 3, image: undefined }]);
  });

  it('layout é determinístico e soma arestas repetidas', () => {
    const l1 = layoutGraph(g, { iterations: 50, seed: 7 });
    const l2 = layoutGraph(g, { iterations: 50, seed: 7 });
    expect(l1.characters.map((c) => [c.x, c.y])).toEqual(l2.characters.map((c) => [c.x, c.y]));
    expect(l1.characters.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y))).toBe(true);
  });
});
