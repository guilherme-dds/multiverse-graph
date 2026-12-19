// Transforma o campo de texto livre `character` dos créditos do TMDB em ids
// de personagem estáveis.
//
// Regras:
// 1. "Tony Stark / Iron Man (voice)" → partes ["Tony Stark", "Iron Man"].
// 2. Partes genéricas ("Reporter #2", "Himself", "SHIELD Agent") são descartadas.
// 3. Se alguma parte é alias configurado em aliases.yml, o crédito vai para
//    esse personagem. Partes não configuradas desse crédito NÃO são unidas a
//    ele (evita que "Talos / Nick Fury" funda Talos com Fury).
// 4. Créditos só com partes não configuradas são agrupados por união: nomes
//    que aparecem juntos num mesmo crédito viram o mesmo personagem.
// 5. actorOverrides forçam um ator para um id (variantes do multiverso).
import type { Appearance, CastEntry, CharMeta, Normalized } from './types.ts';

export type AliasConfig = {
  characters: Record<string, { name: string; aliases?: string[]; variantOf?: string }>;
  actorOverrides?: { actor: string; character?: string; to: string }[];
  ignore?: string[];
};

export type Review = {
  unconfigured: { id: string; name: string; names: string[]; works: number }[];
  conflicts: { workId: number; actor: string; character: string; ids: string[] }[];
};

const GENERIC = new Set(
  `the a an of at in on and or with from to
  himself herself self themselves narrator voice voices cameo uncredited
  man woman men women boy girl kid kids child children teen teenager baby guy lady gentleman person people
  young old older little elderly female male
  mother father mom dad mum husband wife son daughter brother sister uncle aunt grandma grandpa friend girlfriend boyfriend
  guard guards security reporter reporters journalist news anchor newscaster host commentator announcer
  nurse doctor dr surgeon paramedic medic emt firefighter cop cops police officer detective
  soldier soldiers marine marines army navy pilot copilot sailor trooper
  agent agents operative technician tech scientist scientists researcher engineer analyst
  general colonel col lt lieutenant sergeant sgt captain private commander major admiral corporal
  senator president minister official politician
  waiter waitress bartender driver cab taxi student students teacher tourist tourists pedestrian civilian civilians bystander
  dancer fan fans worker workers employee clerk cashier receptionist assistant secretary attendant vendor cook chef maid butler priest
  crowd member members passenger passengers patron customer shopper jogger mourner mourners
  thug thugs goon goons henchman henchmen mercenary mercenaries prisoner inmate villager citizen citizens hostage hostages scavenger
  shield hydra asgardian asgardians kree skrull wakandan xandarian sakaarian ravager ravagers dora milaje
  nova corps elite cadet recruit einherjar sakaaran kronan
  helicopter bus car truck flight fbi cia nyc new york ny city patrol armed border tribe elder aide apprentice
  congressman congresswoman council councilman lab
  stunt double performer photo archive footage
  a b c d e f g h i j k l m n o p q r s t u v w x y z`.split(/\s+/),
);

// Créditos de bastidor, não de personagem: "On-Set Rocket", "Doom Performance
// Double", "Young Ego Facial Reference", "On Set Reader #1".
const STAGE = /\b(on[\s-]?set|double|stand[\s-]?in|reference|reader|proxy|mo[\s-]?cap|motion capture)\b/i;
// Subordinados no possessivo: "Ross's Aide", "Crossbones' Mercenary".
const POSSESSIVE = /(\w['’]s|s['’])\s+\w/i;

/**
 * Chave de comparação: sem acentos, caixa ou pontuação, e sem um prefixo
 * "The"/"Young"/"Baby"… ("The Vision" = "Vision", "Young Thor" = "Thor").
 */
export function keyOf(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(the|young|younger|teen|teenage|old|older|little|kid|baby) (?=\S)/, '');
}

export const slugify = (s: string) => keyOf(s).replace(/ /g, '-');

