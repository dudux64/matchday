# Matchday

**Site de análise de jogos de futebol.** Calendário do dia, forma dos clubes, desempenho em casa e fora,
confronto direto, classificação e projeções estatísticas de cada partida, em português e com dados reais.

**Site no ar:** https://dudux64.github.io/matchday/

![Visão geral do Matchday](docs/prints/01-visao-geral.png)

## O que tem no site

| Página | O que mostra |
| --- | --- |
| **Visão geral** | Os jogos do dia, os três em destaque, a média de gols esperados e as tendências do dia. |
| **Jogos do dia** | Todos os jogos de uma data, agrupados por competição, com forma recente, probabilidades e gols esperados. |
| **Partida** | Uma página por jogo, em abas: visão geral, forma, casa e fora, estatísticas, confronto direto, projeções e uma análise escrita. |
| **Competições** | Classificação de cada campeonato e a evolução dos pontos dos clubes. |
| **Comparador** | Dois clubes lado a lado, com os mesmos números. |
| **Histórico** | Cada projeção comparada com o resultado final, dia a dia, com a taxa de acerto do modelo. |
| **Favoritos** | Clubes e jogos marcados, guardados no próprio navegador. |

Funciona no computador e no celular, em tema escuro ou claro.

<table>
  <tr>
    <td><img src="docs/prints/03-partida.png" alt="Página de uma partida"></td>
    <td><img src="docs/prints/04-partida-projecao.png" alt="Aba de projeções de uma partida"></td>
  </tr>
  <tr>
    <td><img src="docs/prints/02-jogos-do-dia.png" alt="Jogos do dia"></td>
    <td><img src="docs/prints/06-historico.png" alt="Histórico de projeções"></td>
  </tr>
</table>

<p>
  <img src="docs/prints/07-celular-visao-geral.png" alt="Visão geral no celular" width="260">
  <img src="docs/prints/08-celular-partida.png" alt="Partida no celular" width="260">
</p>

## De onde vêm os dados

- **Partidas, placares, classificação e clubes:** [football-data.org](https://www.football-data.org/),
  plano gratuito, 12 competições: Brasileirão Série A, Champions League, Premier League, Championship,
  La Liga, Bundesliga, Serie A, Ligue 1, Eredivisie, Primeira Liga, Copa do Mundo e Eurocopa.
- **Projeções:** calculadas pelo próprio Matchday (veja abaixo).
- **Análise escrita:** gerada por regras a partir dos números da própria página, sem IA.

O que a fonte gratuita não traz (posse, finalizações, escanteios, cartões, escalações) **não aparece no
site**. Nenhum número é inventado para preencher espaço.

## Como as projeções são calculadas

O modelo `poisson_elo_v1` junta duas estimativas e tira a média entre elas:

1. **Gols esperados (Poisson).** A força de ataque e de defesa de cada clube, em casa e fora, comparada
   com a média da liga. Clubes com poucos jogos são puxados para a média, para não exagerar. Os gols
   esperados de cada lado viram uma distribuição de placares possíveis.
2. **Força relativa (Elo).** Um índice que começa em 1500 para todos, sobe quando o clube vence mais do
   que se esperava e cai quando perde. Vitórias largas pesam mais, e o mandante tem uma vantagem fixa.

Da combinação saem a chance de vitória de cada lado e do empate. Da distribuição de placares saem o
placar mais provável, o total de gols e a chance de ambos marcarem.

Regras que o modelo segue:

- Usa **só jogos anteriores** à partida.
- A projeção é **congelada** quando é criada e nunca é refeita depois do apito.
- Jogos de antes da primeira coleta recebem uma projeção **retroativa**, calculada só com o que se
  sabia antes do início, e aparecem marcados assim no histórico.
- O **Histórico** mostra o acerto e o Brier médio (0 é perfeito; chutar 1/3 para cada resultado dá
  0,667), para qualquer pessoa ver o quanto o modelo acerta de verdade.

## Atualização dos dados

A coleta roda **uma vez por semana, às segundas-feiras**, e prepara as projeções de segunda a domingo:

```bash
python -X utf8 -m pipeline.run --lookahead-days 6
```

O coletor (`pipeline/`) é Python puro, sem dependências externas. Ele baixa os dados, guarda tudo num
SQLite local, calcula as projeções e escreve `public/data/feed.json`, o único arquivo que o site lê.
Quando esse arquivo é enviado ao repositório, o GitHub Actions gera e publica o site de novo.
Entre uma coleta e outra, o GitHub Actions confere os placares a cada 30 minutos e republica o site quando
algum jogo muda (veja [docs/COMO-FUNCIONA.md](docs/COMO-FUNCIONA.md)).

Para rodar a coleta é preciso um token gratuito da football-data.org num arquivo `.env.local`, que
nunca vai para o repositório:

```
FOOTBALL_DATA_TOKEN=seu_token
```

## Como rodar no seu computador

Requer Node.js 22 ou mais novo.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build de produção e servidor |
| `npm run typecheck` | TypeScript estrito |
| `npm run lint` | ESLint |
| `npm run test:data` | Teste da camada de dados (demonstração e dados reais) |
| `npm run test:e2e` | Testes no navegador com Playwright (precisa de um build antes) |

Com `NEXT_PUBLIC_DATA_SOURCE=demo` o site usa um conjunto de dados fictícios gerado localmente, útil
para desenvolver sem depender da coleta.

### Versão estática (GitHub Pages)

```bash
MATCHDAY_EXPORT=1 NEXT_PUBLIC_BASE_PATH=/matchday npx next build   # gera a pasta out/
```

O workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) faz isso a cada push na `main`
e publica a pasta `out/` no GitHub Pages. Na versão estática existe uma página para cada jogo com
projeção e para todos os jogos de 30 dias antes a 14 dias depois da coleta.

Os prints deste README são gerados por `node scripts/prints.mjs <endereço do site>`.

## Tecnologias

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion, Base UI, Recharts,
TanStack Query, Zod e Playwright. Fontes Barlow e Barlow Condensed.

## Estrutura

```
src/app/              rotas (uma pasta por página)
src/views/            telas: visão geral, jogos, partida, competições, comparador, histórico
src/components/       menu, topo, busca, blocos e componentes de futebol
src/lib/contracts.ts  formato dos dados (Zod)
src/lib/data/         fontes de dados: feed real e demonstração
pipeline/             coletor em Python e modelo de projeção
public/data/          feed.json publicado com o site
docs/                 documentação e prints
tests/e2e/            testes no navegador
```

Mais detalhes em [docs/COMO-FUNCIONA.md](docs/COMO-FUNCIONA.md) e
[docs/DATA-CONTRACTS.md](docs/DATA-CONTRACTS.md).

---

Escudos e dados de partidas: [football-data.org](https://www.football-data.org/).
