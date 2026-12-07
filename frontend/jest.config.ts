import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  transform: {
    '^.+\\.[tj]sx?$': [
      '@swc/jest',
      {
        jsc: {
          target: 'es2022',
          parser: { syntax: 'typescript', tsx: true },
          transform: { react: { runtime: 'automatic' } },
        },
        module: { type: 'commonjs' },
      },
    ],
  },
  moduleNameMapper: {
    '^@/lib/env$': '<rootDir>/tests/mocks/env.ts',
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss)$': 'identity-obj-proxy',
    '\\.(svg|png|jpe?g|webp|avif|woff2)$': '<rootDir>/tests/mocks/asset.ts',
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  clearMocks: true,
  collectCoverageFrom: ['src/lib/**/*.{ts,tsx}', '!src/lib/env.ts', 'src/components/AssistantBlocks.tsx'],
  coverageThreshold: {
    global: {},
    './src/lib/': { lines: 80, branches: 80 },
    './src/components/AssistantBlocks.tsx': { lines: 80, branches: 80 },
  },
  coverageReporters: ['text', 'json-summary', 'lcov'],
};

export default config;
