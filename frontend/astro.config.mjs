import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tailwind from '@astrojs/tailwind';

// https://astro.build/config
export default defineConfig({
  site: 'https://my-ftthreign.my.id',
  output: 'server',
  build: {
    inlineStylesheets: 'always',
  },
  adapter: node({
    mode: 'standalone',
  }),
  integrations: [tailwind()],
  server: {
    port: 4321,
    host: true,
  },
  vite: {
    optimizeDeps: {
      include: ['apexcharts'],
    },
  },
});