/** "Tony Stark / Iron Man (voice)" → ["Tony Stark", "Iron Man"] */
export function splitCharacter(raw: string): string[] {
  return raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/["“”]/g, '')
    .split('/')
    .map((s) => s.replace(/\s+/g, ' ').trim().replace(/^voice of\s+/i, ''))
    .filter(Boolean);
}

/**
 * Verdadeiro para nomes que não são um personagem: só palavras genéricas e
 * números ("Guard #2", "SHIELD Agent"), créditos de bastidor ("On-Set Groot")
 * ou subordinados ("Ross's Aide").
 */
export function isGeneric(name: string, ignore: ReadonlySet<string> = new Set()): boolean {
  const k = keyOf(name);
  if (!k || ignore.has(k)) return true;
  if (STAGE.test(name) || POSSESSIVE.test(name)) return true;
  return k.split(' ').every((w) => GENERIC.has(w) || /^\d+$/.test(w));
}

class UnionFind {
  parent = new Map<string, string>();
  add(x: string) {
    if (!this.parent.has(x)) this.parent.set(x, x);
  }
  find(x: string): string {
    let r = x;
    while (this.parent.get(r) !== r) r = this.parent.get(r)!;
    while (x !== r) {
      const next = this.parent.get(x)!;
      this.parent.set(x, r);
      x = next;
    }
    return r;
  }
  union(a: string, b: string) {
    this.parent.set(this.find(a), this.find(b));
  }
}

const mostFrequent = (counts: Map<string, number>) =>
  [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];

export function resolveCredits(
  credits: Record<number, CastEntry[]>,
  cfg: AliasConfig,
): Normalized & { review: Review } {
  const ignore = new Set((cfg.ignore ?? []).map(keyOf));
  const aliasToId = new Map<string, string>();
  for (const [id, c] of Object.entries(cfg.characters)) {
    for (const a of [...(c.aliases ?? [])]) {
      const k = keyOf(a);
      const prev = aliasToId.get(k);
      if (prev && prev !== id) throw new Error(`aliases.yml: "${a}" está em "${prev}" e em "${id}"`);
      aliasToId.set(k, id);
    }
    if (c.variantOf && !cfg.characters[c.variantOf]) throw new Error(`aliases.yml: variantOf "${c.variantOf}" não existe`);
  }
  const overrides = (cfg.actorOverrides ?? []).map((o) => {
    if (!cfg.characters[o.to]) throw new Error(`aliases.yml: actorOverrides aponta para "${o.to}", que não existe`);
    return { actor: keyOf(o.actor), character: o.character ? keyOf(o.character) : undefined, to: o.to };
  });

  type Pending = { workId: number; cast: CastEntry; names: string[]; keys: string[]; id?: string; forced?: boolean };
  const pending: Pending[] = [];
  const conflicts: Review['conflicts'] = [];
  const uf = new UnionFind();

  for (const [w, cast] of Object.entries(credits)) {
    const workId = Number(w);
    for (const c of cast) {
      // um alias configurado nunca é genérico (ex.: "Agent 13")
      const names = splitCharacter(c.character ?? '').filter((n) => aliasToId.has(keyOf(n)) || !isGeneric(n, ignore));
      if (!names.length) continue;
      const keys = names.map(keyOf);
      const p: Pending = { workId, cast: c, names, keys };
      const actor = keyOf(c.name);
      const ov = overrides.find((o) => o.actor === actor && (!o.character || keys.includes(o.character)));
      if (ov) {
        p.id = ov.to;
        p.forced = true;
      } else {
        const ids = [...new Set(keys.map((k) => aliasToId.get(k)).filter((x): x is string => !!x))];
        if (ids.length) {
          p.id = ids[0];
          if (ids.length > 1) conflicts.push({ workId, actor: c.name, character: c.character ?? '', ids });
        } else {
          keys.forEach((k) => uf.add(k));
          for (let i = 1; i < keys.length; i++) uf.union(keys[0], keys[i]);
        }
      }
      pending.push(p);
    }
  }

  // nomes vistos por personagem configurado e por grupo não configurado
  const namesById = new Map<string, Map<string, number>>();
  const bump = (bucket: string, name: string) => {
    const m = namesById.get(bucket) ?? new Map<string, number>();
    m.set(name, (m.get(name) ?? 0) + 1);
    namesById.set(bucket, m);
  };
  for (const p of pending) {
    if (p.forced) p.names.forEach((n) => bump(p.id!, n));
    else if (p.id) p.names.forEach((n, i) => aliasToId.get(p.keys[i]) === p.id && bump(p.id!, n));
    else p.names.forEach((n) => bump('?' + uf.find(p.keys[0]), n));
  }

  // dá um id legível a cada grupo não configurado
  const used = new Set(Object.keys(cfg.characters));
  const rootToId = new Map<string, string>();
  const idToBucket = new Map<string, string>();
  const display = new Map<string, string>();
  for (const [bucket, counts] of namesById) {
    if (!bucket.startsWith('?')) continue;
    const name = mostFrequent(counts);
    let id = slugify(name) || 'personagem';
    for (let n = 2; used.has(id); n++) id = `${slugify(name)}-${n}`;
    used.add(id);
    rootToId.set(bucket.slice(1), id);
    idToBucket.set(id, bucket);
    display.set(id, name);
  }
  for (const p of pending) if (!p.id) p.id = rootToId.get(uf.find(p.keys[0]))!;

  // aparições: uma por (obra, personagem), mantendo a melhor posição no elenco
  const best = new Map<string, Appearance>();
  for (const p of pending) {
    const k = `${p.workId}|${p.id}`;
    const prev = best.get(k);
    if (prev && prev.order <= p.cast.order) continue;
    best.set(k, {
      workId: p.workId,
      characterId: p.id!,
      actorId: p.cast.id,
      actor: p.cast.name,
      order: p.cast.order,
      profilePath: p.cast.profile_path ?? undefined,
    });
  }
  const appearances = [...best.values()];

  const present = new Set(appearances.map((a) => a.characterId));
  const characters: CharMeta[] = [...present].map((id) => {
    const conf = cfg.characters[id];
    const counts = namesById.get(conf ? id : idToBucket.get(id)!) ?? new Map<string, number>();
    return {
      id,
      name: conf?.name ?? display.get(id) ?? id,
      names: [...counts.keys()].sort(),
      configured: !!conf,
      variantOf: conf?.variantOf,
    };
  });

  const worksOf = new Map<string, Set<number>>();
  for (const a of appearances) {
    if (!worksOf.has(a.characterId)) worksOf.set(a.characterId, new Set());
    worksOf.get(a.characterId)!.add(a.workId);
  }
  const unconfigured = characters
    .filter((c) => !c.configured)
    .map((c) => ({ id: c.id, name: c.name, names: c.names, works: worksOf.get(c.id)!.size }))
    .sort((a, b) => b.works - a.works || a.name.localeCompare(b.name));

  return { appearances, characters, review: { unconfigured, conflicts } };
}
