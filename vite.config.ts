import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // Librerías pesadas en chunks propios (se cachean aparte del código de la app).
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\/](react|react-dom|react-router|react-router-dom|scheduler)[\/]/, priority: 40 },
            { name: 'vendor-supabase', test: /node_modules[\/]@supabase[\/]/, priority: 30 },
            { name: 'vendor-motion', test: /node_modules[\/](motion|motion-dom|motion-utils|framer-motion)[\/]/, priority: 30 },
            { name: 'vendor-misc', test: /node_modules[\/]/, priority: 10 },
          ],
        },
      },
    },
  },
});
