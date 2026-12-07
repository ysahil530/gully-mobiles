import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), {
    name: 'preload-home-chunks-only-on-home',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (!context.bundle) return html;
        const chunks = Object.values(context.bundle).filter((item) => item.type === 'chunk');
        const home = chunks.find((item) => item.facadeModuleId?.replaceAll('\\', '/').endsWith('/src/pages/Home.tsx'));
        if (!home) throw new Error('Home chunk not found for route-specific preload');
        const names = new Set<string>();
        const visit = (name: string) => {
          const chunk = chunks.find((item) => item.fileName === name);
          if (!chunk || chunk.isEntry || names.has(name)) return;
          names.add(name);
          chunk.imports.forEach(visit);
        };
        visit(home.fileName);
        const script = `for (const href of ${JSON.stringify([...names].map((name) => `/${name}`))}) { const link = document.createElement('link'); link.rel = 'modulepreload'; link.href = href; document.head.appendChild(link); }`;
        return html.replace('/* HOME_MODULE_PRELOAD */', script);
      },
    },
  }, ...(mode === 'analyze'
    ? [visualizer({ filename: '../docs/reports/bundle.html', gzipSize: true, open: false })] : [])],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  preview: { proxy: { '/api': 'http://127.0.0.1:8000' } },
}));
