import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
  // Démo locale hors ligne : la carte (deck.gl + MapLibre) est chargée à part, à l'ouverture de l'onglet.
  build: { chunkSizeWarningLimit: 2000 },
})
