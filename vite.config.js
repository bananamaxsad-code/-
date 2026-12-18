import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createLeads } from './server/leads.js'
import { siteConfig } from './src/data/siteConfig.js'
import express from 'express'

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  function mount(server) {
    const api = express()
    api.use(createLeads(env))
    server.middlewares.use('/api', (req, res, next) => {
      req.url = '/api' + req.url
      api(req, res, next)
    })
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'specnit',
        configureServer: mount,
        configurePreviewServer: mount,
        transformIndexHtml(html) {
          const escape = (s) =>
            s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
          return html
            .replace('__ENTRANCE__', escape(siteConfig.entrance.poster))
            .replace('__PORTRAIT__', escape(siteConfig.entrance.portraitPoster))
            .replace('__TITLE__', escape(siteConfig.seo.title))
            .replace('__DESCRIPTION__', escape(siteConfig.seo.description))
        },
      },
    ],
    build: { chunkSizeWarningLimit: 650 },
    server: {
      fs: { deny: ['.env', '.env.*', '**/.git/**', '**/.inbox/**', '**/*.{crt,pem}'] },
    },
  }
})
