// Pipeline completo: npm run pipeline
// Para refazer só a parte local (sem rede) depois de editar aliases.yml:
//   npm run pipeline:normalize && npm run pipeline:build && npm run pipeline:layout
import { run as discover } from './01-discover.ts';
import { run as credits } from './02-credits.ts';
import { run as normalize } from './03-normalize.ts';
import { run as build } from './04-build-graph.ts';
import { run as layout } from './05-layout.ts';

const t0 = performance.now();
try {
  await discover();
  await credits();
  await normalize();
  await build();
  await layout();
  console.log(`pronto em ${((performance.now() - t0) / 1000).toFixed(1)} s`);
} catch (e) {
  console.error(`\nfalhou: ${(e as Error).message}`);
  process.exitCode = 1;
}
