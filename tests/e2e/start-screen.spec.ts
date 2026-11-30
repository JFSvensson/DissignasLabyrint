import { expect, test } from '@playwright/test';

test.describe('start screen', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('preferredLanguage', 'sv');
    });
    await page.goto('/');
    await expect(page.locator('.overlay-backdrop--start')).toBeVisible();
  });

  test('renders the game and accepts configuration choices', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Dissignas Labyrint' })).toBeVisible();

    const groups = page.locator('.config-group');
    await groups.nth(0).getByRole('button', { name: /13/ }).click();
    await groups.nth(1).getByRole('button', { name: 'Svår' }).click();
    await groups.nth(2).getByRole('button', { name: '2 min' }).click();

    await expect(groups.nth(0).getByRole('button', { name: /13/ })).toHaveClass(
      /btn-option--active/,
    );
    await expect(groups.nth(1).getByRole('button', { name: 'Svår' })).toHaveClass(
      /btn-option--active/,
    );
    await expect(groups.nth(2).getByRole('button', { name: '2 min' })).toHaveClass(
      /btn-option--active/,
    );
  });

  test('opens and closes the tutorial', async ({ page }) => {
    await page.getByRole('button', { name: /Hur man spelar|How to play/ }).click();
    await expect(page.locator('.overlay-backdrop--modal')).toBeVisible();
    await expect(page.locator('.tutorial-step')).toHaveCount(5);

    await page.getByRole('button', { name: 'Uppfattat!' }).click();
    await expect(page.locator('.overlay-backdrop--modal')).toHaveCount(0);
  });

  test('opens and closes the high score dialog', async ({ page }) => {
    await page.locator('.btn-link--gold').click();
    await expect(page.locator('.overlay-backdrop--modal')).toBeVisible();
    await expect(page.locator('.modal-box--info .text-muted')).toBeVisible();

    await page.getByRole('button', { name: 'Uppfattat!' }).click();
    await expect(page.locator('.overlay-backdrop--modal')).toHaveCount(0);
  });

  test('loads a game session after starting', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => pageErrors.push(error));

    await page.getByRole('button', { name: 'Starta spelet' }).click();
    await expect(page.locator('#maze-container canvas')).toBeVisible({ timeout: 15_000 });

    expect(pageErrors).toEqual([]);
  });

  test('answers a visible question and records the attempt', async ({ page }) => {
    await page.locator('.config-group').nth(0).getByRole('button', { name: /5×5/ }).click();
    await page.locator('.config-group').nth(1).getByRole('button', { name: 'Enkel' }).click();
    await page.getByRole('button', { name: 'Starta spelet' }).click();

    const firstQuestion = page.locator('.question-row').first();
    await expect(firstQuestion).toBeVisible({ timeout: 20_000 });

    const questionText = await firstQuestion.textContent();
    const directionLabel = questionText?.match(/^([^:]+):/)?.[1]?.trim();
    const arithmetic = questionText?.match(/(-?\d+)\s*([+-])\s*(-?\d+)/);
    expect(directionLabel).toBeTruthy();
    expect(arithmetic).toBeTruthy();

    const left = Number(arithmetic![1]);
    const operator = arithmetic![2];
    const right = Number(arithmetic![3]);
    const answer = operator === '+' ? left + right : left - right;

    await page.locator('.answer-input').fill(String(answer));
    await page.getByRole('button', { name: directionLabel!, exact: true }).click();

    await expect(page.locator('#attempts-value')).toHaveText('1');
    await expect(page.locator('#score-value')).toHaveText('10');
    await expect(page.locator('.exploration-label')).toContainText('2/');
  });

  test('shows time-up and restarts the session when retry is selected', async ({ page }) => {
    await page.addInitScript(() => {
      const nativeSetInterval = window.setInterval.bind(window);
      window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
        nativeSetInterval(
          handler,
          timeout === 1000 ? 20 : timeout,
          ...args,
        )) as typeof window.setInterval;
    });
    await page.reload();
    await expect(page.locator('.overlay-backdrop--start')).toBeVisible();

    const timerOptions = page.locator('.config-group').nth(2);
    await timerOptions.getByRole('button', { name: '2 min' }).click();
    await page.getByRole('button', { name: 'Starta spelet' }).click();

    await expect(page.locator('#timer-display')).toHaveText(/⏱ [1-2]:\d{2}/);
    await expect(page.locator('.question-row').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.modal-box--timeup')).toBeVisible({ timeout: 25_000 });

    await page.locator('.modal-box--timeup .btn-primary').click();

    await expect(page.locator('.modal-box--timeup')).toHaveCount(0);
    await expect(page.locator('#maze-container canvas')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#timer-display')).toHaveText(/⏱ [1-2]:\d{2}/);
  });

  test('reloads the start screen from the service worker cache while offline', async ({
    page,
    context,
  }) => {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.locator('.overlay-backdrop--start')).toBeVisible();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    try {
      await context.setOffline(true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('.overlay-backdrop--start')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Dissignas Labyrint' })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });

  test('returns to the start screen from time-up', async ({ page }) => {
    await page.addInitScript(() => {
      const nativeSetInterval = window.setInterval.bind(window);
      window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
        nativeSetInterval(
          handler,
          timeout === 1000 ? 5 : timeout,
          ...args,
        )) as typeof window.setInterval;
    });
    await page.reload();
    await expect(page.locator('.overlay-backdrop--start')).toBeVisible();

    await page.locator('.config-group').nth(2).getByRole('button', { name: '2 min' }).click();
    await page.getByRole('button', { name: 'Starta spelet' }).click();
    await expect(page.locator('.modal-box--timeup')).toBeVisible({ timeout: 25_000 });

    await page.locator('.modal-box--timeup .btn-ghost').click();

    await expect(page.locator('.modal-box--timeup')).toHaveCount(0);
    await expect(page.locator('.overlay-backdrop--start')).toBeVisible();
    await expect(page.locator('#maze-container canvas')).toHaveCount(0);
  });
});
