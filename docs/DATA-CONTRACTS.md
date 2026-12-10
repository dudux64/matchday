# Contratos de dados do Matchday

Este documento descreve os formatos que a interface consome e como trocar os dados de demonstração por
uma fonte real (Supabase) sem tocar nas páginas. A fonte da verdade é `src/lib/contracts.ts` (esquemas
Zod); este texto explica o significado de cada campo e as regras que qualquer implementação deve seguir.

## 1. Arquitetura

```
páginas (src/views) ──> hooks TanStack Query (src/lib/queries.ts)
                              │
                              ▼
                  repository: MatchdayRepository   (src/lib/data/index.ts)
                              │
             ┌────────────────┴────────────────┐
     DemoRepository (hoje)            SupabaseRepository (futuro)
     src/lib/data/demo/               mesma interface, mesmos contratos
```

- As páginas nunca importam a implementação; usam só os hooks de `queries.ts`.
- Para trocar a fonte, crie uma classe que implemente `MatchdayRepository` e mude **uma linha** em
  `src/lib/data/index.ts`.
- Em desenvolvimento, a implementação de demonstração valida cada resposta com o esquema Zod
  correspondente. A implementação real deve fazer o mesmo na borda (ao receber da rede).

## 2. Regras que valem para toda implementação

1. **Indisponível é `null`, nunca 0.** Se a fonte não tem xG, posse, nota ou escalação, o campo é `null`
   (ou o método devolve `null`). A interface mostra "—" com o motivo.
2. **Cobertura declarada.** `Competition.coverage` diz o que a liga tem. A interface usa isso para
   explicar ausências; a implementação deve mantê-lo verdadeiro.
3. **Sem vazamento do futuro.** Estatísticas e projeções de uma partida usam apenas jogos com início
   anterior ao `kickoff` dela. `getTeamStatistics` aceita `before` para isso.
4. **Resultado só quando existe.** `Match.score` e `Match.stats` são `null` antes do início. Em jogo ao
   vivo trazem o parcial até `minute`.
5. **Horários com fuso.** Datas e horas em ISO 8601 com deslocamento (`2026-12-09T21:30:00-03:00`).
   Dias de calendário (`YYYY-MM-DD`) seguem o fuso de `FeedMeta.timezone` (America/Sao_Paulo).
6. **Percentuais de 0 a 1.** Campos `Pct` vão de 0 a 1. Posse (`possession`, `avgPossession`) é a
   exceção: de 0 a 100, como as fontes costumam entregar.
7. **Texto gerado identificado.** `MatchAnalysis` sempre traz `generator`, `generatedAt`, `sourceIds` e
   `isDemo`. A interface mostra a análise só depois de `generatedAt`.

## 3. Interface do repositório

Definida em `src/lib/data/repository.ts`.

| Método | Devolve | Observações |
| --- | --- | --- |
| `getMeta()` | `FeedMeta` | `isDemo`, `lastUpdated`, `today`, `timezone` |
| `getDataSources()` | `DataSource[]` | Fontes citadas nas análises e nas configurações |
| `getCompetitions()` | `Competition[]` | Inclui `coverage` |
| `getTeams(competitionId?)` | `Team[]` | |
| `getTeam(id)` | `Team \| null` | |
| `getMatchesByDate(date)` | `Match[]` | `date` = `YYYY-MM-DD` no fuso do feed |
| `getMatchCalendar(from, to)` | `Record<YYYY-MM-DD, número>` | Quantidade de jogos por dia, para calendários |
| `getMatch(id)` | `Match \| null` | `null` quando não existe |
| `getTeamMatches(teamId, { before?, limit?, status? })` | `Match[]` | `finished`: mais recente primeiro; `scheduled`: mais próximo primeiro |
| `getHeadToHead(a, b, limit?)` | `Match[]` | Só jogos encerrados, mais recente primeiro |
| `getTeamStatistics(teamId, { scope, last?, before?, season? })` | `TeamStatistics` | `scope`: `overall`, `home` ou `away`; `season`: `current` (padrão) ou `all` |
| `getPointsTimeline(teamId)` | `PointsTimelineEntry[]` | Temporada atual, jogo a jogo, com pontos acumulados |
| `getStandings(competitionId)` | `StandingRow[]` | `form` do mais recente para o mais antigo |
| `getSquad(teamId, asOf?)` | `SquadEntry[]` | Jogador, estatísticas da temporada e disponibilidade |
| `getProbableLineup(matchId, teamId)` | `Lineup \| null` | `null` se a liga não tem escalações |
| `getProjection(matchId)` | `Projection \| null` | |
| `getProjections(ids)` | `Record<id, Projection>` | Em lote, para listas |
| `getMatchAnalysis(matchId)` | `MatchAnalysis \| null` | |
| `getHistory({ from, to, competitionId?, query? })` | `HistoricalResult[]` | Jogos encerrados com a projeção feita antes |
| `search(query)` | `{ teams, matches }` | Busca por nome, cidade e estádio |

