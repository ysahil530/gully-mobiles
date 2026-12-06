// This is the only browser module allowed to read Vite-specific environment values.
export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api',
} as const;
