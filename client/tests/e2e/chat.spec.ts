import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { sseEvent, sseStream } from '../../src/lib/__fixtures__/sse.js';

/**
 * Chat thread, one turn of each kind, against a stubbed API (no server needed).
 * Response bodies come from src/lib/__fixtures__, shared with the conversation unit tests.
 */

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../src/lib/__fixtures__/${name}.json`, import.meta.url), 'utf8'));

type Reply = { status?: number; body: unknown };

type ProviderStub = {
  /** GET /api/provider-settings until a PUT, PATCH or DELETE changes it (default: managed). */
  settings?: unknown;
  /** Settings a PUT /key, PATCH { mode } and DELETE /key switch to. */
  personal?: unknown;
  managed?: unknown;
  /** Replies to POST /api/voice, in order. */
  voiceReplies?: Reply[];
};

/**
 * Stub every /api call. `queryReplies` answers text questions in order, on POST /api/query/stream
 * (as an SSE stream: progress events, then one `result` carrying the reply's status and body)
 * or on POST /api/query. The request bodies are recorded so tests can assert what the client sent.
 * Provider settings are a small state machine over the fixtures (`provider`).
 */
async function stubApi(page: Page, queryReplies: Reply[], approveReply?: Reply, provider: ProviderStub = {}) {
  const queryBodies: Record<string, unknown>[] = [];
  const approveBodies: Record<string, unknown>[] = [];
  const settingsBodies: { key: string; body: unknown }[] = [];
  const voiceRequests: string[] = [];
  const replies = [...queryReplies];
  const voiceReplies = [...(provider.voiceReplies ?? [])];
  const personal = provider.personal ?? fixture('provider-settings-personal');
  const managed = provider.managed ?? fixture('provider-settings-managed');
  let settings = provider.settings ?? managed;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^.*\/api\//, '').replace(/\/$/, '');
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const key = `${req.method()} ${path}`;

    switch (key) {
      case 'GET auth/me':
        return json(200, fixture('session'));
      case 'GET schema':
        return json(200, fixture('schema'));
      case 'GET workspaces':
        return json(200, { success: true, data: [] });
      case 'GET dashboard':
        return json(200, { success: true, data: [] });
      case 'GET query/history':
        return json(200, fixture('history'));
      case 'GET provider-settings':
        return json(200, settings);
      case 'PUT provider-settings/key':
        settingsBodies.push({ key, body: req.postDataJSON() });
        settings = personal;
        return json(200, settings);
      case 'PATCH provider-settings': {
        const body = req.postDataJSON();
        settingsBodies.push({ key, body });
        settings = body.mode === 'personal' ? personal : managed;
        return json(200, settings);
      }
      case 'DELETE provider-settings/key':
        settingsBodies.push({ key, body: null });
        settings = managed;
        return json(200, settings);
      case 'POST query':
      case 'POST query/stream': {
        queryBodies.push(req.postDataJSON());
        const next = replies.shift() ?? { status: 500, body: { success: false, error: { code: 'test_no_reply', message: 'No stubbed reply left' } } };
        if (key === 'POST query') return json(next.status ?? 200, next.body);
        return route.fulfill({ status: 200, contentType: 'text/event-stream', body: sseStream({ status: next.status ?? 200, body: next.body }) });
      }
      case 'POST voice': {
        voiceRequests.push(req.postData() ?? '');
        const next = voiceReplies.shift() ?? { status: 500, body: { success: false, error: { code: 'test_no_reply', message: 'No stubbed voice reply left' } } };
        return json(next.status ?? 200, next.body);
      }
      case 'POST query/approve':
        approveBodies.push(req.postDataJSON());
        return json(approveReply?.status ?? 200, approveReply?.body ?? fixture('approve-success'));
      default:
        return json(404, { success: false, error: { code: 'not_stubbed', message: key } });
    }
  });

  return { queryBodies, approveBodies, settingsBodies, voiceRequests };
}

/**
 * The app shell is a lazy chunk that loads after the `load` event, and a cold
 * Vite dev server can take a while to transform it, so wait for the composer
 * with the navigation timeout rather than the 10s action timeout.
 */
async function openApp(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('textbox', { name: 'Question' })).toBeVisible({ timeout: 30_000 });
}

async function ask(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Question' }).fill(text);
  await page.getByRole('button', { name: 'Send question' }).click();
}

const conversation = (page: Page) => page.getByRole('region', { name: 'Conversation' });
const userBubbles = (page: Page) => conversation(page).locator('[id^="msg-"]').filter({ has: page.locator('time') });

test.describe('Session recovery', () => {
  test('a temporary session check failure can be retried', async ({ page }) => {
    await stubApi(page, []);
    let available = false;
    await page.route('**/api/auth/me', (route) =>
      available ? route.fallback() : route.fulfill({ status: 503, json: { success: false } })
    );
    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('Couldn’t check your session');
    await expect(page.getByLabel('Connection string', { exact: true })).toHaveCount(0);
    available = true;
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Question' })).toBeVisible({ timeout: 30_000 });
  });

  for (const endpoint of ['schema/refresh', 'query/stream']) {
    test(`an expired session during ${endpoint} returns to the connection form`, async ({ page }) => {
      await stubApi(page, []);
      await page.route(`**/api/${endpoint}`, (route) => route.fulfill({
        status: 401,
        json: { success: false, error: { code: 'session_expired', message: 'Please reconnect' } },
      }));
      await openApp(page);
      if (endpoint === 'schema/refresh') {
        await page.getByRole('button', { name: 'Schema explorer' }).click();
        await page.getByRole('button', { name: 'Refresh schema' }).click();
      } else {
        await ask(page, 'Total revenue by region');
      }
      await expect(page.getByLabel('Connection string', { exact: true })).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'Question' })).toHaveCount(0);
    });
  }

  test('an unconfirmed disconnect keeps the workspace and can be retried after reload', async ({ page }) => {
    await stubApi(page, []);
    let attempts = 0;
    let connected = true;
    await page.route('**/api/auth/me', (route) =>
      connected ? route.fallback() : route.fulfill({ status: 401, json: { success: false } })
    );
    await page.route('**/api/auth/logout', (route) => {
      attempts += 1;
      if (attempts < 3) return route.abort('connectionreset');
      connected = false;
      return route.fulfill({ json: { success: true } });
    });
    await openApp(page);
    const question = page.getByRole('textbox', { name: 'Question' });
    const disconnect = page.getByRole('button', { name: 'Disconnect database' });
    const retry = page.getByRole('button', { name: 'Retry disconnect' });
    await question.fill('Draft before disconnect');
    await disconnect.click();
    await expect(retry).toBeVisible();
    await expect(question).toHaveValue('Draft before disconnect');
    await page.reload();
    await expect(question).toBeVisible();
    await disconnect.click();
    await retry.click();
    await expect(page.getByLabel('Connection string', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Connection string', { exact: true })).toBeVisible();
    expect(attempts).toBe(3);
  });
});

test.describe('Chat thread', () => {
  test('a sparse table pin can be shared after clipboard denial and revoked', async ({ page, browser }) => {
    const token = 't'.repeat(32);
    const results = [{ region: 'North' }, { region: 'South', status: 'Ready' }];
    const answer = { ...fixture('answer'), chartType: 'table', results, historySaved: false };
    let pin: Record<string, unknown> | undefined;
    let shared = false;
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async () => { throw new DOMException('Denied', 'NotAllowedError'); } },
      });
    });
    await stubApi(page, [{ body: answer }]);
    await page.route('**/api/dashboard/pin', (route) => {
      pin = { ...route.request().postDataJSON(), _id: 'table-pin' };
      return route.fulfill({ status: 201, json: { success: true, data: pin } });
    });
    await page.route('**/api/dashboard', (route) =>
      route.fulfill({ json: { success: true, data: pin ? [{ ...pin, shared }] : [] } })
    );
    await page.route('**/api/dashboard/table-pin/share', (route) => {
      shared = route.request().method() === 'POST';
      return route.fulfill({ json: { success: true, ...(shared ? { data: { shareToken: token } } : {}) } });
    });

    await openApp(page);
    await ask(page, 'Show status by region');
    await expect(page.getByRole('columnheader', { name: 'status' })).toBeVisible();
    await expect(page.getByText('AtlasMind couldn’t confirm the history save.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Pin to dashboard' }).click();
    await expect(page.getByRole('button', { name: 'Pinned', exact: true })).toBeVisible();
    expect(pin?.chartType).toBe('table');

    await page.reload();
    await page.getByRole('button', { name: 'Dashboards', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Ready' })).toBeVisible();
    await page.getByRole('button', { name: 'Share as public link' }).click();
    await expect(page.getByRole('alert')).toContainText('Couldn’t copy the link automatically');
    await expect(page.getByText('Anyone with the link can view this widget.')).toBeVisible();
    const link = page.getByRole('textbox', { name: 'Public link' });
    await expect(link).toHaveValue(new URL(`/shared/${token}`, page.url()).href);
    const url = await link.inputValue();

    const guest = await browser.newPage();
    try {
      let publicFailure = true;
      const authRequests: string[] = [];
      guest.on('request', (request) => {
        if (request.url().includes('/api/auth/')) authRequests.push(request.url());
      });
      await guest.route(`**/api/dashboard/shared/${token}`, (route) => {
        if (!shared) return route.fulfill({ status: 404, json: { success: false } });
        if (publicFailure) return route.fulfill({ status: 503, json: { success: false } });
        return route.fulfill({ json: { success: true, data: { name: 'Status by region', chartType: 'table', results } } });
      });
      await guest.goto(url);
      await expect(guest.getByRole('heading', { name: 'Couldn’t load shared dashboard' })).toBeVisible();
      publicFailure = false;
      await guest.getByRole('button', { name: 'Retry' }).click();
      await expect(guest.getByRole('columnheader', { name: 'status' })).toBeVisible();
      await expect(guest.getByRole('cell', { name: 'Ready' })).toBeVisible();
      expect(await guest.context().cookies()).toEqual([]);
      expect(authRequests).toEqual([]);

      await page.getByRole('button', { name: 'Chat', exact: true }).click();
      await page.getByRole('button', { name: 'Dashboards', exact: true }).click();
      await page.getByRole('button', { name: 'Stop sharing' }).click();
      await expect(page.getByText('Public link revoked')).toBeVisible();
      await expect(page.getByText('Private widget')).toBeVisible();
      await expect(link).toHaveCount(0);
      await guest.reload();
      await expect(guest.getByRole('heading', { name: 'Dashboard link unavailable' })).toBeVisible();
    } finally {
      await guest.close();
    }
  });

  test('draft, stream progress, and answer survive switching views', async ({ page }) => {
    await stubApi(page, []);
    // A routed body arrives all at once, so stream from a stubbed fetch that pauses after a
    // progress event until the test releases it (`window.releaseStream()`).
    const progress = JSON.stringify(sseEvent('progress', { stage: 'safety' }));
    const result = JSON.stringify(sseEvent('result', { status: 200, body: fixture('answer') }));
    await page.addInitScript({
      content: `(() => {
        const realFetch = window.fetch.bind(window);
        let release;
        const gate = new Promise((resolve) => { release = resolve; });
        window.releaseStream = () => release();
        window.fetch = async (input, init) => {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
          if (!url.includes('/api/query/stream')) return realFetch(input, init);
          const enc = new TextEncoder();
          const body = new ReadableStream({
            async start(controller) {
              controller.enqueue(enc.encode(${progress}));
              await gate;
              controller.enqueue(enc.encode(${result}));
              controller.close();
            },
          });
          return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
        };
      })();`,
    });

    await openApp(page);
    const question = page.getByRole('textbox', { name: 'Question' });
    const chat = page.getByRole('button', { name: 'Chat', exact: true });
    const schema = page.getByRole('button', { name: 'Schema explorer' });
    const dashboards = page.getByRole('button', { name: 'Dashboards', exact: true });
    await question.fill('Unsent draft');
    await schema.click();
    await expect(question).toBeHidden();
    await dashboards.click();
    await chat.click();
    await expect(question).toHaveValue('Unsent draft');
    await ask(page, 'Total revenue by region');

    await expect(page.getByRole('status').getByText('Running safety checks…')).toBeVisible();
    await schema.click();
    await chat.click();
    await expect(page.getByRole('status').getByText('Running safety checks…')).toBeVisible();
    await dashboards.click();
    await page.evaluate(() => (window as unknown as { releaseStream: () => void }).releaseStream());
    await expect(page.getByText('Read-only verified')).toHaveCount(1);
    await expect(page.getByText('Read-only verified')).toBeHidden();
    await chat.click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    await expect(page.getByText('Running safety checks…')).toHaveCount(0);
    await question.fill('A follow-up draft');
    await page.getByRole('button', { name: 'New query' }).click();
    await expect(question).toHaveValue('');
    await expect(page.getByText('Read-only verified')).toHaveCount(0);
  });

  test('a dropped response after submission waits for an explicit retry', async ({ page }) => {
    const { queryBodies } = await stubApi(page, []);
    let providerAttempts = 0;
    await page.route('**/api/query/stream', (route) => {
      providerAttempts += 1;
      if (providerAttempts === 1) return route.abort('connectionreset');
      return route.fulfill({
        contentType: 'text/event-stream',
        body: sseStream({ status: 200, body: fixture('answer') }),
      });
    });
    await openApp(page);
    await ask(page, 'Total revenue by region');
    await expect(conversation(page).getByText(/The query may have reached the server/)).toBeVisible();
    expect(providerAttempts + queryBodies.length).toBe(1);
    await conversation(page).getByRole('button', { name: 'Retry' }).click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(providerAttempts).toBe(2);
    expect(queryBodies).toHaveLength(0);
  });

  test('explicit pre-stream unsupported response falls back to JSON once', async ({ page }) => {
    const { queryBodies } = await stubApi(page, [{ body: fixture('answer') }]);
    await page.route('**/api/query/stream', (route) => route.fulfill({
      status: 501,
      json: { success: false, error: { code: 'streaming_unsupported' } },
    }));
    await openApp(page);
    await ask(page, 'Total revenue by region');
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(queryBodies).toHaveLength(1);
    expect(queryBodies[0]).toMatchObject({ text: 'Total revenue by region' });
  });

  test('answer turn', async ({ page }) => {
    const { queryBodies } = await stubApi(page, [{ body: fixture('answer') }]);
    await openApp(page);
    await ask(page, 'Total revenue by region');

    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    await expect(conversation(page).getByText('Revenue summed per region, highest first.')).toBeVisible();
    expect(queryBodies[0]).toMatchObject({ text: 'Total revenue by region' });
  });

  test('clarification answered with Continue re-asks without a second user turn', async ({ page }) => {
    const { queryBodies } = await stubApi(page, [{ body: fixture('clarification') }, { body: fixture('answer') }]);
    await openApp(page);
    await ask(page, 'Show the top products');

    await expect(conversation(page).getByText('Clarification required')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    await expect(conversation(page).getByText('Answered')).toBeVisible();
    expect(queryBodies[1]).toMatchObject({ text: 'Show the top products' });
    expect(queryBodies[1].clarifications).toBeTruthy();
    await expect(userBubbles(page)).toHaveCount(1);
  });

  test('clarification bypassed', async ({ page }) => {
    const { queryBodies } = await stubApi(page, [{ body: fixture('clarification') }, { body: fixture('answer') }]);
    await openApp(page);
    await ask(page, 'Show the top products');

    await page.getByRole('button', { name: 'Run with assumptions' }).click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(queryBodies[1]).toMatchObject({ text: 'Show the top products', bypassAmbiguity: true });
  });

  test('scope prompt: add and re-run, and run on all collections', async ({ page }) => {
    const { queryBodies } = await stubApi(page, [
      { body: fixture('scope-insufficient') },
      { body: fixture('scope-insufficient') },
      { body: fixture('answer') },
    ]);
    await openApp(page);
    await ask(page, 'Revenue per customer segment');

    await expect(conversation(page).getByText('Collections outside scope')).toBeVisible();
    await page.getByRole('button', { name: 'Add and re-run' }).click();
    await expect.poll(() => queryBodies.length).toBe(2);
    expect(queryBodies[1]).toMatchObject({ text: 'Revenue per customer segment' });
    expect(queryBodies[1].collections).toEqual(expect.arrayContaining(['customers', 'sample_sales']));

    await page.getByRole('button', { name: 'Run on all collections' }).last().click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(queryBodies[2]).toMatchObject({ text: 'Revenue per customer segment', collections: [] });
  });

  test('approval: approve runs the write in place', async ({ page }) => {
    const { approveBodies } = await stubApi(page, [{ body: fixture('approval-required') }]);
    await openApp(page);
    await ask(page, 'Copy paid orders into orders_archive');

    await expect(conversation(page).getByText('Write approval required')).toBeVisible();
    await page.getByRole('button', { name: 'Approve and run' }).click();

    await expect(conversation(page).getByText('Approved write executed')).toBeVisible();
    await expect(conversation(page).getByText('Write approval required')).toHaveCount(0);
    expect(approveBodies[0]).toEqual({ approvalToken: 'test-approval-token' });
  });

  test('approval: discard keeps the card and drops the token', async ({ page }) => {
    const { approveBodies } = await stubApi(page, [{ body: fixture('approval-required') }]);
    await openApp(page);
    await ask(page, 'Copy paid orders into orders_archive');

    await page.getByRole('button', { name: 'Discard' }).click();
    await expect(conversation(page).getByText('Discarded')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve and run' })).toHaveCount(0);
    expect(approveBodies).toHaveLength(0);
  });

  test('approval failure shows the reason on the card', async ({ page }) => {
    await stubApi(page, [{ body: fixture('approval-required') }], {
      status: 401,
      body: { success: false, error: { code: 'invalid_approval_token', message: 'Approval token expired' } },
    });
    await openApp(page);
    await ask(page, 'Copy paid orders into orders_archive');

    await page.getByRole('button', { name: 'Approve and run' }).click();
    await expect(conversation(page).getByText('Approval token expired')).toBeVisible();
    await expect(conversation(page).getByText('Write approval required')).toBeVisible();
  });

  test('blocked turn from a 422 safety_violation', async ({ page }) => {
    await stubApi(page, [{ status: 422, body: fixture('blocked-422') }]);
    await openApp(page);
    await ask(page, 'Join users with system users');

    await expect(conversation(page).getByText('Query blocked')).toBeVisible();
    await page.getByRole('button', { name: 'Edit question' }).click();
    await expect(page.getByRole('textbox', { name: 'Question' })).toHaveValue('Join users with system users');
  });

  test('error turn retries the same question', async ({ page }) => {
    const { queryBodies } = await stubApi(page, [{ status: 500, body: fixture('error-500') }, { body: fixture('answer') }]);
    await openApp(page);
    await ask(page, 'Total revenue by region');

    await expect(conversation(page).getByText('Request failed')).toBeVisible();
    await expect(conversation(page).getByText('Failed to execute pipeline')).toBeVisible();
    await page.getByRole('button', { name: 'Retry' }).click();

    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(queryBodies[1]).toMatchObject({ text: 'Total revenue by region' });
    await expect(userBubbles(page)).toHaveCount(1);
  });

  test('history options open beside the last row and keep Delete reachable', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 480 });
    await stubApi(page, []);
    const entry = fixture('history').data[0];
    const history = Array.from({ length: 40 }, (_, i) => ({ ...entry, id: String(i), query: `Saved question ${i}` }));
    await page.route('**/api/query/history', route => route.fulfill({ json: { data: history } }));
    await openApp(page);
    await page.getByRole('button', { name: 'Saved question 39', exact: true }).hover();
    const trigger = page.getByRole('button', { name: 'Options for Saved question 39' });
    await trigger.click();
    const menu = page.getByRole('menu', { name: 'Options for Saved question 39' });
    const buttonBox = await trigger.boundingBox();
    const menuBox = await menu.boundingBox();
    expect(menuBox!.x).toBeGreaterThan(buttonBox!.x + buttonBox!.width);
    const remove = menu.getByRole('menuitem', { name: 'Delete' });
    await expect(remove).toBeInViewport({ ratio: 1 });
    await remove.click({ trial: true });
    await page.getByRole('button', { name: 'Saved question 0', exact: true }).scrollIntoViewIfNeeded();
    await expect(menu).toHaveCount(0);
    await page.getByRole('button', { name: 'Saved question 39', exact: true }).hover();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await trigger.click();
    await menu.getByRole('menuitem', { name: 'Rename' }).click();
    await expect(page.getByRole('textbox', { name: 'Rename query' })).toBeFocused();
  });

  test('history loads saved answers on demand and preserves follow-ups during sidebar refresh', async ({ page }) => {
    await stubApi(page, [{ body: fixture('answer') }]);
    const first = fixture('history').data[0];
    const second = { ...first, id: 'second', query: 'Renamed saved question', pinned: true };
    const stored = fixture('history-snapshot').data;
    const opened: string[] = [];
    let deleted = false;
    let detailFailed = false;
    let reads = 0;
    await page.route('**/api/query/history', (route) => {
      reads++;
      return route.fulfill({ json: { data: deleted ? [first] : [first, second] } });
    });
    await page.route('**/api/query/history/*', (route) => {
      const id = new URL(route.request().url()).pathname.split('/').at(-1);
      if (route.request().method() === 'DELETE') {
        deleted = true;
        return route.fulfill({ json: { success: true } });
      }
      const item = id === first.id ? first : second;
      opened.push(item.id);
      if (item === second && !detailFailed) {
        detailFailed = true;
        return route.fulfill({ status: 503, json: { success: false } });
      }
      return route.fulfill({ json: { success: true, data: { ...stored, ...item } } });
    });
    await openApp(page);
    const row = (name: string) => page.getByRole('button', { name, exact: true });
    await expect(row(first.query)).toBeVisible();
    expect(opened).toHaveLength(0);
    const initialReads = reads;
    const composer = page.getByRole('textbox', { name: 'Question' });
    await row(first.query).click();
    await composer.fill('Draft for the first question');
    await row(second.query).click();
    await expect(page.getByRole('alert')).toContainText('Couldn’t open the saved answer');
    await expect(composer).toHaveValue('Draft for the first question');
    await page.getByRole('button', { name: 'Retry saved answer' }).click();
    await expect(composer).toHaveValue('');
    await composer.fill('Follow up');
    await row(first.query).click();
    await expect(composer).toHaveValue('Draft for the first question');
    await row(second.query).click();
    await expect(composer).toHaveValue('Follow up');
    const answer = page.locator('#msg-assistant-second');
    await expect(answer).toHaveClass(/ring-2/);
    await expect(answer.getByText('Read-only verified')).toBeVisible();
    await expect(answer.getByText('Saved snapshot shows 2 of 250 original results.')).toBeVisible();
    expect(opened).toEqual([first.id, second.id, second.id, first.id, second.id]);
    expect(reads).toBe(initialReads);

    await composer.press('Enter');
    await expect(composer).toHaveValue('');
    await expect.poll(() => reads).toBeGreaterThan(initialReads);
    await expect(userBubbles(page)).toHaveCount(2);
    await row('New query').click();
    await expect(answer).toHaveCount(0);
    await row(second.query).click();
    await expect(answer).toBeVisible();
    await row('Options for ' + second.query).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(answer).toHaveCount(0);
    await expect(row(second.query)).toHaveCount(0);
  });

  test('schema refresh keeps the previous schema on failure and retries with fresh fields', async ({ page }) => {
    await stubApi(page, []);
    let attempts = 0;
    const schema = fixture('schema');
    schema.data.collections[0].fields.push({ name: 'new_field', type: 'string' });
    await page.route('**/api/schema/refresh', (route) => {
      attempts++;
      return attempts === 1
        ? route.fulfill({ status: 500, json: { success: false } })
        : route.fulfill({ json: schema });
    });
    await openApp(page);
    await page.getByRole('button', { name: 'Schema explorer' }).click();
    await page.getByRole('button', { name: /sample_sales/ }).click();
    const refresh = page.getByRole('button', { name: 'Refresh schema' });
    await refresh.click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'region' })).toBeVisible();
    await refresh.click();
    await expect(page.getByRole('cell', { name: 'new_field' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(attempts).toBe(2);
  });

  test('schema explorer displays available fields and identifies unavailable collections', async ({ page }) => {
    await stubApi(page, []);
    const schema = fixture('schema');
    await page.route('**/api/schema', (route) => route.fulfill({
      json: { ...schema, data: { ...schema.data, unavailableCollections: ['invoices'] } },
    }));
    await page.route('**/api/schema/refresh', (route) => route.fulfill({ json: schema }));
    await openApp(page);
    await page.getByRole('button', { name: 'Schema explorer' }).click();
    await expect(page.getByRole('status')).toContainText('Couldn’t read fields for invoices');
    await page.getByRole('button', { name: /sample_sales/ }).click();
    await expect(page.getByRole('cell', { name: 'region' })).toBeVisible();
    await page.getByRole('button', { name: 'Refresh schema' }).click();
    await expect(page.getByText(/Couldn’t read fields for/)).toHaveCount(0);
  });
});

test.describe('List recovery', () => {
  const failure = { status: 503, json: { success: false } };

  test('history distinguishes an empty list and retains rows on refresh and action failures', async ({ page }) => {
    await stubApi(page, []);
    const items = fixture('history').data;
    const entry = items[0];
    let next = 'failure';
    await page.route('**/api/query/history', (route) =>
      route.fulfill(next === 'failure' ? failure : { json: { success: true, data: next === 'empty' ? [] : items } })
    );
    await page.route(`**/api/query/history/${entry.id}`, (route) => route.fulfill(failure));

    await openApp(page);
    const empty = page.getByText('Questions you ask appear here.');
    const refresh = page.getByRole('button', { name: 'Refresh history' });
    const retry = page.getByRole('button', { name: 'Retry history' });
    await expect(retry).toBeVisible();
    await expect(empty).toHaveCount(0);
    next = 'empty';
    await retry.click();
    await expect(empty).toBeVisible();
    next = 'loaded';
    await refresh.click();
    const row = page.getByRole('button', { name: entry.query, exact: true });
    await expect(row).toBeVisible();
    next = 'failure';
    await refresh.click();
    await expect(retry).toBeVisible();
    await expect(row).toBeVisible();

    const options = page.getByRole('button', { name: `Options for ${entry.query}` });
    await row.hover();
    await options.click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    const rename = page.getByRole('textbox', { name: 'Rename query' });
    await rename.fill('Renamed report');
    await rename.press('Enter');
    await expect(page.getByText(/Couldn’t rename the saved query/)).toBeVisible();
    await row.hover();
    await options.click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(page.getByText(/Couldn’t delete the saved query/)).toBeVisible();
    await expect(row).toBeVisible();
  });

  test('history search can retry and open an older saved answer', async ({ page }) => {
    await stubApi(page, []);
    const saved = {
      ...fixture('history-snapshot').data,
      id: 'older-answer',
      query: 'Quarterly results',
      results: [{ total: 3210 }],
    };
    const terms: string[] = [];
    await page.route('**/api/query/history/search', (route) => {
      terms.push(route.request().postDataJSON().term);
      if (terms.length === 1) return route.fulfill(failure);
      return route.fulfill({ json: { success: true, data: [saved] } });
    });
    await page.route(`**/api/query/history/${saved.id}`, (route) =>
      route.fulfill({ json: { success: true, data: saved } }));

    await openApp(page);
    const older = page.getByRole('button', { name: saved.query, exact: true });
    await expect(older).toHaveCount(0);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.getByRole('textbox', { name: 'Search queries' }).fill('  quarterly  ');
    await page.getByRole('button', { name: 'Retry search' }).click();
    await older.click();
    await expect(page.getByText(saved.query, { exact: true }).last()).toBeVisible();
    expect(terms).toEqual(['quarterly', 'quarterly']);
    await page.getByRole('button', { name: 'Close search' }).click();
    await expect(older).toHaveCount(0);
  });

  test('dashboards keep pins visible after failed refresh and removal', async ({ page }) => {
    await stubApi(page, []);
    const pin = { _id: 'pin', query: 'Regional dashboard', chartType: 'table', results: [{ region: 'North' }] };
    let next = 'failure';
    await page.route('**/api/dashboard', (route) =>
      route.fulfill(next === 'failure' ? failure : { json: { success: true, data: next === 'empty' ? [] : [pin] } })
    );
    await page.route('**/api/dashboard/pin', (route) => route.fulfill(failure));
    await openApp(page);
    await page.getByRole('button', { name: 'Dashboards', exact: true }).click();
    const empty = page.getByText('No pinned charts');
    const refresh = page.getByRole('button', { name: 'Refresh dashboards' });
    const retry = page.getByRole('button', { name: 'Retry dashboards' });
    await expect(retry).toBeVisible();
    await expect(empty).toHaveCount(0);
    next = 'empty';
    await retry.click();
    await expect(empty).toBeVisible();
    next = 'loaded';
    await refresh.click();
    const card = page.getByRole('heading', { name: pin.query });
    await expect(card).toBeVisible();
    next = 'failure';
    await refresh.click();
    await expect(retry).toBeVisible();
    await expect(card).toBeVisible();
    await page.getByRole('button', { name: `Remove ${pin.query} from dashboards` }).click();
    await expect(page.getByText(/Couldn’t remove the dashboard pin/)).toBeVisible();
    await expect(card).toBeVisible();
  });

  test('a dashboard pin refreshes its data and keeps its prior rows on failure', async ({ page }) => {
    await stubApi(page, []);
    const refreshedAt = '2026-11-06T12:00:00.000Z';
    let pin = { _id: 'regional-pin', query: 'Regional dashboard', chartType: 'table', results: [{ region: 'North' }], lastRefreshedAt: null as string | null };
    let refreshes = 0;
    await page.route('**/api/dashboard', (route) => route.fulfill({ json: { success: true, data: [pin] } }));
    await page.route(`**/api/dashboard/${pin._id}/refresh`, async (route) => {
      expect(route.request().method()).toBe('POST');
      if (++refreshes === 1) return route.fulfill(failure);
      pin = { ...pin, results: [{ region: 'South' }], lastRefreshedAt: refreshedAt };
      return route.fulfill({ json: { success: true, data: pin } });
    });

    await openApp(page);
    await page.getByRole('button', { name: 'Dashboards', exact: true }).click();
    const refresh = page.getByRole('button', { name: 'Refresh data for Regional dashboard' });
    await refresh.click();
    await expect(page.getByRole('alert')).toHaveText('Couldn’t refresh the data. Try again.');
    await expect(page.getByRole('cell', { name: 'North' })).toBeVisible();
    await refresh.click();
    await expect(page.getByRole('cell', { name: 'South' })).toBeVisible();
    await expect(page.locator('time')).toHaveAttribute('datetime', refreshedAt);
    expect(refreshes).toBe(2);
  });

  test('workspaces surface list and delete failures while keeping saved workspaces visible', async ({ page }) => {
    await stubApi(page, []);
    const workspace = { id: 'sales', name: 'Sales', collections: ['sample_sales'] };
    let next = 'failure';
    let allowDelete = false;
    await page.route('**/api/workspaces', (route) =>
      route.fulfill(next === 'failure' ? failure : { json: { success: true, data: next === 'empty' ? [] : [workspace] } })
    );
    await page.route('**/api/workspaces/sales', (route) =>
      route.fulfill(allowDelete ? { json: { success: true } } : failure)
    );
    await openApp(page);
    await page.getByRole('button', { name: 'Workspaces', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Workspaces' });
    const empty = dialog.getByText('No workspaces yet.');
    const refresh = dialog.getByRole('button', { name: 'Refresh workspaces' });
    const retry = dialog.getByRole('button', { name: 'Retry workspaces' });
    await expect(retry).toBeVisible();
    await expect(empty).toHaveCount(0);
    next = 'empty';
    await retry.click();
    await expect(empty).toBeVisible();
    next = 'loaded';
    await refresh.click();
    const row = dialog.getByText('Sales', { exact: true });
    await expect(row).toBeVisible();
    next = 'failure';
    await refresh.click();
    await expect(retry).toBeVisible();
    await expect(row).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete Sales' }).click();
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(dialog.getByText(/Couldn’t delete the workspace/)).toBeVisible();
    await expect(row).toBeVisible();
    allowDelete = true;
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(row).toHaveCount(0);
    await expect(retry).toBeVisible();
  });
});

/** A fake microphone and MediaRecorder: Start records, Send yields a small webm blob. */
async function fakeMicrophone(page: Page, deferPermission = false) {
  await page.addInitScript({
    content: `(() => {
      window.stoppedTracks = 0;
      const stream = { getTracks: () => [{ stop() { window.stoppedTracks++; } }] };
      const permission = new Promise(resolve => { window.grantMicrophone = () => resolve(stream); });
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: async () => ${deferPermission} ? permission : stream },
      });
      class FakeRecorder {
        static isTypeSupported() { return true; }
        constructor(s) { this.stream = s; this.state = 'inactive'; }
        start() { this.state = 'recording'; }
        stop() {
          this.state = 'inactive';
          this.ondataavailable && this.ondataavailable({ data: new Blob(['fake-audio'], { type: 'audio/webm' }) });
          this.onstop && this.onstop();
        }
      }
      window.MediaRecorder = FakeRecorder;
    })();`,
  });
}

for (const deferPermission of [false, true]) {
  test(`leaving chat releases the microphone with permission ${deferPermission ? 'pending' : 'granted'}`, async ({ page }) => {
    await fakeMicrophone(page, deferPermission);
    const { voiceRequests } = await stubApi(page, []);
    await openApp(page);
    await page.clock.install();
    await page.getByRole('button', { name: 'Start voice question' }).click();
    if (!deferPermission) await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Schema explorer' }).click();
    await expect(page.getByRole('button', { name: 'Refresh schema' })).toBeVisible();
    await page.evaluate(() => (window as unknown as { grantMicrophone(): void }).grantMicrophone());
    await expect.poll(() => page.evaluate(() => (window as unknown as { stoppedTracks: number }).stoppedTracks)).toBe(1);
    await page.clock.fastForward(61_000);
    expect(voiceRequests).toHaveLength(0);
  });
}

test('voice limit sends once and releases the microphone', async ({ page }) => {
  await fakeMicrophone(page);
  const { voiceRequests } = await stubApi(page, [], undefined, { voiceReplies: [{ body: fixture('voice-answer') }] });
  await openApp(page);
  await page.clock.install();
  await page.getByRole('button', { name: 'Start voice question' }).click();
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
  expect(voiceRequests).toHaveLength(1);
  expect(await page.evaluate(() => (window as unknown as { stoppedTracks: number }).stoppedTracks)).toBe(1);
});

test.describe('Groq payer', () => {
  const payerPanel = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
  const openSettings = (page: Page) => page.getByRole('button', { name: 'Settings', exact: true }).click();
  const closeSettings = (page: Page) => payerPanel(page).getByRole('button', { name: 'Close settings' }).click();

  test('closing Settings discards a draft key and returns focus to the gear', async ({ page }) => {
    const { settingsBodies } = await stubApi(page, [], undefined, { settings: fixture('provider-settings-managed') });
    await openApp(page);
    await openSettings(page);
    const addKey = payerPanel(page).getByRole('button', { name: 'Use your own Groq key' });
    await addKey.click();
    const input = payerPanel(page).getByLabel('Groq API key');
    await input.fill('gsk_unsaved');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
    await openSettings(page);
    await addKey.click();
    await expect(input).toHaveValue('');
    expect(settingsBodies).toHaveLength(0);
  });

  test('allowance exhausted: save your own key, then the retry is paid by it', async ({ page }) => {
    const { queryBodies, settingsBodies } = await stubApi(
      page,
      [{ status: 429, body: fixture('allowance-exhausted-429') }, { body: fixture('answer') }],
      undefined,
      { settings: fixture('provider-settings-exhausted') }
    );
    await openApp(page);
    await expect(payerPanel(page)).toHaveCount(0);
    await openSettings(page);
    await expect(payerPanel(page).getByRole('heading', { name: 'Usage' })).toBeVisible();
    await expect(payerPanel(page).getByRole('heading', { name: 'API key' })).toBeVisible();
    await expect(payerPanel(page).getByTestId('payer-title')).toHaveText('AtlasMind allowance');
    await closeSettings(page);
    await ask(page, 'Total revenue by region');

    await expect(conversation(page).getByText('AtlasMind allowance used up')).toBeVisible();
    await expect(conversation(page).getByText(/Resets at \d{2}:\d{2}/)).toBeVisible();
    expect(queryBodies[0]).toMatchObject({ text: 'Total revenue by region', expectedPayer: 'managed' });

    await conversation(page).getByRole('button', { name: 'Use your own Groq key' }).click();
    const keyInput = payerPanel(page).getByLabel('Groq API key');
    await expect(keyInput).toBeFocused();
    await expect(keyInput).toHaveAttribute('type', 'password');
    await keyInput.fill('gsk_test_SECRET');
    await payerPanel(page).getByRole('button', { name: 'Save and use key' }).click();

    await expect(payerPanel(page)).toHaveCount(0);
    expect(settingsBodies).toEqual([{ key: 'PUT provider-settings/key', body: { apiKey: 'gsk_test_SECRET' } }]);

    await conversation(page).getByRole('button', { name: 'Retry' }).click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(queryBodies[1]).toMatchObject({ text: 'Total revenue by region', expectedPayer: 'personal' });
    await expect(userBubbles(page)).toHaveCount(1);
    // The key never lands in browser storage.
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
    expect(stored).not.toContain('gsk_test_SECRET');
  });

  test('invalid personal key: switch to the AtlasMind allowance, then retry', async ({ page }) => {
    const { queryBodies, settingsBodies } = await stubApi(
      page,
      [{ status: 422, body: fixture('provider-key-invalid-422') }, { body: fixture('answer') }],
      undefined,
      { settings: fixture('provider-settings-personal') }
    );
    await openApp(page);
    await expect(payerPanel(page)).toHaveCount(0);
    await openSettings(page);
    await expect(payerPanel(page).getByRole('heading', { name: 'Usage' })).toBeVisible();
    await expect(payerPanel(page).getByRole('heading', { name: 'API key' })).toBeVisible();
    await expect(payerPanel(page).getByTestId('payer-title')).toHaveText('Your Groq key (…CRET)');
    await closeSettings(page);
    await ask(page, 'Total revenue by region');

    await expect(conversation(page).getByText('Groq key rejected')).toBeVisible();
    await expect(conversation(page).getByRole('button', { name: 'Update key' })).toBeVisible();
    expect(queryBodies[0]).toMatchObject({ expectedPayer: 'personal' });

    await conversation(page).getByRole('button', { name: 'Switch to AtlasMind allowance' }).click();
    await openSettings(page);
    await expect(payerPanel(page).getByTestId('payer-title')).toHaveText('AtlasMind allowance');
    await closeSettings(page);
    expect(settingsBodies).toEqual([{ key: 'PATCH provider-settings', body: { mode: 'managed' } }]);

    await conversation(page).getByRole('button', { name: 'Retry' }).click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(queryBodies[1]).toMatchObject({ text: 'Total revenue by region', expectedPayer: 'managed' });
  });

  test('removing the key asks first, then switches to the AtlasMind allowance', async ({ page }) => {
    const { settingsBodies } = await stubApi(page, [], undefined, { settings: fixture('provider-settings-personal') });
    await openApp(page);
    await openSettings(page);

    await payerPanel(page).getByRole('button', { name: 'Remove key' }).click();
    expect(settingsBodies).toHaveLength(0);
    await payerPanel(page).getByRole('button', { name: 'Remove and switch' }).click();
    await expect(payerPanel(page).getByTestId('payer-title')).toHaveText('AtlasMind allowance');
    expect(settingsBodies).toEqual([{ key: 'DELETE provider-settings/key', body: null }]);
  });

  test('managed models only, and a reconnect note on an old cookie', async ({ page }) => {
    await stubApi(page, [], undefined, { settings: fixture('provider-settings-legacy') });
    await openApp(page);
    await openSettings(page);

    await expect(payerPanel(page).getByText(/connect your database again to use your own Groq key/)).toBeVisible();
    await expect(payerPanel(page).getByRole('button', { name: 'Use your own Groq key' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Model:/ }).click();
    const menu = page.getByRole('menu', { name: 'Model' });
    await expect(menu.getByRole('menuitemradio')).toHaveCount(2);
    await expect(menu.getByText('Groq Compound')).toHaveCount(0);
  });

  test('error turn actions hide once used; a cancelled key form keeps them; Retry stays', async ({ page }) => {
    const { settingsBodies } = await stubApi(
      page,
      [{ status: 422, body: fixture('provider-key-invalid-422') }],
      undefined,
      { settings: fixture('provider-settings-personal') }
    );
    await openApp(page);
    await ask(page, 'Total revenue by region');
    const updateKey = conversation(page).getByRole('button', { name: 'Update key' });
    await expect(updateKey).toBeVisible();

    // Cancel: nothing changed, so the actions stay.
    await updateKey.click();
    await payerPanel(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(updateKey).toBeVisible();
    await expect(conversation(page).getByRole('button', { name: 'Switch to AtlasMind allowance' })).toBeVisible();

    // Save a new key: still personal, but this turn's actions are done.
    await updateKey.click();
    await payerPanel(page).getByLabel('Groq API key').fill('gsk_test_SECRET');
    await payerPanel(page).getByRole('button', { name: 'Save and use key' }).click();
    await expect(payerPanel(page).getByLabel('Groq API key')).toHaveCount(0);
    expect(settingsBodies).toEqual([{ key: 'PUT provider-settings/key', body: { apiKey: 'gsk_test_SECRET' } }]);
    await expect(updateKey).toHaveCount(0);
    await expect(conversation(page).getByRole('button', { name: 'Switch to AtlasMind allowance' })).toHaveCount(0);
    await expect(conversation(page).getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('a payer change from Settings hides the turn actions too', async ({ page }) => {
    await stubApi(page, [{ status: 422, body: fixture('provider-key-invalid-422') }], undefined, {
      settings: fixture('provider-settings-personal'),
    });
    await openApp(page);
    await ask(page, 'Total revenue by region');
    await expect(conversation(page).getByRole('button', { name: 'Update key' })).toBeVisible();

    await openSettings(page);
    await payerPanel(page).getByRole('button', { name: 'Use AtlasMind allowance' }).click();
    await expect(payerPanel(page).getByTestId('payer-title')).toHaveText('AtlasMind allowance');
    await closeSettings(page);
    await expect(conversation(page).getByRole('button', { name: 'Update key' })).toHaveCount(0);
    await expect(conversation(page).getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('voice settings_changed: Resend sends the same recording again', async ({ page }) => {
    await fakeMicrophone(page);
    const { voiceRequests } = await stubApi(page, [], undefined, {
      settings: fixture('provider-settings-personal'),
      voiceReplies: [{ status: 409, body: fixture('settings-changed-409') }, { body: fixture('voice-answer') }],
    });
    await openApp(page);

    await page.getByRole('button', { name: 'Start voice question' }).click();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(conversation(page).getByText('Groq settings changed', { exact: true })).toBeVisible();
    const resend = conversation(page).getByRole('button', { name: 'Resend' });
    await expect(resend).toBeVisible();

    await resend.click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(voiceRequests).toHaveLength(2);
    // Same audio both times (the multipart boundary differs, the recording does not).
    expect(voiceRequests[0]).toContain('fake-audio');
    expect(voiceRequests[1]).toContain('fake-audio');
  });

  test('provider_rate_limited: Retry counts down, then re-enables', async ({ page }) => {
    test.setTimeout(45_000);
    const { queryBodies } = await stubApi(
      page,
      [{ status: 429, body: fixture('provider-rate-limited-429') }, { body: fixture('answer') }],
      undefined,
      { settings: fixture('provider-settings-personal') }
    );
    await openApp(page);
    await ask(page, 'Total revenue by region');

    const wait = conversation(page).getByRole('button', { name: /Try again in \d+ s/ });
    await expect(wait).toBeVisible();
    await expect(wait).toBeDisabled();
    const retry = conversation(page).getByRole('button', { name: 'Retry' });
    await expect(retry).toBeEnabled({ timeout: 20_000 });
    await retry.click();
    await expect(conversation(page).getByText('Read-only verified')).toBeVisible();
    expect(queryBodies).toHaveLength(2);
  });

  test('phone width: "Use your own Groq key" opens the key form in Settings', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApi(page, [{ status: 429, body: fixture('allowance-exhausted-429') }], undefined, {
      settings: fixture('provider-settings-exhausted'),
    });
    await openApp(page);
    await expect(payerPanel(page)).toHaveCount(0);
    await ask(page, 'Total revenue by region');

    await conversation(page).getByRole('button', { name: 'Use your own Groq key' }).click();
    const keyInput = payerPanel(page).getByLabel('Groq API key');
    await expect(keyInput).toBeVisible();
    await expect(keyInput).toBeInViewport();
    await expect(keyInput).toBeFocused();
    await expect(payerPanel(page).getByRole('button', { name: 'Save and use key' })).toBeInViewport();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
