import { expect, MATCH_WITH_FULL_DATA, test } from "./fixtures";

test("celular: barra inferior no lugar do menu lateral", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Navegação" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeHidden();
  await page.getByRole("navigation", { name: "Navegação" }).getByRole("link", { name: "Jogos" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jogos do dia" })).toBeVisible();
});

test("celular: página não rola na horizontal", async ({ page }) => {
  for (const path of ["/", "/jogos", `/partida/${MATCH_WITH_FULL_DATA}`, "/comparador", "/historico", "/competicoes"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).or(page.getByRole("tablist")).first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});

test("celular: menu Mais abre as outras páginas", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Mais" }).click();
  await page.getByRole("link", { name: "Configurações" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Configurações" })).toBeVisible();
});
