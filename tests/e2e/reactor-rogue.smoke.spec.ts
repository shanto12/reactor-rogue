import { expect, test, type Locator, type Page } from '@playwright/test';

test.describe('Reactor Rogue smoke playtest', () => {
  test('boots, starts a run, accepts core inputs, and keeps the play surface visible', async ({
    page
  }, testInfo) => {
    await installDeterministicRandom(page);

    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForFunction(() => document.body.dataset.gameReady === 'true', null, {
      timeout: 30_000
    });

    await expect(page).toHaveTitle(/Reactor Rogue/i);
    await expect(page.locator('#game-root')).toBeVisible();

    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 15_000 });
    await expectCanvasHasSize(canvas);

    await page.screenshot({
      path: testInfo.outputPath('01-first-screen.png')
    });

    await startRun(page);
    const mobileDash = page.locator('.rr-mobile-hints [data-action="dash"]');
    if ((await mobileDash.count()) > 0 && (await mobileDash.first().isVisible())) {
      await mobileDash.first().click();
    }
    await sendCoreInputs(page);

    await expect(canvas).toBeVisible();
    await expect(page.locator('#game-root canvas, canvas').first()).toBeVisible();
    await expect(page.locator('#ui-root')).toContainText(/reactor|wave|score|dash|charge/i);
    await expectCanvasHasSize(canvas);

    await page.screenshot({
      path: testInfo.outputPath('02-after-inputs.png')
    });
  });
});

async function installDeterministicRandom(page: Page) {
  await page.addInitScript(() => {
    let seed = 0x5eed1234;
    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
  });
}

async function startRun(page: Page) {
  await page.locator('[data-action="start"]').click({ timeout: 10_000 });
}

async function sendCoreInputs(page: Page) {
  await page.keyboard.down('w');
  await page.waitForTimeout(80);
  await page.keyboard.up('w');

  await page.keyboard.down('a');
  await page.waitForTimeout(80);
  await page.keyboard.up('a');

  await page.keyboard.press('Shift');
  await page.keyboard.press('Space');

  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.waitForTimeout(80);
  await page.mouse.up();
}

async function expectCanvasHasSize(canvas: Locator) {
  const size = await canvas.evaluate((element) => ({
    width: (element as HTMLCanvasElement).width,
    height: (element as HTMLCanvasElement).height
  }));
  expect(size.width).toBeGreaterThan(0);
  expect(size.height).toBeGreaterThan(0);
}
