'use client';

// Desenha o grafo com Sigma.js (WebGL). O grafo e o renderizador são criados
// uma vez; seleção, hover e filtro mudam os reducers e animam as posições.
//
// Visão geral: o layout do ForceAtlas2, com os personagens principais como
// avatares. Com um personagem em foco, os parceiros de cena se reorganizam em
// anéis ao redor dele (vista radial): quanto mais filmes juntos, mais perto.
import Graph from 'graphology';
import { useEffect, useMemo, useRef, useState } from 'react';
import type Sigma from 'sigma';
import type { GraphFile } from '@/lib/types';
import HoverCard, { type HoverInfo } from './HoverCard';

const COLOR = {
  accent: '#f2333f',
  major: '#d4d4d6',
  minor: '#7d7e84',
  single: '#3d3e44',
  dim: '#1a1b1f',
  edge: '#15161a', // opaca: com transparência, milhares de arestas somam até o branco
  label: '#d6d6d6',
};

/** Quantos vizinhos ganham rótulo fixo na vista radial. */
const LABELED_NEIGHBORS = 10;
/** A partir de quantos filmes o personagem vira avatar com foto. */
const AVATAR_MIN_WORKS = 3;
const MOTION = { duration: 750, easing: 'cubicInOut' as const };

type NodeAttrs = {
  x: number;
  y: number;
  size: number;
  label: string;
  color: string;
  type: 'image' | 'circle';
  image?: string;
  maxWeight: number;
};
type EdgeAttrs = { weight: number; kind: 'co' | 'variant'; size: number; color: string };
type Pos = Record<string, { x: number; y: number }>;
type BBox = { x: [number, number]; y: [number, number] };

export type GraphCanvasProps = {
  data: GraphFile;
  selected: string | null;
  minWeight: number;
  onSelect: (id: string | null) => void;
};

export const nodeSize = (works: number) => 2 + Math.sqrt(works) * 3;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function buildGraph(data: GraphFile) {
  const g = new Graph<NodeAttrs, EdgeAttrs>({ type: 'undirected' });
  for (const c of data.characters) {
    const n = c.works.length;
    const avatar = Boolean(c.image) && n >= AVATAR_MIN_WORKS;
    g.addNode(c.id, {
      x: c.x,
      y: c.y,
      size: avatar ? nodeSize(n) + 2 : nodeSize(n),
      label: c.name,
      color: n >= 5 ? COLOR.major : n >= 2 ? COLOR.minor : COLOR.single,
      type: avatar ? 'image' : 'circle',
      image: avatar ? `https://image.tmdb.org/t/p/w185${c.image}` : undefined,
      maxWeight: 0,
    });
  }
  for (const e of data.edges) {
    if (g.hasEdge(e.source, e.target)) continue; // variante que também contracenou: fica a aresta de coaparição
    g.addEdge(e.source, e.target, { weight: e.weight, kind: e.kind, size: 0.3, color: COLOR.edge });
    for (const id of [e.source, e.target]) {
      g.setNodeAttribute(id, 'maxWeight', Math.max(g.getNodeAttribute(id, 'maxWeight'), e.kind === 'variant' ? Infinity : e.weight));
    }
  }
  return g;
}

/** Caixa que envolve o layout original; fica fixa para a câmera não pular durante as animações. */
function bboxOf(pos: Pos): BBox {
  const xs = Object.values(pos).map((p) => p.x);
  const ys = Object.values(pos).map((p) => p.y);
  return { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)] };
}

export type Ring = { r: number; weight: number };

/**
 * Vista radial: o foco no centro e os vizinhos em faixas, uma por número de
 * filmes em comum, da mais forte (dentro) para a mais fraca (fora). Uma faixa
 * que não cabe num anel continua no anel seguinte, mais próximo. Cada nó ocupa
 * o arco do seu diâmetro em pixels mais uma folga, então avatares grandes não
 * se sobrepõem. `scale` converte pixels da tela em unidades do grafo.
 * Devolve as posições e um anel-guia por faixa.
 */
