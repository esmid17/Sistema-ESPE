import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, las llamadas a /api se envían al backend Flask (puerto 5000),
// que expone todas las rutas de los tres microservicios.
const backend = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: backend, changeOrigin: true } }
  },
  build: { outDir: 'dist', emptyOutDir: true }
});
