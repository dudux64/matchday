import { expect, MATCH_WITH_FULL_DATA, MATCH_WITHOUT_XG, test } from "./fixtures";

const TABS = ["Visão geral", "Forma", "Casa e fora", "Estatísticas", "Confronto direto", "Jogadores", "Projeções", "Análise"];

test("todas as 8 seções abrem e atualizam a URL", async ({ page }) => {
  await page.goto(`/partida/${MATCH_WITH_FULL_DATA}`);
  const list = page.getByRole("tablist", { name: "Seções da análise" });
  await expect(list.getByRole("tab")).toHaveCount(8);
  for (const name of TABS) {
    await list.getByRole("tab", { name, exact: true }).click();
    await expect(list.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toBeVisible();
  }
  await expect(page).toHaveURL(/aba=analise/);
});

test("abas respondem às setas do teclado", async ({ page }) => {
  await page.goto(`/partida/${MATCH_WITH_FULL_DATA}`);
  const list = page.getByRole("tablist", { name: "Seções da análise" });
  await list.getByRole("tab", { name: "Visão geral" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(list.getByRole("tab", { name: "Forma" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(list.getByRole("tab", { name: "Análise", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(list.getByRole("tab", { name: "Visão geral" })).toHaveAttribute("aria-selected", "true");
});

test("projeções marcam o que é estimado e mostram metodologia", async ({ page }) => {
  await page.goto(`/partida/${MATCH_WITH_FULL_DATA}?aba=projecoes`);
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByText("Estimado").first()).toBeVisible();
  await expect(panel.getByText("Nos jogos disputados").first()).toBeVisible();
  await expect(panel.getByText("Como esta projeção foi feita")).toBeVisible();
  await expect(panel.getByText("Limitações", { exact: true })).toBeVisible();
});

test("análise IA cita fontes e data", async ({ page }) => {
  await page.goto(`/partida/${MATCH_WITH_FULL_DATA}?aba=analise`);
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByText(/publicada em \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
  await expect(panel.getByText("Fontes e data").first()).toBeVisible();
  await expect(panel.getByText("Conclusão", { exact: true })).toBeVisible();
});

test("competição sem xG nem posse tira a linha do site, nunca mostra zero", async ({ page }) => {
  await page.goto(`/partida/${MATCH_WITHOUT_XG}?aba=estatisticas`);
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByText("Gols marcados").first()).toBeVisible();
  for (const label of ["Posse de bola", "xG criado", "xG cedido"]) {
    await expect(panel.getByText(label, { exact: true })).toHaveCount(0);
  }
});

test("competição sem escalações explica a ausência", async ({ page }) => {
  await page.goto(`/partida/${MATCH_WITHOUT_XG}?aba=jogadores`);
  await expect(page.getByRole("tabpanel").getByText(/escalaç/i).first()).toBeVisible();
  await expect(page.getByRole("tabpanel").getByText(/Notas indisponíveis/).first()).toBeVisible();
});

test("partida inexistente mostra estado vazio", async ({ page }) => {
  await page.goto("/partida/nao-existe");
  await expect(page.getByText("Partida não encontrada")).toBeVisible();
});
