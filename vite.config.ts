import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { iaProxy } from './scripts/ia-proxy'

export default defineConfig(({ mode }) => {
  // Préfixe vide : lit aussi OPENROUTER_* (côté serveur uniquement, jamais exposé au navigateur).
  const env = loadEnv(mode, process.cwd(), '')
  return {
    // GitHub Pages sert le site sous /MsTechnopuce/ : chemin fourni par le workflow (BASE_PATH).
    base: process.env.BASE_PATH ?? '/',
    plugins: [react(), tailwindcss(), iaProxy(env)],
    server: { port: 5173 },
    // Démo locale hors ligne : la carte (deck.gl + MapLibre) est chargée à part, à l'ouverture de l'onglet.
    build: { chunkSizeWarningLimit: 2000 },
  }
})
