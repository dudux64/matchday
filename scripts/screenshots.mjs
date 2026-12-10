// Captures the main screens (desktop and phone, dark and light) into docs/screenshots.
// Usage: npm run build && npx next start -p 3211, then: node scripts/screenshots.mjs
import { chromium, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3211";
const OUT = "docs/screenshots";
mkdirSync(OUT, { recursive: true });

const PAGES = [
  ["visao-geral", "/"],
  ["jogos", "/jogos"],
  ["partida", "/partida/ins-2627-r17-tyne-peak"],
  ["partida-projecoes", "/partida/ins-2627-r17-tyne-peak?aba=projecoes"],
  ["partida-analise", "/partida/ins-2627-r17-tyne-peak?aba=analise"],
  ["partida-sem-xg", "/partida/con-2627-r17-patagonia-llanos?aba=estatisticas"],
  ["competicoes", "/competicoes"],
  ["comparador", "/comparador"],
  ["historico", "/historico"],
  ["configuracoes", "/configuracoes"],
];

const browser = await chromium.launch({ channel: "msedge" });
for (const [device, ctxOpts] of [
  ["desktop", { viewport: { width: 1440, height: 900 } }],
  ["celular", { ...devices["Pixel 7"] }],
]) {
  for (const theme of ["escuro", "claro"]) {
    const ctx = await browser.newContext({ ...ctxOpts, locale: "pt-BR", timezoneId: "America/Sao_Paulo", reducedMotion: "reduce" });
    await ctx.addInitScript((t) => localStorage.setItem("matchday:theme", t), theme === "claro" ? "light" : "dark");
    const page = await ctx.newPage();
    for (const [name, path] of PAGES) {
      if (theme === "claro" && !["visao-geral", "partida", "comparador"].includes(name)) continue;
      await page.goto(BASE + path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/${device}-${theme}-${name}.png`, fullPage: device === "desktop" });
    }
    await ctx.close();
  }
}
await browser.close();
console.log("ok");
