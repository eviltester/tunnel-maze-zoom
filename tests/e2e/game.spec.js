import { test, expect } from './browser.js';

test('start Arcade, fire, pause, resume and quit by keyboard', async ({ page }) => {
  const key = (key) => page.keyboard.press(key);
  await expect(page.locator('#play')).toBeVisible();
  await key('z');
  await expect(page.locator('#launch')).toBeVisible();
  await expect(page.locator('#pads')).toBeHidden();
  await key('x');
  await expect(page.locator('#launch')).toBeHidden();
  await expect(page.locator('#depth')).toContainText('Sector 01');
  await key('f');
  await key('z');
  await expect(page.locator('#touch')).toBeHidden();
  await key('p');
  await expect(page.locator('#title')).toHaveText('PAUSED');
  await key('z');
  await expect(page.locator('#overlay')).toBeHidden();
  await key('p');
  await key('ArrowUp');
  await expect(page.locator('#home')).toBeFocused();
  await key('z');
  await expect(page.locator('#play')).toBeVisible();
});

test('mobile menu switches modes and starts Devourer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-mode="1"]').click();
  await expect(page.locator('#next')).toBeHidden();
  await page.locator('[data-mode="4"]').click();
  await expect(page.locator('#next')).toBeVisible();
  await page.locator('#play').click();
  await expect(page.locator('#ignite')).toHaveText('START NOW');
  await page.locator('#ignite').click();
  await expect(page.locator('#launch')).toBeHidden();
  await expect(page.locator('#rack')).toBeHidden();
  await expect(page.locator('#life')).toBeVisible();
});
