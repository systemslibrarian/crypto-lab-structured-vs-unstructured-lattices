import { defineConfig } from 'vite';

// The base is the Pages sub-path, so the build is tested at the address it is served from.
export default defineConfig({
  base: '/crypto-lab-structured-vs-unstructured-lattices/',
  build: {
    target: 'es2022',
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/lucide')) return 'icons';
        },
      },
    },
  },
});