export function radialLayout(
  focus: string,
  neighbors: { id: string; px: number; labeled: boolean; weight: number }[],
  center: { x: number; y: number },
  radius: number,
  scale: number,
): { target: Pos; guides: Ring[] } {
  const GAP = 10;
  const RESERVED = 56; // fresta no topo de cada anel, em pixels, para o rótulo da guia
  const inner = radius * 0.24;
  const bandStep = Math.max(radius * 0.12, 30 * scale);
  const subStep = Math.max(radius * 0.06, 20 * scale);
  const target: Pos = { [focus]: center };

  const rings: { r: number; weight: number; first: boolean; items: { id: string; arc: number }[] }[] = [];
  let used = 0;
  for (const n of neighbors) {
    // quem tem rótulo fixo ganha mais arco, para o nome não encostar no vizinho
    const arc = (n.px * 2 + GAP + (n.labeled ? 48 : 0)) * scale;
    const ring = rings.at(-1);
    const newBand = !ring || ring.weight !== n.weight;
    if (newBand || used + arc > 2 * Math.PI * ring.r - RESERVED * scale) {
      const r = !ring ? inner : ring.r + (newBand ? bandStep : subStep);
      rings.push({ r, weight: n.weight, first: newBand, items: [] });
      used = 0;
    }
    rings.at(-1)!.items.push({ id: n.id, arc });
    used += arc;
  }

  // ajusta os anéis ao raio disponível: comprime se passarem, espalha (até 1,6×) se sobrar espaço
  const last = rings.at(-1)?.r ?? inner;
  const squeeze = last > inner ? Math.min(1.6, (radius - inner) / (last - inner)) : 1;
  const guides: Ring[] = [];
  rings.forEach(({ r, weight, first, items }) => {
    const rr = inner + (r - inner) * squeeze;
    if (first) guides.push({ r: rr, weight });
    // nós espalhados por igual no arco livre do anel (tudo menos a fresta do topo)
    const gap = Math.min(Math.PI / 2, (RESERVED * scale) / rr);
    const span = 2 * Math.PI - gap;
    const needed = items.reduce((t, i) => t + i.arc, 0);
    const extra = Math.max(0, span * rr - needed) / items.length;
    const fit = Math.min(1, (span * rr) / needed);
    let a = -Math.PI / 2 + gap / 2;
    for (const it of items) {
      const da = (it.arc * fit + extra) / rr;
      target[it.id] = { x: center.x + rr * Math.cos(a + da / 2), y: center.y + rr * Math.sin(a + da / 2) };
      a += da;
    }
  });
  return { target, guides };
}

