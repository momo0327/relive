import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Dev only: serve /privacy, /terms and /support like Vercel's clean URLs do. */
function cleanUrls(): Plugin {
  const pages = new Set(['/privacy', '/terms', '/support'])
  return {
    name: 'clean-urls',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const r = req as { url?: string }
        const path = r.url?.split('?')[0] ?? ''
        if (pages.has(path)) r.url = `${path}.html`
        next()
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), cleanUrls()],
})
