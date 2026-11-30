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

  test('renders the start screen and game controls without mobile overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.locator('.overlay-backdrop--start')).toBeVisible();

    const hasHorizontalOverflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(await hasHorizontalOverflow()).toBe(false);

    await page.locator('.config-group').nth(0).getByRole('button', { name: /5×5/ }).click();
    await page.locator('.config-group').nth(1).getByRole('button', { name: 'Enkel' }).click();
    await page.getByRole('button', { name: 'Starta spelet' }).click();
    await expect(page.locator('#maze-container canvas')).toBeVisible({ timeout: 15_000 });
    const firstQuestion = page.locator('.question-row').first();
    await expect(firstQuestion).toBeVisible({ timeout: 20_000 });

    expect(await hasHorizontalOverflow()).toBe(false);
    await expect(page.getByRole('group', { name: 'Riktningsknappar' })).toBeVisible();

    const questionText = await firstQuestion.textContent();
    const directionLabel = questionText?.match(/^([^:]+):/)?.[1]?.trim();
    const arithmetic = questionText?.match(/(-?\d+)\s*([+-])\s*(-?\d+)/);
    expect(directionLabel).toBeTruthy();
    expect(arithmetic).toBeTruthy();

    const left = Number(arithmetic![1]);
    const right = Number(arithmetic![3]);
    const answer = arithmetic![2] === '+' ? left + right : left - right;
    await page.locator('.answer-input').fill(String(answer));
    await page.getByRole('button', { name: directionLabel!, exact: true }).tap();

    await expect(page.locator('#score-value')).toHaveText('10');
    await expect(page.locator('.exploration-label')).toContainText('2/');
  });

  test('switches the start screen language and persists the selection', async ({ page }) => {
    await page.getByRole('button', { name: 'English' }).click();

    await expect(page.getByRole('heading', { name: "Dissigna's Labyrinth" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
    await expect(page.locator('.btn-lang--active')).toHaveText('English');
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('preferredLanguage')))
      .toBe('en');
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
    const directionKeys: Record<string, string> = {
      NORR: 'ArrowUp',
      SÖDER: 'ArrowDown',
      ÖSTER: 'ArrowRight',
      VÄSTER: 'ArrowLeft',
    };
    const directionKey = directionKeys[directionLabel!];
    expect(directionKey).toBeTruthy();

    const answerInput = page.locator('.answer-input');
    await answerInput.fill(String(answer));
    await answerInput.press(directionKey!);

    await expect(page.locator('#attempts-value')).toHaveText('1');
    await expect(page.locator('#score-value')).toHaveText('10');
    await expect(page.locator('.exploration-label')).toContainText('2/');
  });

  test('shows wrong-answer feedback and resets the player to the start', async ({ page }) => {
    await page.locator('.config-group').nth(0).getByRole('button', { name: /5×5/ }).click();
    await page.locator('.config-group').nth(1).getByRole('button', { name: 'Enkel' }).click();
    await page.getByRole('button', { name: 'Starta spelet' }).click();

    const rows = page.locator('.question-row');
    await expect(rows.first()).toBeVisible({ timeout: 20_000 });
    const initialQuestions = (await rows.allTextContents()).sort();
    const questionText = initialQuestions[0];
    const directionLabel = questionText.match(/^([^:]+):/)?.[1]?.trim();
    const arithmetic = questionText.match(/(-?\d+)\s*([+-])\s*(-?\d+)/);
    expect(directionLabel).toBeTruthy();
    expect(arithmetic).toBeTruthy();

    const left = Number(arithmetic![1]);
    const right = Number(arithmetic![3]);
    const correctAnswer = arithmetic![2] === '+' ? left + right : left - right;
    const wasdKeys: Record<string, string> = {
      NORR: 'w',
      SÖDER: 's',
      ÖSTER: 'd',
      VÄSTER: 'a',
    };

    const answerInput = page.locator('.answer-input');
    await answerInput.fill(String(correctAnswer + 1));
    await answerInput.press(wasdKeys[directionLabel!]!);

    await expect(page.locator('.message-display')).toContainText('Fel svar!');
    await expect(page.locator('#attempts-value')).toHaveText('1');
    await expect(page.locator('#score-value')).toHaveText('0');
    await expect.poll(async () => (await rows.allTextContents()).sort()).toEqual(initialQuestions);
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

      await page.locator('.config-group').nth(0).getByRole('button', { name: /5×5/ }).click();
      await page.locator('.config-group').nth(1).getByRole('button', { name: 'Enkel' }).click();
      await page.getByRole('button', { name: 'Starta spelet' }).click();
      await expect(page.locator('#maze-container canvas')).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('.question-row').first()).toBeVisible({ timeout: 15_000 });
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

  test('wins a level, advances, and persists the result in the highscore table', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /Nivåläge/ }).click();
    await expect(page.locator('.level-display')).toContainText('Nivå 1');
    await expect(page.locator('.question-row').first()).toBeVisible({ timeout: 20_000 });

    const reverseDirection: Record<string, string> = {
      NORR: 'SÖDER',
      SÖDER: 'NORR',
      ÖSTER: 'VÄSTER',
      VÄSTER: 'ÖSTER',
    };
    const arrowKey: Record<string, string> = {
      NORR: 'ArrowUp',
      SÖDER: 'ArrowDown',
      ÖSTER: 'ArrowRight',
      VÄSTER: 'ArrowLeft',
    };
    const frames: Array<{ key: string; enteredFrom: string | null; tried: Set<string> }> = [];

    const readQuestions = async () => {
      const rows = await page.locator('.question-row').allTextContents();
      return new Map(
        rows.map((row) => {
          const separator = row.indexOf(':');
          return [row.slice(0, separator).trim(), row.slice(separator + 1).trim()];
        }),
      );
    };
    const stateKey = async () => [...(await readQuestions())].sort().join('|');
    const submitAnswer = async (direction: string, expression: string) => {
      const match = expression.match(/(\d+)\s*(mod|[+\-×÷^])\s*(\d+)/);
      expect(match, `Unsupported question: ${expression}`).toBeTruthy();

      const left = Number(match![1]);
      const operator = match![2];
      const right = Number(match![3]);
      const answer = (() => {
        switch (operator) {
          case '+':
            return left + right;
          case '-':
            return left - right;
          case '×':
            return left * right;
          case '÷':
            return left / right;
          case 'mod':
            return left % right;
          case '^':
            return left ** right;
          default:
            throw new Error(`Unsupported operator: ${operator}`);
        }
      })();

      const input = page.locator('.answer-input');
      await input.fill(String(answer));
      await input.press(arrowKey[direction]);
    };

    const firstState = await stateKey();
    frames.push({ key: firstState, enteredFrom: null, tried: new Set() });
    let victoryOpened = false;

    for (let step = 0; step < 100; step++) {
      const finishButton = page.locator('.btn-finish');
      if (await finishButton.isVisible()) {
        await finishButton.click();
        victoryOpened = true;
        break;
      }

      const frame = frames[frames.length - 1];
      const questions = await readQuestions();
      const nextDirection = [...questions.keys()].find((direction) => !frame.tried.has(direction));

      if (!nextDirection) {
        if (!frame.enteredFrom) break;
        const backDirection = reverseDirection[frame.enteredFrom];
        const backQuestion = questions.get(backDirection);
        expect(backQuestion, `Missing backtrack direction ${backDirection}`).toBeTruthy();
        await submitAnswer(backDirection, backQuestion!);
        await expect.poll(stateKey, { timeout: 5_000 }).not.toBe(frame.key);
        frames.pop();
        continue;
      }

      frame.tried.add(nextDirection);
      const question = questions.get(nextDirection);
      expect(question, `Missing question for ${nextDirection}`).toBeTruthy();
      await submitAnswer(nextDirection, question!);
      await expect
        .poll(async () => (await finishButton.isVisible()) || (await stateKey()) !== frame.key, {
          timeout: 5_000,
        })
        .toBe(true);

      if (await finishButton.isVisible()) continue;

      const nextState = await stateKey();
      const visitedFrame = frames.findIndex((visited) => visited.key === nextState);
      if (visitedFrame >= 0) {
        frames.splice(visitedFrame + 1);
      } else {
        frames.push({
          key: nextState,
          enteredFrom: nextDirection,
          tried: new Set([reverseDirection[nextDirection]]),
        });
      }
    }

    expect(victoryOpened).toBe(true);
    await expect(page.locator('.modal-box--victory')).toBeVisible();
    await expect(page.locator('.modal-box--victory .stat-lg')).toContainText('Poäng:');

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: { title?: string; text?: string }) => {
          document.documentElement.dataset.sharedTitle = data.title ?? '';
          document.documentElement.dataset.sharedText = data.text ?? '';
        },
      });
    });
    await page.locator('.btn-share').click();
    await expect(page.locator('html')).toHaveAttribute('data-shared-title', 'Dissignas Labyrint');
    await expect(page.locator('html')).toHaveAttribute(
      'data-shared-text',
      /Poäng: \d+ \| Träffsäkerhet: \d+%/,
    );

    await page.locator('.btn-next-level').click();
    await expect(page.locator('.level-display')).toContainText('Nivå 2', { timeout: 15_000 });
    await expect(page.locator('#maze-container canvas')).toBeVisible();

    await page.reload();
    await expect(page.locator('.overlay-backdrop--start')).toBeVisible();
    await page.locator('.btn-link--gold').click();
    await expect(page.locator('.highscore-table tr')).toHaveCount(2);
    await expect(page.locator('.summary-section')).toContainText('Vinster: 1');
  });
});
