<div align="center">

<img src="public/logo.svg" alt="Grafo do Multiverso" width="84" />

# Grafo do Multiverso

**Os heróis do MCU ligados pelos filmes em que aparecem juntos. Clique num personagem e veja com quem ele mais contracenou, e onde.**

[![Node.js 24](https://img.shields.io/badge/Node.js-24-e3262f?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-e3262f?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-e3262f?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React 19](https://img.shields.io/badge/React-19-e3262f?logo=react&logoColor=white)](https://react.dev)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-e3262f?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Sigma.js 3](https://img.shields.io/badge/Sigma.js-3_WebGL-e3262f)](https://www.sigmajs.org)
[![TMDB API](https://img.shields.io/badge/TMDB-API_v3-e3262f?logo=themoviedatabase&logoColor=white)](https://developer.themoviedb.org)
[![Graphology](https://img.shields.io/badge/Graphology-ForceAtlas2-e3262f)](https://graphology.github.io)
[![Vitest](https://img.shields.io/badge/Vitest-58_testes-e3262f?logo=vitest&logoColor=white)](tests)

[Sobre](#sobre) ·
[Funcionalidades](#funcionalidades) ·
[Como funciona](#como-funciona) ·
[Começando](#começando) ·
[Normalização](#normalização-dos-personagens) ·
[O grafo](#o-grafo) ·
[Os dados](#os-dados) ·
[Decisões técnicas](#decisões-técnicas) ·
[Roteiro](#roteiro)

</div>

---

<p align="center">
  <img src="docs/screenshot.jpg" alt="Vista radial do Homem de Ferro: ele no centro e os parceiros de cena em anéis por número de filmes juntos, de 7 a 1, com guias rotuladas e linhas só para os dez principais" width="100%" />
</p>

## Sobre

Quantas vezes o Homem de Ferro dividiu a tela com a Pepper? Quem é o personagem mais conectado do MCU? O **Grafo do Multiverso** responde com um grafo navegável: cada personagem é um nó, e cada filme em que dois deles aparecem juntos fortalece a ligação entre eles.

Os dados vêm dos **créditos de elenco do [TMDB](https://www.themoviedb.org)**. Um pipeline em TypeScript coleta os filmes e transforma o texto livre do campo de personagem (`"Tony Stark / Iron Man (voice)"`) em identidades estáveis, monta o grafo com pesos e pré-calcula o layout. O site só carrega o resultado.

> 🚧 Fases 1 e 2 concluídas: pipeline de dados e grafo clicável. Este README acompanha cada etapa; veja o [roteiro](#roteiro).

## Funcionalidades

| | |
| --- | --- |
| **Grafo em WebGL** | Os 303 personagens e 6 mil ligações desenhados com Sigma.js, com zoom, arrasto e botões de aproximar, afastar e ver tudo. |
| **Avatares** | Personagens de 3 filmes ou mais aparecem com a foto do ator, desenhada direto no WebGL. |
| **Vista radial** | Ao clicar, os parceiros de cena deixam o layout e se reorganizam ao redor do personagem, numa animação, em anéis por número de filmes juntos: 7 no anel de dentro, 1 no de fora, cada um com uma guia rotulada. Só os dez parceiros principais ganham nome e linha; os outros ganham linha ao passar o mouse. Clicar de novo, ou `Esc`, devolve todos às posições originais. |
| **Cartão no hover** | Passar o mouse mostra foto, ator e número de filmes; com um personagem em foco, mostra também os filmes que os dois dividem. |
| **Entrada animada** | Ao abrir, o grafo se expande do centro até o layout. Tudo respeita o `prefers-reduced-motion`. |
| **Painel do personagem** | Foto, intérpretes, número de filmes e de parceiros de cena, e a lista de **com quem mais contracenou**, com barra proporcional. Cada linha abre os filmes da parceria, e clicar no nome navega até o parceiro. |
| **Variantes do multiverso** | O Homem-Aranha de Tom Holland leva às versões de Tobey Maguire e Andrew Garfield, e vice-versa. |
| **Busca** | Por nome em português ou pelo nome dos créditos: "Tony", "Bruce Banner" e "Iron Man" levam ao personagem certo. Ignora acentos e funciona só com o teclado (setas, Enter e Esc). |
| **Filtro de parcerias** | "Juntos em N+ filmes" esconde as ligações fracas e quem fica sem nenhuma. Em 4+, sobra o núcleo dos Vingadores e dos Guardiões. |
| **Atalhos** | `/` abre a busca e `Esc` limpa a seleção. |
| **Celular** | Abaixo de 768 px, o painel vira uma folha na metade de baixo da tela; o zoom fica por pinça. |
| **Ponto de partida** | Sem seleção, o painel sugere os personagens mais conectados: Capitão América (143 parceiros), Thor (141) e Nick Fury (139). |

## Como funciona

O site nunca chama o TMDB em tempo real. O pipeline roda fora do navegador, uma vez por semana, e publica um único arquivo estático. Assim o grafo abre rápido e o token da API nunca chega ao navegador.

```mermaid
flowchart LR
    tmdb{{TMDB API}} -->|cliente com cache| pipe[pipeline<br/>Node + TypeScript]
    pipe --> json[(data/graph.json)]
    json -->|rota estática /graph.json| site[site<br/>Next.js no navegador]
```

| Etapa | Script | O que faz | Saída |
| :-: | --- | --- | --- |
| 1 | [`01-discover.ts`](pipeline/01-discover.ts) | Lista os filmes da Marvel Studios já lançados, sem documentários | `data/raw/discovered.json` |
| 2 | [`02-credits.ts`](pipeline/02-credits.ts) | Busca detalhes e elenco de cada filme numa chamada só e descarta curtas e especiais | `data/raw/works.json`, `data/raw/credits.json` |
| 3 | [`03-normalize.ts`](pipeline/03-normalize.ts) | Transforma o texto de cada crédito em um personagem e gera um relatório para revisão | `data/raw/normalized.json`, `data/review.md` |
| 4 | [`04-build-graph.ts`](pipeline/04-build-graph.ts) | Cria os nós e as arestas, com peso pelo número de filmes em comum | `data/raw/graph-unlaid.json` |
| 5 | [`05-layout.ts`](pipeline/05-layout.ts) | Pré-calcula a posição de cada nó com ForceAtlas2 | **`data/graph.json`** |

## Começando

**Pré-requisitos:** [Node.js](https://nodejs.org) 24 ou mais recente. Para rodar o pipeline, também um token de leitura da API do TMDB, gratuito em [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api).

```bash
git clone https://github.com/guilherme-dds/multiverse-graph.git
cd multiverse-graph
npm install
```

```bash
npm run dev             # http://localhost:3000
```

O `data/graph.json` já vem no repositório, então o site roda sem token. Para gerar os dados de novo a partir do TMDB, preencha o `TMDB_READ_TOKEN` (o `.env` não vai para o repositório):

```bash
cp .env.example .env
npm run pipeline
```

A primeira execução faz cerca de 70 chamadas ao TMDB e leva uns 5 segundos; as seguintes saem do cache em menos de 1 segundo.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Site em modo de desenvolvimento |
| `npm run build` | Build de produção, com as páginas e o `/graph.json` estáticos |
| `npm run pipeline` | Roda as cinco etapas do pipeline em sequência |
| `npm run pipeline:<etapa>` | Roda uma etapa só: `discover`, `credits`, `normalize`, `build` ou `layout` |
| `npm test` | Testes com Vitest |
| `npm run typecheck` | Checagem de tipos com `tsc` |

Depois de editar o `aliases.yml`, basta refazer a parte local, sem rede:

```bash
npm run pipeline:normalize && npm run pipeline:build && npm run pipeline:layout
```

<details>
<summary><b>Testes</b></summary>

<br>

```bash
npm test
```

Os testes não usam rede nem navegador:

- [`tests/pipeline.test.ts`](tests/pipeline.test.ts) (47) roda sobre créditos de exemplo no formato do TMDB e cobre cada regra da normalização da tabela abaixo, os pesos das arestas, o filtro de nós, as arestas de variante e o determinismo do layout;
- [`tests/queries.test.ts`](tests/queries.test.ts) (11) cobre as consultas do site: ordem dos parceiros de cena, filtro por filmes em comum, variantes e busca.

</details>

## Normalização dos personagens

O grafo em si é simples. O trabalho de verdade está em transformar o campo `character` do TMDB, que é **texto livre**, em uma identidade confiável. O mesmo personagem aparece escrito de várias formas, e o mesmo crédito pode citar mais de um.

| Crédito no TMDB | O que acontece | Resultado |
| --- | --- | --- |
| `Tony Stark / Iron Man (voice)` | separa por `/` e remove parênteses | `homem-de-ferro` |
| `Iron Man` em outro filme | o alias leva ao mesmo nó | `homem-de-ferro` |
| `Bruce Banner` (Norton) e `Bruce Banner / Hulk` (Ruffalo) | o nó é o **personagem**, o ator vira variante | `hulk`, com 2 intérpretes |
| `Young Thor`, `Baby Groot`, `The Vision` | ignora o prefixo na comparação | `thor`, `groot`, `visao` |
| `Sam Wilson / Captain America` | dois personagens configurados: **vence o primeiro nome** | `falcao` |
| `Talos / Nick Fury` | parte não configurada **não é fundida** a um personagem configurado | `talos` não vira Fury |
| `Kraglin / On-Set Rocket` | crédito de bastidor (on-set, double, reference) é descartado | `kraglin` |
| `Reporter #2`, `S.H.I.E.L.D. Agent`, `Ross's Aide` | figurantes e subordinados são descartados | — |
| `Peter Parker / Spider-Man` (Tobey Maguire) | regra por ator separa as variantes do multiverso | `homem-aranha-raimi` |

O mapa manual fica em [`aliases.yml`](pipeline/aliases.yml), com **104 personagens** e nomes em português. Quem não está lá ainda entra no grafo: nomes que aparecem juntos num mesmo crédito são agrupados por _union-find_.

**Ciclo de curadoria.** Cada execução gera o `data/review.md`, com os personagens recorrentes ainda sem configuração e os créditos em conflito. Basta acrescentar o que faltar no `aliases.yml` e rodar de novo só as etapas locais, sem rede.

## O grafo

**Quem vira nó.** Todo personagem do `aliases.yml`, mais quem aparece em pelo menos 2 filmes ou foi creditado entre os 10 primeiros de algum. Isso tira do grafo os figurantes de um filme só sem perder ninguém relevante.

**Peso das arestas.** Cada aresta guarda dois números:

- `weight`: quantos filmes os dois personagens têm em comum. É o número que o painel mostra.
- `score`: o mesmo, ponderado pelo destaque no elenco. Protagonistas valem 1, coadjuvantes 0,5 e pontas 0,25, então uma cena pós-créditos não puxa tanto o layout quanto um filme inteiro.

Variantes do multiverso ganham uma aresta própria (`kind: "variant"`) ligando-as ao personagem principal.

**Layout pré-calculado e determinístico.** O ForceAtlas2 roda no pipeline com semente fixa: o site abre com o grafo já organizado, e o mesmo dado gera sempre o mesmo desenho.

<details>
<summary><b>Formato do <code>data/graph.json</code></b></summary>

<br>

O contrato entre o pipeline e o site fica em [`lib/types.ts`](lib/types.ts):

```ts
type GraphFile = {
  generatedAt: string;
  source: string;
  works: Work[];           // filmes: id, título em português, data, pôster
  characters: Character[]; // id, nome, aliases, intérpretes, filmes, x, y
  edges: Edge[];           // source, target, weight, score, works, kind
};
```

</details>

## Os dados

O [`data/graph.json`](data/graph.json) é versionado: é o que o site carrega, e a cada atualização o diff mostra exatamente o que mudou.

| | |
| --- | --- |
| **Filmes** | 39, de _Homem de Ferro_ (2008) a _Vingadores: Doutor Destino_ (2026) |
| **Personagens** | 303 nós, saídos de 2.918 linhas de elenco |
| **Ligações** | 6.098 de coaparição e 2 de variante |
| **Tamanho** | 687 KB |

**Mais filmes:** Nick Fury (12), Capitão América e Thor (11), Homem de Ferro e Hulk (10).

**Mais conectados:** Capitão América contracenou com 143 personagens, Thor com 141 e Nick Fury com 139.

**Duplas mais frequentes, com 7 filmes juntos:** Capitão América e Falcão, Capitão América e Viúva Negra, Homem de Ferro e Pepper Potts, Thor e Loki, Falcão e Soldado Invernal.

## Decisões técnicas

**Cliente do TMDB enxuto, sem SDK.** O [`tmdb.ts`](pipeline/lib/tmdb.ts) usa o `fetch` nativo e faz três coisas: guarda cada resposta em `data/cache/` com validade por rota, limita a 8 requisições simultâneas e repete em `429` e `5xx`, respeitando o `Retry-After`. Rodar o pipeline de novo custa zero chamadas de rede.

**Pipeline sem etapa de build.** O Node 24 executa `.ts` direto (_type stripping_), então os scripts do pipeline rodam com `node arquivo.ts`. Um `tsconfig.json` só, com resolução `bundler`, serve ao pipeline e ao Next.js, e o `tsc` checa os dois.

**Um arquivo de dados só.** O site não tem cópia do `graph.json` em `public/`: a rota [`app/graph.json/route.ts`](app/graph.json/route.ts) lê o `data/graph.json` no build e vira um arquivo estático. O pipeline e o site nunca ficam dessincronizados.

**Seleção sem recriar o grafo.** O grafo do Graphology e o renderizador do Sigma são criados uma vez. Seleção, hover e filtros mudam só os _reducers_, funções que decidem a cor, o tamanho e a visibilidade de cada nó e aresta no próximo quadro. Por isso trocar de personagem é instantâneo mesmo com 6 mil arestas.

**Consultas fora dos componentes.** Tudo o que o painel mostra sai de funções puras em [`lib/queries.ts`](lib/queries.ts) (`coStars`, `variantsOf`, `mostConnected`), testadas sem React. Os componentes só desenham.

**Interface escura e minimalista.** O grafo ocupa a tela inteira e os controles flutuam por cima, como no _graph view_ do [Obsidian](https://obsidian.md/help/plugins/graph). A paleta segue o [Linear](https://linear.app/now/how-we-redesigned-the-linear-ui) e o [Geist](https://vercel.com/geist), da Vercel: fundo quase preto (`#08090a`), três tons de texto (`#ededed`, `#a0a0a0` e um mais apagado), bordas finas e a fonte Geist. Há uma cor de destaque só, o vermelho, reservada para o personagem em foco e suas ligações. As arestas são de um cinza escuro opaco: com transparência, as 6 mil linhas se somavam até virar uma mancha branca.

**Vista radial em vez de destaque.** Destacar a vizinhança no layout original deixava o personagem no meio de um leque de linhas cruzando a tela. A vista radial segue o desenho clássico de redes egocêntricas, com a força da ligação virando distância do centro. O [`radialLayout`](components/graph/GraphCanvas.tsx) cria uma faixa por número de filmes em comum e distribui os vizinhos pelo arco que cada um ocupa na tela (diâmetro em pixels mais folga, espaço extra para quem tem nome e uma fresta no topo para o rótulo da guia). Como os anéis já dizem a força da ligação, as linhas ficam só para os dez principais. As posições são animadas com o `animateNodes` do Sigma, e a câmera fica presa à caixa do layout original (`setCustomBBox`), para não pular durante a transição.

**Menos linhas na visão geral.** Das 6 mil ligações, 4,5 mil são de um filme só e viravam uma trama cinza sobre o fundo. A visão geral desenha só as de 2 filmes ou mais; as demais aparecem ao focar num personagem.

**Configuração em YAML.** Produtoras, filtros e parâmetros do grafo ficam em [`config.yml`](pipeline/config.yml), fora do código.

**A busca do TMDB precisa de curadoria.** Filtrar pela produtora Marvel Studios (id `420`) traz também os _One-Shots_, curtas do Groot, animações de 2007 e filmes da Fox e da Sony. O pipeline descarta tudo abaixo de 60 minutos, e o que sobra fora do MCU fica numa lista de `exclude` comentada no `config.yml`. O resultado são os 39 filmes do MCU, de _Homem de Ferro_ (2008) a _Vingadores: Doutor Destino_ (2026).

## Roteiro

| Fase | Entrega | Status |
| :-: | --- | :-: |
| 1 | **Pipeline de dados**: coleta no TMDB, normalização dos personagens, grafo e layout | ✅ |
| 2 | **Grafo clicável**: canvas WebGL, painel de coadjuvantes, busca e filtro de peso | ✅ |
| 3 | **Páginas e URLs**: uma página por personagem e por filme, estado na URL | próxima |
| 4 | **Multiverso**: séries do Disney+, filmes da Sony e da Fox, variantes e graus de separação | — |

## Estrutura do repositório

```text
multiverse-graph/
├── app/                      # site em Next.js (App Router)
│   └── graph.json/route.ts   # serve data/graph.json como arquivo estático
├── components/
│   ├── Explorer.tsx          # carrega o grafo e guarda a seleção
│   ├── SearchBox.tsx         # busca acessível (combobox)
│   ├── WeightFilter.tsx      # mínimo de filmes em comum
│   ├── graph/GraphCanvas.tsx # Sigma.js: avatares, vista radial, animações e zoom
│   ├── graph/HoverCard.tsx   # cartão do nó sob o mouse
│   └── panel/CharacterPanel.tsx  # parceiros de cena, filmes e variantes
├── public/logo.svg
├── pipeline/                 # ETL: TMDB → data/graph.json
│   ├── 01-discover.ts        # filmes da produtora
│   ├── 02-credits.ts         # detalhes e elenco
│   ├── 03-normalize.ts       # crédito → personagem, relatório de revisão
│   ├── 04-build-graph.ts     # nós e arestas com peso
│   ├── 05-layout.ts          # posições com ForceAtlas2
│   ├── run.ts                # roda as cinco etapas
│   ├── lib/                  # cliente TMDB, normalizador, grafo, E/S
│   ├── config.yml            # produtoras, filtros, parâmetros do grafo
│   └── aliases.yml           # mapa curado de personagens
├── lib/
│   ├── types.ts              # contrato do graph.json, compartilhado com o site
│   └── queries.ts            # consultas do painel e da busca
├── data/graph.json           # saída versionada
├── tests/                    # Vitest, sem rede
└── .env.example              # TMDB_READ_TOKEN, sem valor
```

## Autor

Desenvolvido por **Guilherme Dias**.

<sub>This product uses the TMDB API but is not endorsed or certified by TMDB. Projeto de fã, sem fins comerciais; personagens e marcas pertencem aos seus donos.</sub>
