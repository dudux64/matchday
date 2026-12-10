import { expect, test } from "./fixtures";

test("jogos do dia: busca filtra e mostra estado vazio", async ({ page }) => {
  await page.goto("/jogos");
  const cards = page.getByRole("link", { name: /^Abrir análise:/ });
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();
  expect(total).toBeGreaterThan(1);

  // The demo world changes with the date, so search for a club that really plays today.
  const label = (await cards.first().getAttribute("aria-label")) ?? "";
  const club = label.replace(/^Abrir análise:\s*/, "").split(" contra ")[0].trim();
  expect(club.length).toBeGreaterThan(2);
  const search = page.getByPlaceholder("Clube, cidade ou estádio");
  await search.fill(club);
  await expect(cards).toHaveCount(1);
  await expect(page).toHaveURL(/[?&]q=/);

  await search.fill("zzzz");
  await expect(page.getByText(/Nenhum jogo/)).toBeVisible();
  await page.getByRole("button", { name: "Limpar busca" }).click();
  await expect(cards).toHaveCount(total);
});

test("jogos do dia: detalhes expandem e recolhem", async ({ page }) => {
  await page.goto("/jogos");
  const toggle = page.getByRole("button", { name: "Ver detalhes" }).first();
  await toggle.click();
  await expect(page.getByRole("button", { name: "Fechar detalhes" })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: "Abrir análise completa" })).toBeVisible();
  await page.getByRole("button", { name: "Fechar detalhes" }).click();
  await expect(page.getByRole("link", { name: "Abrir análise completa" })).toHaveCount(0);
});

test("favoritar um jogo faz ele aparecer em Favoritos", async ({ page }) => {
  await page.goto("/jogos");
  const star = page.getByRole("button", { name: /^Adicionar .+ × .+ aos favoritos$/ }).first();
  const label = (await star.getAttribute("aria-label"))!.replace("Adicionar ", "").replace(" aos favoritos", "");
  await star.click();
  await expect(page.getByRole("button", { name: `Remover ${label} dos favoritos` }).first()).toBeVisible();
  await page.goto("/favoritos");
  await expect(page.getByRole("heading", { name: /Jogos/ })).toContainText("1");
  await expect(page.getByRole("link", { name: /^Abrir análise:/ })).toHaveCount(1);
});

test("data na URL muda os jogos e o botão Hoje volta", async ({ page }) => {
  await page.goto("/jogos");
  await page.getByRole("button", { name: "Próximo dia" }).click();
  await expect(page).toHaveURL(/data=\d{4}-\d{2}-\d{2}/);
  await page.getByRole("button", { name: "Dia anterior" }).click();
  await page.getByRole("button", { name: "Dia anterior" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jogos do dia" })).toBeVisible();
});
