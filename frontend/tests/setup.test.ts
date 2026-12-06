import { env } from '@/lib/env';
import { mockMatchMedia } from './setup';

it('mocks the environment boundary without evaluating import.meta.env in Jest', () => {
  expect(env.apiBaseUrl).toBe('/api');
});

it('can opt into reduced motion with legacy and modern media listeners', () => {
  expect(window.matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(false);
  mockMatchMedia(true);
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  expect(media.matches).toBe(true);
  expect(media.addEventListener).toBeDefined();
  expect(media.removeEventListener).toBeDefined();
  expect(media.addListener).toBeDefined();
});

it('provides the stream primitives needed by later POST-SSE tests', async () => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('नमस्ते'));
      controller.close();
    },
  });
  const reader = stream.getReader();
  const first = await reader.read();
  expect(new TextDecoder().decode(first.value)).toBe('नमस्ते');
  expect((await reader.read()).done).toBe(true);
});
