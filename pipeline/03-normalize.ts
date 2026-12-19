// Etapa 3: créditos → aparições (obra, personagem, ator).
// Saída: data/raw/normalized.json e data/review.md (lista para revisão manual).
import type { Work } from '../lib/types.ts';
import { P, readJson, readYaml, writeJson, writeText } from './lib/io.ts';
import { type AliasConfig, type Review, resolveCredits } from './lib/normalize.ts';
import type { CastEntry } from './lib/types.ts';

export function reviewMarkdown(review: Review, works: Work[], limit = 80): string {
  const title = new Map(works.map((w) => [w.id, `${w.title} (${w.year})`]));
  const lines = [
    '# Revisão da normalização',
    '',
    'Gerado pelo pipeline. Personagens recorrentes daqui provavelmente merecem entrar em `pipeline/aliases.yml`.',
    '',
    `## Grupos sem configuração (${review.unconfigured.length}, mostrando ${Math.min(limit, review.unconfigured.length)})`,
    '',
    '| Obras | Id gerado | Nomes vistos |',
    '| ---: | --- | --- |',
    ...review.unconfigured.slice(0, limit).map((u) => `| ${u.works} | \`${u.id}\` | ${u.names.join(' · ')} |`),
    '',
    `## Conflitos (${review.conflicts.length})`,
    '',
    'Créditos em que mais de um personagem configurado aparece; o primeiro venceu.',
    '',
    ...(review.conflicts.length
      ? ['| Obra | Ator | Crédito | Ids |', '| --- | --- | --- | --- |', ...review.conflicts.map((c) => `| ${title.get(c.workId) ?? c.workId} | ${c.actor} | ${c.character} | ${c.ids.join(', ')} |`)]
      : ['Nenhum.']),
    '',
  ];
  return lines.join('\n');
}

export async function run(): Promise<void> {
  const credits = await readJson<Record<number, CastEntry[]>>(P.credits);
  const works = await readJson<Work[]>(P.works);
  const aliases = await readYaml<AliasConfig>(P.aliases);

  const { appearances, characters, review } = resolveCredits(credits, aliases);
  await writeJson(P.normalized, { appearances, characters });
  await writeText(P.review, reviewMarkdown(review, works));

  const configured = characters.filter((c) => c.configured).length;
  console.log(
    `3 · normalização: ${appearances.length} aparições, ${characters.length} personagens (${configured} configurados), ${review.conflicts.length} conflitos → data/review.md`,
  );
}

if (import.meta.main) await run();
