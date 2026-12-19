// Formato de data/graph.json — o único contrato entre o pipeline e o site.

export type Work = {
  id: number;
  kind: 'movie' | 'tv';
  title: string;
  originalTitle: string;
  date: string; // AAAA-MM-DD
  year: number;
  runtime?: number;
  poster?: string; // caminho TMDB, ex.: "/abc.jpg"
  phase?: number;
};

export type Variant = {
  actorId: number;
  actor: string;
  works: number; // em quantas obras este ator fez o personagem
  image?: string;
};

export type Character = {
  id: string; // 'homem-de-ferro'
  name: string;
  aliases: string[]; // nomes como aparecem nos créditos
  variants: Variant[];
  works: number[]; // ids de Work, em ordem cronológica
  variantOf?: string; // id do personagem "principal" (multiverso)
  image?: string;
  x: number;
  y: number;
};

export type Edge = {
  source: string;
  target: string;
  weight: number; // obras em comum
  score: number; // peso ajustado por destaque no elenco (cameos valem menos)
  works: number[];
  kind: 'co' | 'variant';
};

export type GraphFile = {
  generatedAt: string;
  source: string;
  works: Work[];
  characters: Character[];
  edges: Edge[];
};
