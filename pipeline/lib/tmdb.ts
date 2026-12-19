// Cliente mínimo da API v3 do TMDB: autenticação, cache em disco, limite de
// concorrência e novas tentativas em 429/5xx.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { P, ROOT } from './io.ts';

const BASE = 'https://api.themoviedb.org/3';
const MAX_CONCURRENT = 8;
const MAX_TRIES = 5;

try {
  process.loadEnvFile(path.join(ROOT, '.env'));
} catch {
  // sem .env: usa as variáveis do ambiente (ex.: segredo no GitHub Actions)
}

function auth(): { headers: Record<string, string>; param?: [string, string] } {
  const token = process.env.TMDB_READ_TOKEN?.trim();
  const key = process.env.TMDB_API_KEY?.trim();
  if (token) return { headers: { Authorization: `Bearer ${token}` } };
  if (key) return { headers: {}, param: ['api_key', key] };
  throw new Error('Defina TMDB_READ_TOKEN (ou TMDB_API_KEY) no arquivo .env — veja .env.example.');
}

// --- limite de concorrência ---
let active = 0;
const waiting: (() => void)[] = [];
async function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT) {
    active++;
    return;
  }
  await new Promise<void>((r) => waiting.push(r)); // a vaga é repassada por release()
}
function release(): void {
  const next = waiting.shift();
  if (next) next();
  else active--;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cacheFile(route: string): string {
  const slug = route.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '_').slice(0, 80);
  const hash = createHash('sha1').update(route).digest('hex').slice(0, 8);
  return path.join(P.cache, `${slug}_${hash}.json`);
}

type Cached<T> = { fetchedAt: string; data: T };

export const stats = { network: 0, cache: 0 };

/**
 * GET em uma rota da API (ex.: "/movie/1726/credits"). Respostas ficam em
 * data/cache por `maxAgeDays` dias.
 */
export async function tmdb<T>(route: string, opts: { maxAgeDays?: number } = {}): Promise<T> {
  const file = cacheFile(route);
  const maxAge = (opts.maxAgeDays ?? 30) * 86_400_000;
  try {
    const hit = JSON.parse(await readFile(file, 'utf8')) as Cached<T>;
    if (Date.now() - Date.parse(hit.fetchedAt) < maxAge) {
      stats.cache++;
      return hit.data;
    }
  } catch {
    // sem cache ou cache inválido
  }

  const { headers, param } = auth();
  const url = new URL(BASE + route);
  if (param) url.searchParams.set(...param);

  await acquire();
  try {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url, { headers: { accept: 'application/json', ...headers } });
      if (res.ok) {
        const data = (await res.json()) as T;
        stats.network++;
        await mkdir(P.cache, { recursive: true });
        await writeFile(file, JSON.stringify({ fetchedAt: new Date().toISOString(), data } satisfies Cached<T>));
        return data;
      }
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= MAX_TRIES) {
        const body = await res.text().catch(() => '');
        throw new Error(`TMDB ${res.status} em ${route}: ${body.slice(0, 200)}`);
      }
      const after = Number(res.headers.get('retry-after'));
      await sleep(after > 0 ? after * 1000 : 500 * 2 ** attempt);
    }
  } finally {
    release();
  }
}

/** Executa `fn` sobre todos os itens (a concorrência real é limitada em tmdb()). */
export async function mapAll<T, R>(items: T[], fn: (item: T, i: number) => Promise<R>, label = ''): Promise<R[]> {
  let done = 0;
  return Promise.all(
    items.map(async (it, i) => {
      const r = await fn(it, i);
      done++;
      if (label && (done % 10 === 0 || done === items.length)) process.stdout.write(`\r  ${label}: ${done}/${items.length}`);
      if (label && done === items.length) process.stdout.write('\n');
      return r;
    }),
  );
}
