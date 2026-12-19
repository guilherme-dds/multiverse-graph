// Serve data/graph.json como arquivo estático gerado no build: o site e o
// pipeline compartilham um único arquivo, sem cópia em public/.
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const dynamic = 'force-static';

export async function GET() {
  const body = await readFile(path.join(process.cwd(), 'data/graph.json'), 'utf8');
  return new Response(body, {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
