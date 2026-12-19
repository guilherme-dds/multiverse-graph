import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const P = {
  cache: path.join(ROOT, 'data/cache'),
  raw: path.join(ROOT, 'data/raw'),
  discovered: path.join(ROOT, 'data/raw/discovered.json'),
  works: path.join(ROOT, 'data/raw/works.json'),
  credits: path.join(ROOT, 'data/raw/credits.json'),
  normalized: path.join(ROOT, 'data/raw/normalized.json'),
  unlaid: path.join(ROOT, 'data/raw/graph-unlaid.json'),
  review: path.join(ROOT, 'data/review.md'),
  graph: path.join(ROOT, 'data/graph.json'),
  config: path.join(ROOT, 'pipeline/config.yml'),
  aliases: path.join(ROOT, 'pipeline/aliases.yml'),
};

export async function readJson<T>(file: string): Promise<T> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(`Arquivo ausente: ${path.relative(ROOT, file)} — rode a etapa anterior do pipeline.`);
    }
    throw e;
  }
}

export async function writeJson(file: string, data: unknown, pretty = true): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data, null, pretty ? 2 : 0) + '\n');
}

export async function writeText(file: string, text: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
}

export async function readYaml<T>(file: string): Promise<T> {
  return parse(await readFile(file, 'utf8')) as T;
}

export type Config = {
  language: string;
  companies: number[];
  excludeGenres: number[];
  minRuntime: number;
  include: number[];
  exclude: number[];
  graph: { minWorks: number; maxOrderSingle: number };
  layout: { iterations: number; seed: number };
};

export const loadConfig = () => readYaml<Config>(P.config);

/** Data local de hoje (não UTC). */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
