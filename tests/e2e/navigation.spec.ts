import { expect, test } from "./fixtures";

const ROUTES = [
  ["/", "Visão geral"],
  ["/jogos", "Jogos do dia"],
  ["/competicoes", "Competições"],
  ["/comparador", "Comparador"],
  ["/historico", "Histórico"],
  ["/favoritos", "Favoritos"],
  ["/configuracoes", "Configurações"],
] as const;

for (const [path, title] of ROUTES) {
  test(`${path} carrega com título e aviso de demonstração`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText("Dados de demonstração").first()).toBeVisible();
  });
}

test("menu lateral navega e marca a página atual", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Menu principal" });
  await nav.getByRole("link", { name: "Comparador" }).click();
  await expect(page).toHaveURL(/\/comparador/);
  await expect(nav.getByRole("link", { name: "Comparador" })).toHaveAttribute("aria-current", "page");
});

test("menu lateral recolhe e expande", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const toggle = page.getByRole("button", { name: "Recolher menu" });
  await toggle.click();
  await expect(page.getByRole("button", { name: "Expandir menu" })).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Expandir menu" }).click();
  await expect(page.getByRole("button", { name: "Recolher menu" })).toBeVisible();
});

test("link para pular ao conteúdo aparece com Tab", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /pular para o conteúdo/i })).toBeFocused();
});

test("busca global abre com Ctrl+K e leva ao comparador", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Control+k");
  const input = page.getByPlaceholder("Buscar clube, cidade ou página…");
  await expect(input).toBeVisible();
  await input.fill("Tyne");
  await page.locator("[cmdk-item][data-value^=\"team-\"]").filter({ hasText: "Tyne" }).first().click();
  await expect(page).toHaveURL(/\/comparador\?a=/);
});

test("alternar tema troca a classe do documento e persiste", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Usar tema claro" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("página inexistente mostra aviso", async ({ page, consoleErrors }) => {
  await page.goto("/nao-existe");
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  consoleErrors.length = 0; // the 404 response itself is logged by the browser
});
