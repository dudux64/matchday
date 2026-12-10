import { test as base, expect } from "@playwright/test";

/** Fails the test on any console error or uncaught page error. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      await use(errors);
      expect(errors, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const MATCH_WITH_FULL_DATA = "ins-2627-r17-tyne-peak";
export const MATCH_WITHOUT_XG = "con-2627-r17-patagonia-llanos";
