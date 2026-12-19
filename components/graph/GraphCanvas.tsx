'use client';

// Desenha o grafo com Sigma.js (WebGL). O grafo e o renderizador são criados
// uma vez; seleção, hover e filtro mudam só os reducers, sem recriar nada.
import Graph from 'graphology';
import { useEffect, useRef } from 'react';
import type Sigma from 'sigma';
import type { GraphFile } from '@/lib/types';

const COLOR = {
  hero: '#e3262f',
  gold: '#ffd23f',
  ink: '#141414',
  muted: '#8a847e',
  faded: '#e4dfd9',
  edge: '#e9e4de',
};

/** Quantos vizinhos do personagem em foco ganham rótulo fixo. */
const LABELED_NEIGHBORS = 14;

type NodeAttrs = { x: number; y: number; size: number; label: string; color: string; maxWeight: number };
type EdgeAttrs = { weight: number; kind: 'co' | 'variant'; size: number; color: string };

export type GraphCanvasProps = {
  data: GraphFile;
  selected: string | null;
  minWeight: number;
  onSelect: (id: string | null) => void;
};

export const nodeSize = (works: number) => 2.5 + Math.sqrt(works) * 3.2;

function buildGraph(data: GraphFile) {
  const g = new Graph<NodeAttrs, EdgeAttrs>({ type: 'undirected' });
  for (const c of data.characters) {
    const n = c.works.length;
    g.addNode(c.id, {
      x: c.x,
      y: c.y,
      size: nodeSize(n),
      label: c.name,
      color: n >= 5 ? COLOR.hero : n >= 2 ? COLOR.ink : COLOR.muted,
      maxWeight: 0,
    });
  }
  for (const e of data.edges) {
    if (g.hasEdge(e.source, e.target)) continue; // variante que também contracenou: fica a aresta de coaparição
    g.addEdge(e.source, e.target, { weight: e.weight, kind: e.kind, size: 0.4 + e.weight * 0.2, color: COLOR.edge });
    for (const id of [e.source, e.target]) {
      g.setNodeAttribute(id, 'maxWeight', Math.max(g.getNodeAttribute(id, 'maxWeight'), e.kind === 'variant' ? Infinity : e.weight));
    }
  }
  return g;
}

export default function GraphCanvas({ data, selected, minWeight, onSelect }: GraphCanvasProps) {
  const box = useRef<HTMLDivElement>(null);
  const sigma = useRef<Sigma<NodeAttrs, EdgeAttrs> | null>(null);
  const view = useRef({
    selected,
    minWeight,
    hovered: null as string | null,
    neighbors: new Set<string>(),
    labeled: new Set<string>(),
  });
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // vizinhos visíveis do personagem em foco (selecionado ou sob o mouse)
  const recompute = (g: Graph<NodeAttrs, EdgeAttrs>) => {
    const v = view.current;
    const focus = v.selected ?? v.hovered;
    v.neighbors = new Set();
    v.labeled = new Set();
    if (!focus || !g.hasNode(focus)) return;
    const list: [string, number][] = [];
    g.forEachEdge(focus, (_e, attrs, s, t) => {
      if (attrs.kind === 'co' && attrs.weight < v.minWeight) return;
      const other = s === focus ? t : s;
      v.neighbors.add(other);
      list.push([other, attrs.kind === 'variant' ? Infinity : attrs.weight]);
    });
    list.sort((a, b) => b[1] - a[1]).slice(0, LABELED_NEIGHBORS).forEach(([id]) => v.labeled.add(id));
  };

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    const g = buildGraph(data);

    import('sigma').then(({ default: SigmaRenderer }) => {
      if (cancelled || !box.current) return;
      const font = getComputedStyle(document.documentElement).getPropertyValue('--font-barlow-condensed').trim() || 'sans-serif';

      const renderer = new SigmaRenderer<NodeAttrs, EdgeAttrs>(g, box.current, {
        labelFont: font,
        labelSize: 14,
        labelWeight: '700',
        labelColor: { color: COLOR.ink },
        labelRenderedSizeThreshold: 11,
        labelDensity: 0.6,
        zIndex: true,
        stagePadding: 40,
        minCameraRatio: 0.06,
        maxCameraRatio: 2.5,
        nodeReducer: (node, attrs) => {
          const v = view.current;
          const res: Partial<NodeAttrs> & Record<string, unknown> = { ...attrs };
          if (attrs.maxWeight < v.minWeight && node !== v.selected) return { ...res, hidden: true };
          const focus = v.selected ?? v.hovered;
          if (!focus) return res;
          if (node === focus) return { ...res, color: COLOR.gold, highlighted: true, forceLabel: true, zIndex: 3 };
          if (v.neighbors.has(node)) return { ...res, forceLabel: v.labeled.has(node), zIndex: 2 };
          return { ...res, color: COLOR.faded, label: '', zIndex: 0 };
        },
        edgeReducer: (edge, attrs) => {
          const v = view.current;
          if (attrs.kind === 'co' && attrs.weight < v.minWeight) return { ...attrs, hidden: true };
          const focus = v.selected ?? v.hovered;
          if (!focus) return attrs;
          if (g.hasExtremity(edge, focus)) {
            return { ...attrs, color: COLOR.hero, size: attrs.kind === 'variant' ? 2 : 0.8 + attrs.weight * 0.7, zIndex: 1 };
          }
          return { ...attrs, hidden: true };
        },
      });

      renderer.on('clickNode', ({ node }) => onSelectRef.current(node));
      renderer.on('clickStage', () => onSelectRef.current(null));
      renderer.on('enterNode', ({ node }) => {
        view.current.hovered = node;
        if (box.current) box.current.style.cursor = 'pointer';
        if (!view.current.selected) recompute(g);
        renderer.refresh({ skipIndexation: true });
      });
      renderer.on('leaveNode', () => {
        view.current.hovered = null;
        if (box.current) box.current.style.cursor = '';
        if (!view.current.selected) recompute(g);
        renderer.refresh({ skipIndexation: true });
      });

      observer = new ResizeObserver(() => renderer.refresh());
      observer.observe(box.current);
      sigma.current = renderer;
      recompute(g);
      renderer.refresh({ skipIndexation: true });
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      sigma.current?.kill();
      sigma.current = null;
    };
  }, [data]);

  // seleção e filtro: atualiza os reducers e centraliza a câmera
  useEffect(() => {
    const renderer = sigma.current;
    const changed = view.current.selected !== selected;
    view.current.selected = selected;
    view.current.minWeight = minWeight;
    if (!renderer) return;
    recompute(renderer.getGraph());
    renderer.refresh({ skipIndexation: true });
    if (changed && selected) {
      const pos = renderer.getNodeDisplayData(selected);
      if (pos) renderer.getCamera().animate({ x: pos.x, y: pos.y, ratio: 0.55 }, { duration: 600 });
    }
  }, [selected, minWeight]);

  const zoom = (kind: 'in' | 'out' | 'reset') => {
    const cam = sigma.current?.getCamera();
    if (!cam) return;
    if (kind === 'in') cam.animatedZoom({ duration: 250 });
    else if (kind === 'out') cam.animatedUnzoom({ duration: 250 });
    else cam.animatedReset({ duration: 400 });
  };

  return (
    <div className="relative h-full w-full">
      <div ref={box} className="absolute inset-0" aria-label="Grafo de personagens" role="img" />
      <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-lg border-2 border-ink bg-paper shadow-[3px_3px_0_#141414]">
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
            className="grid size-11 place-items-center border-b-2 border-ink text-xl font-bold last:border-b-0 hover:bg-gold"
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}
