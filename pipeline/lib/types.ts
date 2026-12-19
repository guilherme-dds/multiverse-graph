// Tipos internos do pipeline (não vão para o site).

export type CastEntry = {
  id: number; // pessoa (ator) no TMDB
  name: string;
  character: string | null;
  order: number;
  profile_path: string | null;
};

export type Appearance = {
  workId: number;
  characterId: string;
  actorId: number;
  actor: string;
  order: number;
  profilePath?: string;
};

export type CharMeta = {
  id: string;
  name: string;
  names: string[]; // todos os nomes vistos nos créditos
  configured: boolean;
  variantOf?: string;
};

export type Normalized = {
  appearances: Appearance[];
  characters: CharMeta[];
};
