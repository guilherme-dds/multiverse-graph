<div align="center">

<img src="assets/logo.svg" alt="Grafo do Multiverso" width="84" />

# Grafo do Multiverso

**Os heróis do MCU ligados pelos filmes em que aparecem juntos. Clique num personagem e veja com quem ele mais contracenou, e onde.**

[![Node.js 24](https://img.shields.io/badge/Node.js-24-e3262f?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-e3262f?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![TMDB API](https://img.shields.io/badge/TMDB-API_v3-e3262f?logo=themoviedatabase&logoColor=white)](https://developer.themoviedb.org)

[Sobre](#sobre) ·
[Como funciona](#como-funciona) ·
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

## Decisões técnicas

**Cliente do TMDB enxuto, sem SDK.** O [`tmdb.ts`](pipeline/lib/tmdb.ts) usa o `fetch` nativo e faz três coisas: guarda cada resposta em `data/cache/` com validade por rota, limita a 8 requisições simultâneas e repete em `429` e `5xx`, respeitando o `Retry-After`. Rodar o pipeline de novo custa zero chamadas de rede.

**TypeScript sem etapa de build.** O Node 24 executa `.ts` direto (_type stripping_), então os scripts rodam com `node arquivo.ts`. O `tsc` serve só para checar os tipos.

**Configuração em YAML.** Produtoras, filtros e parâmetros do grafo ficam em [`config.yml`](pipeline/config.yml), fora do código.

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