## 4. Entidades

### Competition
`id`, `name`, `shortName`, `country`, `season` (ex.: `2026/27`), `teamsCount`, `roundsCount` e
`coverage { xg, possession, lineups, playerRatings }` (booleanos).

### Team
`id`, `competitionId`, `name`, `shortName`, `code` (3 letras), `city`, `stadium`, `capacity`, `founded`
e `crest { shape, pattern, primary, secondary, ink }`. O escudo é desenhado em SVG a partir desses
campos; uma fonte real pode trocar por URL de imagem acrescentando um campo opcional.

### Match
| Campo | Tipo | Regra |
| --- | --- | --- |
| `id`, `competitionId`, `season`, `round` | | |
| `kickoff` | ISO com fuso | |
| `homeTeamId`, `awayTeamId` | | |
| `venue` | texto ou `null` | |
| `status` | `scheduled`, `live`, `finished` | |
| `minute` | inteiro ou `null` | Só em `live` |
| `score` | `{ home, away }` ou `null` | `null` antes do início |
| `stats` | `{ home, away }` ou `null` | `TeamMatchStats`; `null` antes do início |
| `goals` | `GoalEvent[]` | `minute`, `side`, `playerId`, `assistId` (os dois últimos podem ser `null`) |

`TeamMatchStats`: `goals`, `shots`, `shotsOnTarget`, `corners`, `yellowCards`, `redCards`, `fouls`
(inteiros) e `xg`, `possession` (`null` sem cobertura).

### TeamStatistics
Agregado de jogos encerrados. `sampleSize` é o número de jogos usados; com `sampleSize = 0`, todas as
médias e percentuais são `null`.

- Contagens: `wins`, `draws`, `losses`, `goalsFor`, `goalsAgainst`, `points`.
- Médias por jogo: `avgGoalsFor`, `avgGoalsAgainst`, `avgCornersFor`, `avgCornersAgainst`, `avgCards`,
  `avgShots`, `avgShotsOnTarget`, `avgPossession`, `avgXg`, `avgXga`.
- Frequências (0 a 1): `pointsPct`, `cleanSheetPct`, `bttsPct`, `over15Pct`, `over25Pct`, `over35Pct`,
  `failedToScorePct`, `corners95Pct` (mais de 9,5 escanteios no jogo), `cards45Pct` (mais de 4,5 cartões).
- `goalsByBand.scored` e `goalsByBand.conceded`: seis faixas de 15 minutos (1-15 ... 76-90+).
- `avgXg`, `avgXga` e `avgPossession` são `null` quando a competição não tem o dado.

### SquadEntry e Lineup
`SquadEntry = { player, stats, availability }`.
`availability.status`: `available`, `injured`, `suspended` ou `doubtful`, com `reason` e
`expectedReturn` (`YYYY-MM-DD` ou `null`). `stats.rating` é `null` sem cobertura de notas.
`Lineup`: `formation`, `confirmed` (falso enquanto for provável) e `starters[]` com `line` (0 = goleiro,
4 = ataque) e `slot` (posição horizontal de 0 a 1).

