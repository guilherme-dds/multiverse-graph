// Etapa 2: detalhes + elenco de cada filme numa só chamada
// (/movie/{id}?append_to_response=credits). Filtra por duração mínima.
// Saída: data/raw/works.json e data/raw/credits.json.
import type { Work } from '../lib/types.ts';
import type { Discovered } from './01-discover.ts';
import { loadConfig, P, readJson, writeJson } from './lib/io.ts';
import { mapAll, stats, tmdb } from './lib/tmdb.ts';
import type { CastEntry } from './lib/types.ts';

type MovieDetails = {
  id: number;
  title: string;
  original_title: string;
  release_date: string;
  runtime: number | null;
  poster_path: string | null;
  genres: { id: number }[];
  credits: { cast: CastEntry[] };
};

export async function run(): Promise<void> {
  const cfg = await loadConfig();
  const discovered = await readJson<Discovered[]>(P.discovered);

  const details = await mapAll(
    discovered,
    (d) => tmdb<MovieDetails>(`/movie/${d.id}?language=${cfg.language}&append_to_response=credits`),
    'créditos',
  );

  const works: Work[] = [];
  const credits: Record<number, CastEntry[]> = {};
  const skipped: string[] = [];
  for (const m of details) {
    const forced = cfg.include.includes(m.id);
    if (!forced && (m.runtime ?? 0) < cfg.minRuntime) {
      skipped.push(`${m.title} (${m.runtime ?? '?'} min)`);
      continue;
    }
    if (!forced && m.genres.some((g) => cfg.excludeGenres.includes(g.id))) {
      skipped.push(`${m.title} (gênero excluído)`);
      continue;
    }
    works.push({
      id: m.id,
      kind: 'movie',
      title: m.title,
      originalTitle: m.original_title,
      date: m.release_date,
      year: Number(m.release_date.slice(0, 4)),
      runtime: m.runtime ?? undefined,
      poster: m.poster_path ?? undefined,
    });
    credits[m.id] = m.credits.cast.map(({ id, name, character, order, profile_path }) => ({
      id,
      name,
      character,
      order,
      profile_path,
    }));
  }

  works.sort((a, b) => a.date.localeCompare(b.date));
  await writeJson(P.works, works);
  await writeJson(P.credits, credits);
  const cast = Object.values(credits).reduce((n, c) => n + c.length, 0);
  console.log(`2 · créditos: ${works.length} filmes, ${cast} linhas de elenco (rede ${stats.network}, cache ${stats.cache})`);
  if (skipped.length) console.log(`  descartados: ${skipped.join('; ')}`);
}

if (import.meta.main) await run();
