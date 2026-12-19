<div align="center">

<img src="assets/logo.svg" alt="Grafo do Multiverso" width="84" />

# Grafo do Multiverso

**Os heróis do MCU ligados pelos filmes em que aparecem juntos. Clique num personagem e veja com quem ele mais contracenou, e onde.**

[![Node.js 24](https://img.shields.io/badge/Node.js-24-e3262f?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-e3262f?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![TMDB API](https://img.shields.io/badge/TMDB-API_v3-e3262f?logo=themoviedatabase&logoColor=white)](https://developer.themoviedb.org)

[Sobre](#sobre) ·
[Como funciona](#como-funciona) ·
[Começando](#começando) ·
[Normalização](#normalização-dos-personagens) ·
[Decisões técnicas](#decisões-técnicas) ·
[Roteiro](#roteiro) ·
[Autor](#autor)

</div>

---

## Sobre

Quantas vezes o Homem de Ferro dividiu a tela com a Pepper? Quem é o personagem mais conectado do MCU? O **Grafo do Multiverso** responde com um grafo navegável: cada personagem é um nó, e cada filme em que dois deles aparecem juntos fortalece a ligação entre eles.

Os dados vêm dos **créditos de elenco do [TMDB](https://www.themoviedb.org)**. Um pipeline em TypeScript coleta os filmes e transforma o texto livre do campo de personagem (`"Tony Stark / Iron Man (voice)"`) em identidades estáveis, monta o grafo com pesos e pré-calcula o layout. O site só carrega o resultado.

> 🚧 Em desenvolvimento. Este README acompanha cada etapa.

## Como funciona

O site nunca chama o TMDB em tempo real. O pipeline roda fora do navegador, uma vez por semana, e publica um único arquivo estático. Assim o grafo abre rápido e o token da API nunca chega ao navegador.

```mermaid
flowchart LR
    tmdb{{TMDB API}} -->|cliente com cache| pipe[pipeline<br/>Node + TypeScript]
    pipe --> json[(data/graph.json)]
    json --> site[site<br/>grafo no navegador]
```

| Etapa | Script | O que faz | Saída |
| :-: | --- | --- | --- |
| 1 | [`01-discover.ts`](pipeline/01-discover.ts) | Lista os filmes da Marvel Studios já lançados, sem documentários | `data/raw/discovered.json` |
| 2 | [`02-credits.ts`](pipeline/02-credits.ts) | Busca detalhes e elenco de cada filme numa chamada só e descarta curtas e especiais | `data/raw/works.json`, `data/raw/credits.json` |
| 3 | [`03-normalize.ts`](pipeline/03-normalize.ts) | Transforma o texto de cada crédito em um personagem e gera um relatório para revisão | `data/raw/normalized.json`, `data/review.md` |

## Começando

**Pré-requisitos:** [Node.js](https://nodejs.org) 24 ou mais recente e um token de leitura da API do TMDB, gratuito em [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api).

```bash
git clone https://github.com/guilherme-dds/multiverse-graph.git
cd multiverse-graph
npm install
cp .env.example .env    # preencha TMDB_READ_TOKEN; o .env não vai para o repositório
```

```bash
npm run pipeline:discover
npm run pipeline:credits
npm run pipeline:normalize
```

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

## Decisões técnicas

**Cliente do TMDB enxuto, sem SDK.** O [`tmdb.ts`](pipeline/lib/tmdb.ts) usa o `fetch` nativo e faz três coisas: guarda cada resposta em `data/cache/` com validade por rota, limita a 8 requisições simultâneas e repete em `429` e `5xx`, respeitando o `Retry-After`. Rodar o pipeline de novo custa zero chamadas de rede.

**TypeScript sem etapa de build.** O Node 24 executa `.ts` direto (_type stripping_), então os scripts rodam com `node arquivo.ts`. O `tsc` serve só para checar os tipos.

**Configuração em YAML.** Produtoras, filtros e parâmetros do grafo ficam em [`config.yml`](pipeline/config.yml), fora do código.

**A busca do TMDB precisa de curadoria.** Filtrar pela produtora Marvel Studios (id `420`) traz também os _One-Shots_, curtas do Groot, animações de 2007 e filmes da Fox e da Sony. O pipeline descarta tudo abaixo de 60 minutos, e o que sobra fora do MCU fica numa lista de `exclude` comentada no `config.yml`. O resultado são os 39 filmes do MCU, de _Homem de Ferro_ (2008) a _Vingadores: Doutor Destino_ (2026).

## Roteiro

| Fase | Entrega | Status |
| :-: | --- | :-: |
| 1 | **Pipeline de dados**: coleta no TMDB, normalização dos personagens, grafo e layout | em andamento |
| 2 | **Grafo clicável**: canvas WebGL, painel de coadjuvantes, busca e filtro de peso | — |
| 3 | **Páginas e URLs**: uma página por personagem e por filme, estado na URL | — |
| 4 | **Multiverso**: séries do Disney+, filmes da Sony e da Fox, variantes e graus de separação | — |

## Autor

Desenvolvido por **Guilherme Dias**.

<sub>This product uses the TMDB API but is not endorsed or certified by TMDB. Projeto de fã, sem fins comerciais; personagens e marcas pertencem aos seus donos.</sub>
