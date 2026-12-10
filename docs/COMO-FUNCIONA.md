# Como o Matchday funciona

## Caminho dos dados

```
football-data.org ──> pipeline/run.py ──> SQLite local ──> pipeline/export_feed.py ──> public/data/feed.json ──> site
     (API)              coleta e valida     (histórico)        calcula e exporta              (um arquivo)       (lê no navegador)
```

1. **Coleta** (`pipeline/football_data.py`): baixa partidas, placares, classificação e clubes das 12
   competições do plano gratuito, respeitando o limite de 10 chamadas por minuto.
2. **Validação** (`pipeline/models.py`): registro com campo obrigatório vazio, mandante igual ao
   visitante ou status desconhecido não é gravado; vira erro registrado na saída da coleta.
3. **Armazenamento** (`pipeline/store.py`): SQLite local com todo o histórico. Fica fora do repositório.
4. **Estatísticas e projeções** (`pipeline/stats.py`): forma, médias, confronto direto e o modelo
   `poisson_elo_v1`. Cada projeção é gravada uma vez, antes do apito, e não muda mais.
5. **Exportação** (`pipeline/export_feed.py`): escreve `public/data/feed.json` com competições, clubes,
   partidas, classificações e projeções.
6. **Site**: `src/lib/data/feed/feed-repository.ts` lê o `feed.json`, valida com Zod e monta cada tela.
   A análise escrita da partida é gerada no navegador, por regras, a partir dos mesmos números.

## Regras de dados

- **Indisponível não é zero.** Campo sem fonte fica vazio e a seção some da página.
- **Estimado e observado são diferentes.** Números do modelo levam a marca "Estimado"; números de jogos
  já disputados levam "Observado".
- **Sem olhar o futuro.** Uma projeção só usa jogos terminados antes do início da partida.

## Rotina semanal

Toda segunda-feira:

```bash
python -X utf8 -m pipeline.run --lookahead-days 6
```

Isso atualiza os resultados da semana anterior e cria as projeções de segunda a domingo. Depois, enviar
o novo `public/data/feed.json` para a branch `main` publica o site atualizado.

## Publicação

O workflow `.github/workflows/pages.yml`:

1. instala as dependências com `npm ci`;
2. gera a versão estática com `MATCHDAY_EXPORT=1` e o caminho base do repositório;
3. publica a pasta `out/` no GitHub Pages.

Na versão estática não há servidor: todas as páginas são arquivos prontos, e os dados vêm do
`feed.json` publicado junto.

## Testes

| Comando | Cobre |
| --- | --- |
| `npm run typecheck` | Tipos em todo o projeto |
| `npm run lint` | Regras do Next e do React |
| `npm run test:data` | Contratos da fonte de demonstração e da fonte real |
| `npm run test:e2e` | Fluxos no navegador, desktop e celular (com `NEXT_PUBLIC_DATA_SOURCE=demo`) |
