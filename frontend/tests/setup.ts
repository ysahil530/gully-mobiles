import '@testing-library/jest-dom';
import { TextDecoder, TextEncoder } from 'node:util';
import { ReadableStream } from 'node:stream/web';
import { toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

Object.assign(globalThis, { TextEncoder, TextDecoder, ReadableStream });

// Tests can opt into reduced motion; nothing is animated unless the user allows it.
export function mockMatchMedia(reducedMotion = false): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') && reducedMotion,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

class ObserverMock {
  observe = jest.fn();
  unobserve = jest.fn();
  disconnect = jest.fn();
  takeRecords = jest.fn(() => []);
}

Object.assign(globalThis, {
  IntersectionObserver: ObserverMock,
  ResizeObserver: ObserverMock,
});
Object.defineProperty(window, 'scrollTo', { writable: true, value: jest.fn() });

beforeEach(() => {
  mockMatchMedia();
  localStorage.clear();
  sessionStorage.clear();
});
