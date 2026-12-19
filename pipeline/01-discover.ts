// Etapa 1: descobre os filmes das produtoras configuradas.
// Saída: data/raw/discovered.json (ids e títulos; os detalhes vêm na etapa 2).
import { loadConfig, P, today, writeJson } from './lib/io.ts';
import { mapAll, tmdb } from './lib/tmdb.ts';

type DiscoverPage = {
  page: number;
  total_pages: number;
  results: { id: number; title: string; release_date: string }[];
};

export type Discovered = { id: number; title: string; date: string };

export async function run(): Promise<Discovered[]> {
  const cfg = await loadConfig();
  const found = new Map<number, Discovered>();

  for (const company of cfg.companies) {
    const params = (page: number) =>
      new URLSearchParams({
        with_companies: String(company),
        without_genres: cfg.excludeGenres.join('|'),
        'primary_release_date.lte': today(),
        sort_by: 'primary_release_date.asc',
        include_adult: 'false',
        include_video: 'false',
        language: cfg.language,
        page: String(page),
      });
    const first = await tmdb<DiscoverPage>(`/discover/movie?${params(1)}`, { maxAgeDays: 1 });
    const pages = [first];
    const rest = Array.from({ length: Math.min(first.total_pages, 500) - 1 }, (_, i) => i + 2);
    pages.push(...(await mapAll(rest, (p) => tmdb<DiscoverPage>(`/discover/movie?${params(p)}`, { maxAgeDays: 1 }))));
    for (const r of pages.flatMap((p) => p.results)) {
      if (r.release_date) found.set(r.id, { id: r.id, title: r.title, date: r.release_date });
    }
  }

  for (const id of cfg.include) {
    if (found.has(id)) continue;
    const m = await tmdb<{ id: number; title: string; release_date: string }>(`/movie/${id}?language=${cfg.language}`);
    found.set(id, { id, title: m.title, date: m.release_date });
  }
  for (const id of cfg.exclude) found.delete(id);

  const list = [...found.values()].sort((a, b) => a.date.localeCompare(b.date));
  await writeJson(P.discovered, list);
  console.log(`1 · descoberta: ${list.length} filmes`);
  return list;
}

if (import.meta.main) await run();
