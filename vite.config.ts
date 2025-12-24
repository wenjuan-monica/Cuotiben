import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // GitHub Pages uses `https://<user>.github.io/<repo>/`.
  // Repo name: Cuotiben
  base: '/Cuotiben/',
  plugins: [react()],
  server: {
    port: 5173,
  },
})
