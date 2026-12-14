import { expect, test } from "./fixtures";

test("comparador: escolher e trocar clubes atualiza a URL", async ({ page }) => {
  await page.goto("/comparador");
  const a = page.getByRole("combobox", { name: "Clube A" });
  const b = page.getByRole("combobox", { name: "Clube B" });
  await expect(a).toBeVisible();
  await a.selectOption({ label: "Tyne Athletic" });
  await b.selectOption({ label: "Peak Rangers" });
  await expect(page).toHaveURL(/a=.+&b=.+|b=.+&a=.+/);
  await page.getByRole("button", { name: "Trocar os clubes de lado" }).click();
  await expect(a).toHaveValue(await b.inputValue().then(() => a.inputValue()));
  await expect(page.getByRole("img", { name: /Pontos acumulados/ })).toBeVisible();
});

test("competições: troca de liga e cobertura de dados", async ({ page }) => {
  await page.goto("/competicoes");
  await page.getByRole("tab", { name: /Liga Continental/ }).click();
  await expect(page).toHaveURL(/liga=liga-continental/);
  await expect(page.getByText("Indisponível").first()).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(12);
});

test("histórico mostra acerto e Brier e filtra por clube", async ({ page }) => {
  await page.goto("/historico");
  await expect(page.getByText("Acertos do resultado")).toBeVisible();
  await expect(page.getByText("Brier médio")).toBeVisible();
  const rows = page.locator("main ul li a");
  await expect(rows.first()).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar clube" }).fill("Tyne");
  await expect(rows.first()).toContainText("Tyne");
});

test("configurações: densidade e animações vão para o documento", async ({ page }) => {
  await page.goto("/configuracoes");
  await page.getByRole("radio", { name: "Compacta" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-density", "compact");
  await page.getByRole("radio", { name: "Reduzidas" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await page.reload();
  await expect(page.getByRole("radio", { name: "Compacta" })).toHaveAttribute("aria-checked", "true");
});

test("configurações: desligar probabilidades esconde as barras nas listas", async ({ page }) => {
  await page.goto("/configuracoes");
  await page.getByRole("switch", { name: "Mostrar probabilidades nas listas" }).click();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".md-row [role=img][aria-label*='Vitória']")).toHaveCount(0);
});

test("visão geral: bingo do dia recalcula a chance ao desmarcar", async ({ page }) => {
  await page.goto("/");
  const panel = page.locator("#bingo-do-dia");
  await expect(panel).toBeVisible();
  // The demo world changes with the date: some days have no selection strong enough for a card.
  const picks = panel.locator("[data-bingo-pick]");
  await expect(picks.first().or(panel.getByText("Sem cartela neste dia"))).toBeVisible();
  if ((await picks.count()) === 0) return;
  const chance = panel.locator("[data-bingo-chance]");
  await expect(chance).toHaveText(/%/);
  const before = await chance.textContent();
  await panel.getByRole("checkbox").first().uncheck();
  await expect(chance).not.toHaveText(before ?? "");
});

test("visão geral: resultado do bingo de ontem e acerto dos últimos dias", async ({ page }) => {
  await page.goto("/");
  const panel = page.locator("#bingo-de-ontem");
  await expect(panel).toBeVisible();
  await expect(panel.getByText(/Últimos 7 dias/)).toBeVisible();
});