/** Mistura duas cores hex: t = 0 → a, t = 1 → b. */
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, k) => Math.round(v + (pb[k] - v) * t)).join(',')})`;
}

export default function GraphCanvas({ data, selected, minWeight, onSelect }: GraphCanvasProps) {
  const box = useRef<HTMLDivElement>(null);
  const sigma = useRef<Sigma<NodeAttrs, EdgeAttrs> | null>(null);
  const origin = useRef<Pos>({});
  const rings = useRef<{ center: { x: number; y: number }; guides: Ring[] } | null>(null);
  const [guides, setGuides] = useState<{ x: number; y: number; rings: { r: number; weight: number }[] } | null>(null);
  const stopAnim = useRef<() => void>(() => {});
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const view = useRef({
    selected,
    minWeight,
    hovered: null as string | null,
    neighbors: new Map<string, number>(),
    labeled: new Set<string>(),
    topWeight: 1,
  });
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const byId = useMemo(() => new Map(data.characters.map((c) => [c.id, c])), [data]);
  const works = useMemo(() => new Map(data.works.map((w) => [w.id, w])), [data]);
  const edgeOf = useMemo(() => {
    const m = new Map<string, GraphFile['edges'][number]>();
    for (const e of data.edges) if (e.kind === 'co') m.set([e.source, e.target].sort().join('|'), e);
    return m;
  }, [data]);

  // vizinhos visíveis do selecionado, com o peso da ligação, do mais forte ao mais fraco
  const recompute = (g: Graph<NodeAttrs, EdgeAttrs>) => {
    const v = view.current;
    v.neighbors = new Map();
    v.labeled = new Set();
    v.topWeight = 1;
    const focus = v.selected;
    if (!focus || !g.hasNode(focus)) return [] as [string, number][];
    const list: [string, number][] = [];
    g.forEachEdge(focus, (_e, attrs, s, t) => {
      if (attrs.kind === 'co' && attrs.weight < v.minWeight) return;
      const other = s === focus ? t : s;
      const w = attrs.kind === 'variant' ? Infinity : attrs.weight;
      v.neighbors.set(other, w);
      list.push([other, w]);
    });
    list.sort((a, b) => b[1] - a[1] || g.getNodeAttribute(b[0], 'size') - g.getNodeAttribute(a[0], 'size'));
    const labels = (box.current?.clientWidth ?? 1000) < 500 ? 6 : LABELED_NEIGHBORS; // menos nomes em telas estreitas
    list.slice(0, labels).forEach(([id]) => v.labeled.add(id));
    v.topWeight = Math.max(1, ...list.map(([, w]) => (Number.isFinite(w) ? w : 1)));
    return list;
  };

  // move os nós para a vista radial (com foco) ou de volta ao layout original
  const arrange = (renderer: Sigma<NodeAttrs, EdgeAttrs>, list: [string, number][]) => {
    const g = renderer.getGraph();
    const focus = view.current.selected;
    let target = origin.current;
    if (focus && g.hasNode(focus)) {
      // a câmera enquadra a caixa original; a vista radial usa o maior círculo que cabe na tela
      const bbox = bboxOf(origin.current);
      const { width, height } = renderer.getDimensions();
      const pad = 56;
      // o Sigma normaliza pela maior dimensão do layout e a encaixa no menor lado da tela
      const pxPerUnit = (Math.min(width, height) - 2 * pad) / Math.max(bbox.x[1] - bbox.x[0], bbox.y[1] - bbox.y[0]);
      const scale = 1 / pxPerUnit;
      const center = { x: (bbox.x[0] + bbox.x[1]) / 2, y: (bbox.y[0] + bbox.y[1]) / 2 };
      const radius = ((Math.min(width, height) - 2 * pad) / 2) * scale;
      const neighbors = list.map(([id, weight]) => ({ id, weight, px: g.getNodeAttribute(id, 'size'), labeled: view.current.labeled.has(id) }));
      const radial = radialLayout(focus, neighbors, center, radius, scale);
      target = { ...origin.current, ...radial.target };
      rings.current = { center, guides: radial.guides };
    } else {
      rings.current = null;
    }
    stopAnim.current();
    if (reducedMotion()) {
      g.updateEachNodeAttributes((id, a) => ({ ...a, ...target[id] }));
    } else {
      import('sigma/utils').then(({ animateNodes }) => {
        stopAnim.current = animateNodes(g, target, MOTION);
      });
    }
    renderer.getCamera().animatedReset({ duration: MOTION.duration });
  };

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    const g = buildGraph(data);
    origin.current = Object.fromEntries(g.mapNodes((id, a) => [id, { x: a.x, y: a.y }]));

    Promise.all([import('sigma'), import('@sigma/node-image'), import('sigma/utils')]).then(
      ([{ default: SigmaRenderer }, { createNodeImageProgram }, { animateNodes }]) => {
        if (cancelled || !box.current) return;
        const font = getComputedStyle(document.documentElement).getPropertyValue('--font-geist').trim() || 'sans-serif';
        const bbox = bboxOf(origin.current);

        // entrada: os nós partem do centro e se espalham até o layout
        const intro = !reducedMotion() && !view.current.selected;
        if (intro) {
          const cx = (bbox.x[0] + bbox.x[1]) / 2;
          const cy = (bbox.y[0] + bbox.y[1]) / 2;
          g.updateEachNodeAttributes((_id, a) => ({ ...a, x: cx + (a.x - cx) * 0.06, y: cy + (a.y - cy) * 0.06 }));
        }

        // Rótulo com contorno escuro. Na vista radial ele aponta para fora do
        // centro (nós da esquerda escrevem à esquerda) e o foco fica com o nome embaixo.
        // o primeiro render acontece dentro do construtor, antes de `renderer` existir
        let ready: Sigma<NodeAttrs, EdgeAttrs> | null = null;
        const displayed = (id: string | null) => {
          const d = id && ready ? ready.getNodeDisplayData(id) : undefined;
          return d && ready ? ready.framedGraphToViewport({ x: d.x, y: d.y }) : undefined;
        };
        const drawLabel = (
          ctx: CanvasRenderingContext2D,
          d: { x: number; y: number; size: number; label: string | null },
          st: { labelSize: number; labelWeight: string; labelFont: string },
        ) => {
          if (!d.label) return;
          const focus = view.current.selected;
          const fc = displayed(focus);
          const isFocus = fc && Math.abs(fc.x - d.x) < 1 && Math.abs(fc.y - d.y) < 1;
          const hc = displayed(view.current.hovered);
          const isHover = hc && Math.abs(hc.x - d.x) < 1 && Math.abs(hc.y - d.y) < 1;
          // anel de destaque (as fotos ocupam o nó inteiro, então a cor vem por fora)
          if (isFocus || isHover) {
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.size + 3, 0, Math.PI * 2);
            ctx.strokeStyle = COLOR.accent;
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          ctx.font = `${isFocus ? '600' : st.labelWeight} ${isFocus ? st.labelSize + 2 : st.labelSize}px ${st.labelFont}`;
          let x = d.x + d.size + 5;
          let y = d.y + st.labelSize / 3;
          ctx.textAlign = 'left';
          if (isFocus) {
            ctx.textAlign = 'center';
            x = d.x;
            y = d.y + d.size + st.labelSize + 6;
          } else if (fc && d.x < fc.x - 1) {
            ctx.textAlign = 'right';
            x = d.x - d.size - 5;
          }
          ctx.lineJoin = 'round';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#08090a';
          ctx.strokeText(d.label, x, y);
          ctx.fillStyle = isFocus ? '#ffffff' : COLOR.label;
          ctx.fillText(d.label, x, y);
          ctx.textAlign = 'left';
        };

        const renderer: Sigma<NodeAttrs, EdgeAttrs> = new SigmaRenderer<NodeAttrs, EdgeAttrs>(g, box.current, {
          labelFont: font,
          labelSize: 12,
          labelWeight: '500',
          labelColor: { color: COLOR.label },
          labelRenderedSizeThreshold: 14,
          labelDensity: 0.5,
          zIndex: true,
          allowInvalidContainer: true, // o painel pode zerar a largura durante um redimensionamento
          stagePadding: 56,
          minCameraRatio: 0.08,
          maxCameraRatio: 2.5,
          defaultDrawNodeHover: () => {}, // o cartão em HTML faz esse papel
          defaultDrawNodeLabel: drawLabel,
          nodeProgramClasses: {
            image: createNodeImageProgram<NodeAttrs, EdgeAttrs>({
              size: { mode: 'force', value: 128 },
              drawingMode: 'background',
              keepWithinCircle: true,
              padding: 0, // com margem, o plugin recorta a foto num quadrado
              objectFit: 'cover',
              correctCentering: false,
              drawHover: () => {},
              drawLabel,
            }),
          },
          nodeReducer: (node, attrs) => {
            const v = view.current;
            const res: NodeAttrs & Record<string, unknown> = { ...attrs };
            if (attrs.maxWeight < v.minWeight && node !== v.selected) return { ...res, hidden: true };
            const dimmed = { ...res, type: 'circle' as const, color: COLOR.dim, label: '', zIndex: 0 };
            const focus = v.selected;
            if (!focus) {
              if (!v.hovered) return res;
              if (node === v.hovered) return { ...res, color: COLOR.accent, forceLabel: true, zIndex: 3 };
              // prévia no hover: os vizinhos do nó sob o mouse continuam, o resto apaga
              return g.areNeighbors(node, v.hovered) ? { ...res, zIndex: 2 } : dimmed;
            }
            if (node === focus) return { ...res, color: COLOR.accent, size: attrs.size * 1.6, forceLabel: true, zIndex: 3 };
            if (v.neighbors.has(node)) {
              const color = node === v.hovered ? COLOR.accent : attrs.color === COLOR.single ? COLOR.minor : attrs.color;
              return { ...res, color, forceLabel: v.labeled.has(node) || node === v.hovered, zIndex: 2 };
            }
            return { ...dimmed, size: attrs.size * 0.5 };
          },
          edgeReducer: (edge, attrs) => {
            const v = view.current;
            if (attrs.kind === 'co' && attrs.weight < v.minWeight) return { ...attrs, hidden: true };
            const focus = v.selected ?? v.hovered;
            // visão geral: as 4,5 mil ligações de um filme só viravam uma trama de fundo
            if (!focus) return attrs.kind === 'co' && attrs.weight < 2 ? { ...attrs, hidden: true } : attrs;
            if (!g.hasExtremity(edge, focus)) return { ...attrs, hidden: true };
            if (v.selected) {
              // no foco, os anéis já dizem a força: linha só para os principais e o nó sob o mouse
              const other = g.opposite(v.selected, edge);
              if (!v.labeled.has(other) && other !== v.hovered) return { ...attrs, hidden: true };
            }
            if (attrs.kind === 'variant') return { ...attrs, color: COLOR.accent, size: 1.5, zIndex: 1 };
            const t = Math.min(1, attrs.weight / v.topWeight);
            const lit = Boolean(v.selected && v.hovered && g.hasExtremity(edge, v.hovered));
            // ligação forte: mais grossa e mais vermelha; fraca: um fio escuro
            return {
              ...attrs,
              color: lit ? '#ff6b74' : mix('#2a1518', COLOR.accent, v.selected ? t * 0.9 : 0.45),
              size: lit ? 2.5 : v.selected ? 0.4 + t * 2 : 0.6,
              zIndex: lit ? 2 : 1,
            };
          },
        });
        renderer.setCustomBBox(bbox);
        ready = renderer;

        const showCard = (node: string | null) => {
          const d = node ? renderer.getNodeDisplayData(node) : undefined;
          if (!node || !d) return setHover(null);
          const p = renderer.framedGraphToViewport({ x: d.x, y: d.y });
          setHover({ id: node, x: p.x, y: p.y, radius: renderer.scaleSize(d.size) });
        };

        renderer.on('clickNode', ({ node }) => onSelectRef.current(node === view.current.selected ? null : node));
        renderer.on('clickStage', () => onSelectRef.current(null));
        renderer.on('enterNode', ({ node }) => {
          view.current.hovered = node;
          if (box.current) box.current.style.cursor = 'pointer';
          renderer.refresh({ skipIndexation: true });
        });
        renderer.on('leaveNode', () => {
          view.current.hovered = null;
          if (box.current) box.current.style.cursor = '';
          renderer.refresh({ skipIndexation: true });
        });
        // o cartão acompanha o nó durante zoom, arraste e animações
        renderer.on('afterRender', () => {
          showCard(view.current.hovered);
          const rg = rings.current;
          if (!rg || !view.current.selected) return setGuides(null);
          const c = renderer.graphToViewport(rg.center);
          setGuides({
            x: c.x,
            y: c.y,
            rings: rg.guides.map(({ r, weight }) => ({ weight, r: renderer.graphToViewport({ x: rg.center.x + r, y: rg.center.y }).x - c.x })),
          });
        });

        observer = new ResizeObserver(() => renderer.refresh());
        observer.observe(box.current);
        sigma.current = renderer;
        const list = recompute(g);
        if (view.current.selected) arrange(renderer, list);
        else if (intro) stopAnim.current = animateNodes(g, origin.current, { duration: 1400, easing: 'cubicOut' });
      },
    );

    return () => {
      cancelled = true;
      rings.current = null;
      setGuides(null);
      stopAnim.current();
      observer?.disconnect();
      sigma.current?.kill();
      sigma.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // seleção e filtro: recalcula a vizinhança e anima até a nova disposição
  useEffect(() => {
    const v = view.current;
    v.selected = selected;
    v.minWeight = minWeight;
    const renderer = sigma.current;
    if (!renderer) return;
    arrange(renderer, recompute(renderer.getGraph()));
    renderer.refresh({ skipIndexation: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, minWeight]);

  const zoom = (kind: 'in' | 'out' | 'reset') => {
    const cam = sigma.current?.getCamera();
    if (!cam) return;
    if (kind === 'in') cam.animatedZoom({ duration: 250 });
    else if (kind === 'out') cam.animatedUnzoom({ duration: 250 });
    else cam.animatedReset({ duration: 400 });
  };

  // dados do cartão: o personagem e, com um foco, os filmes que os dois dividem
  const c = hover ? byId.get(hover.id) : undefined;
  const pair = hover && selected && selected !== hover.id ? edgeOf.get([selected, hover.id].sort().join('|')) : undefined;
  const shared = pair ? pair.works.flatMap((id) => works.get(id) ?? []) : [];

  return (
    <div className="relative h-full w-full">
      {guides && selected && (
        // anéis-guia da vista radial, atrás do canvas: um por número de filmes em comum
        <svg key={selected ?? ''} className="animate-fade pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          {guides.rings.map(({ r, weight }) => (
            <g key={weight}>
              <circle cx={guides.x} cy={guides.y} r={r} fill="none" stroke="#1e1f24" strokeDasharray="2 5" />
              <text x={guides.x} y={guides.y - r - 6} textAnchor="middle" className="fill-quiet font-mono text-[10px]">
                {Number.isFinite(weight) ? `${weight} ${weight === 1 ? 'filme' : 'filmes'}` : 'variante'}
              </text>
            </g>
          ))}
        </svg>
      )}
      <div ref={box} className="absolute inset-0" aria-label="Grafo de personagens" role="img" />
      {hover && c && <HoverCard key={hover.id} info={hover} character={c} with={pair ? byId.get(selected!)?.name : undefined} shared={shared} />}
      <div className="glass absolute right-3 bottom-3 hidden overflow-hidden rounded-xl sm:flex">
        {(
          [
            ['in', '+', 'Aproximar'],
            ['out', '−', 'Afastar'],
            ['reset', '⤢', 'Ver o grafo inteiro'],
          ] as const
        ).map(([kind, icon, label]) => (
          <button
            key={kind}
            type="button"
            onClick={() => zoom(kind)}
            aria-label={label}
            title={label}
            className="grid size-10 place-items-center border-r border-line text-base text-dim transition-colors last:border-r-0 hover:bg-raised hover:text-text"
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}
