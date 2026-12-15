import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' + rotas com hash (#/...) = funciona local, no GitHub Pages e abrindo o build em qualquer subpasta.
export default defineConfig({
  base: './',
  plugins: [react()],
  // todo o conteúdo vai dentro do bundle (é o "banco"), então ele é grande de propósito
  build: { chunkSizeWarningLimit: 2000 },
  server: { port: 5173 },
});
