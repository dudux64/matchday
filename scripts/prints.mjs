// Tira os prints do README a partir do site estático servido localmente.
// Uso: node scripts/prints.mjs http://localhost:3333/matchday
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3333/matchday";
const day = process.argv[3] ?? "2026-12-12";
const match = process.argv[4] ?? "fd-560689";
const shots = [
  ["01-visao-geral", `/?data=${day}`],
  ["02-jogos-do-dia", `/jogos/?data=${day}`],
  ["03-partida", `/partida/${match}/`],
  ["04-partida-projecao", `/partida/${match}/?aba=projecoes`],
  ["05-competicoes", `/competicoes/`],
  ["06-historico", `/historico/`],
];

const browser = await chromium.launch({ channel: "msedge" });
const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark", locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
{ const warm = await desktop.newPage(); await warm.goto(base + "/", { waitUntil: "networkidle" }); await warm.waitForTimeout(2500); await warm.close(); }
for (const [name, path] of shots) {
  const page = await desktop.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `docs/prints/${name}.png` });
  console.log("ok", name);
  await page.close();
}
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark", locale: "pt-BR", timezoneId: "America/Sao_Paulo", isMobile: true, hasTouch: true });
for (const [name, path] of [["07-celular-visao-geral", `/?data=${day}`], ["08-celular-partida", `/partida/${match}/`]]) {
  const page = await phone.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `docs/prints/${name}.png` });
  console.log("ok", name);
  await page.close();
}
await browser.close();