### Projection
Modelo `poisson-independente` (método fixo nesta versão).

| Campo | Significado |
| --- | --- |
| `basedOnMatches { home, away }` | Jogos usados de cada lado |
| `expectedGoals { home, away }` | Gols esperados pelo modelo |
| `outcome { home, draw, away }` | Probabilidades de 1X2 (somam 1) |
| `over15`, `over25`, `over35`, `btts` | Probabilidades de mercados de gols |
| `scoreMatrix[i][j]` | P(mandante = i, visitante = j), i e j de 0 a 5 |
| `topScores` | Placares mais prováveis com `p` |
| `totalGoals[k]` | P(total = k), k de 0 a 5; o último item é 6 ou mais |
| `totalGoals80` | Intervalo que concentra 80% dos cenários |
| `expectedCorners`, `expectedCards` | Médias **observadas** (não saem do modelo); `null` sem amostra |
| `confidence` | `baixa` (menos de 6 jogos), `média` (menos de 14) ou `alta` |
| `limitations` | Frases em pt-BR mostradas na seção de metodologia |

### MatchAnalysis
`headline`, `summary`, `context[]`, `strengths { home[], away[] }`, `weaknesses { home[], away[] }`,
`trends[]`, `swingFactors[]`, `conclusion`, `sourceIds[]`, `projection`, `generator`, `generatedAt`,
`isDemo`. Toda afirmação do texto deve sair de números do próprio contrato; nesta versão o gerador é um
modelo de regras e cada frase é escolhida só entre as que os números confirmam.

### HistoricalResult
`score`, `probabilities` e `expectedGoals` **anteriores** ao jogo, `predicted` (resultado mais provável),
`actual`, `hit` e `brier` (Brier multiclasse: 0 é perfeito, 2 é o pior; chutar 1/3 para cada resultado
dá 0,667).

### StandingRow, DataSource e FeedMeta
`StandingRow`: posição, jogos, V/E/D, gols pró e contra, pontos e `form` (`V`, `E`, `D`, mais recente
primeiro). `DataSource`: `id`, `name`, `kind` (`partidas`, `eventos`, `jogadores`, `modelo`, `texto`),
`description`, `updatedAt`, `isDemo`. `FeedMeta`: `isDemo`, `lastUpdated`, `today`, `timezone`.

## 5. Plano para o Supabase (não executado)

Sugestão de tabelas, para quando houver autorização para criar o projeto:

| Tabela | Alimenta |
| --- | --- |
| `competitions` (+ colunas de cobertura) | `Competition` |
| `teams` | `Team` |
| `matches` | `Match` sem estatísticas |
| `match_team_stats` (uma linha por time e jogo; colunas sem cobertura ficam `null`) | `Match.stats` |
| `goal_events` | `Match.goals` |
| `players`, `player_season_stats`, `player_availability` | `SquadEntry` |
| `lineups`, `lineup_players` | `Lineup` |
| `projections` (gravada antes do jogo, nunca reescrita) | `Projection`, `HistoricalResult` |
| `analyses` | `MatchAnalysis` |
| `data_sources` | `DataSource` |

Agregados (`TeamStatistics`, `StandingRow`, `PointsTimelineEntry`) podem ser views ou funções SQL que
recebem `before` e `scope`. Projeções devem ser gravadas com o horário em que foram feitas, para o
histórico continuar honesto. Leitura pública só pela chave pública com RLS; nenhuma chave de serviço no
frontend.

Checklist da troca:

1. Criar `src/lib/data/supabase/supabase-repository.ts` implementando `MatchdayRepository`.
2. Validar cada resposta com os esquemas de `contracts.ts`.
3. Trocar a linha em `src/lib/data/index.ts`.
4. Rodar `npm test`: os testes e2e checam as mesmas regras (traço no lugar de zero, abas, histórico).
