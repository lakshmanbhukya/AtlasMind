import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../src/lib/__fixtures__/${name}.json`, import.meta.url), 'utf8'));

async function openChat(page: Page) {
  const uploads: string[] = [];
  await page.route('**/api/**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/api/voice') {
      uploads.push(request.postDataBuffer()?.toString('latin1') || '');
      return route.fulfill({ json: fixture('voice-answer') });
    }
    const replies: Record<string, string> = {
      '/api/auth/me': 'session',
      '/api/schema': 'schema',
      '/api/provider-settings': 'provider-settings-managed',
    };
    return route.fulfill({ json: replies[path] ? fixture(replies[path]) : { success: true, data: [] } });
  });
  await page.goto('/');
  await expect(page.getByRole('textbox', { name: 'Question' })).toBeVisible();
  return uploads;
}

test('the multipart upload preserves recorder MIME type and filename', async ({ page, browserName }) => {
  const useDefault = browserName === 'webkit';
  const type = useDefault ? 'audio/mp4;codecs=mp4a.40.2' : 'audio/webm;codecs=opus';
  const extension = useDefault ? 'mp4' : 'webm';
  await page.addInitScript(({ type, useDefault }) => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    });
    class Recorder {
      static isTypeSupported(candidate: string) { return !useDefault && candidate === type; }
      state = 'inactive';
      mimeType = type.split(';')[0];
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      constructor(_stream: MediaStream, options?: MediaRecorderOptions) {
        if (useDefault ? options !== undefined : options?.mimeType !== type) {
          throw new Error('Unexpected recording options');
        }
      }
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['test recording'], { type }) });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: Recorder });
  }, { type, useDefault });

  const uploads = await openChat(page);
  await page.getByRole('button', { name: 'Start voice question' }).click();
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect.poll(() => uploads.length).toBe(1);
  expect(uploads[0]).toContain(`filename="recording.${extension}"`);
  expect(uploads[0]).toContain(`Content-Type: ${type}`);
});

for (const unsupported of [false, true]) {
  test(unsupported ? 'a missing recorder reports an unsupported browser' : 'denied microphone access is recoverable', async ({ page }) => {
    await page.addInitScript((unsupported) => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: async () => { throw new DOMException('Denied', 'NotAllowedError'); } },
      });
      Object.defineProperty(window, 'MediaRecorder', {
        configurable: true,
        value: unsupported ? undefined : class Recorder {},
      });
    }, unsupported);
    const uploads = await openChat(page);
    await page.getByRole('button', { name: 'Start voice question' }).click();
    await expect(page.getByText(unsupported
      ? 'Voice recording is unavailable in this browser.'
      : 'Microphone access denied. Please allow microphone permissions.')).toBeVisible();
    expect(uploads).toHaveLength(0);
  });
}
