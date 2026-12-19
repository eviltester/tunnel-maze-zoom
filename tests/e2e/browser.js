import { test as base, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
export { expect };
export const test = base.extend({
  page: async ({ page }, use, info) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.stack));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) errors.push(request.url());
    });
    const file = info.project.metadata.file;
    if (file) await page.goto(pathToFileURL(file).href);
    await use(page);
    expect(errors).toEqual([]);
  },
});
