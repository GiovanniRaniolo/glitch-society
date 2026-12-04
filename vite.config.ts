import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

// Absolute base for og:image / twitter:image in index.html (social crawlers need full URLs).
// Production default is the real domain; a preview build can set OG_BASE_URL to its own host.
const ogBaseUrl = (process.env.OG_BASE_URL ?? 'https://glitchsociety.dev').replace(/\/$/, '')

const ogBase = (): Plugin => ({
  name: 'og-base-url',
  transformIndexHtml: (html) => html.replaceAll('%OG_BASE_URL%', ogBaseUrl),
})

type StaticRoute = {
  dir: string
  path: string
  title: string
  description: string
}

const STATIC_ROUTES: StaticRoute[] = [
  {
    dir: 'sarah',
    path: '/sarah',
    title: 'Sarah Connor — Ospite AI del 12 dicembre | GL!TCH Society',
    description:
      'Parla con l&#39;agente AI sigillata nei panni di Sarah Connor: memoria completa tra film e The Sarah Connor Chronicles, ospite speciale di GL!TCH Society il 12 dicembre 2026 al Prima Classe di Ragusa.',
  },
  {
    dir: 'privacy-policy',
    path: '/privacy-policy',
    title: 'Privacy Policy | GL!TCH Society',
    description:
      'Informativa sul trattamento dei dati personali di GL!TCH Society, inclusa la chat pubblica AI su /sarah.',
  },
  {
    dir: 'cookie-policy',
    path: '/cookie-policy',
    title: 'Cookie Policy | GL!TCH Society',
    description:
      'Informativa su cookie e archiviazione tecnica nel browser per GL!TCH Society e la chat su /sarah.',
  },
]

// Emit static HTML entrypoints for SPA routes so direct visits work on static hosts (Cora preview)
// as well as Vercel, with route-specific title, description and canonical metadata.
const staticRouteEntries = (): Plugin => ({
  name: 'static-route-entries',
  closeBundle() {
    const distDir = path.resolve(__dirname, 'dist')
    const indexPath = path.join(distDir, 'index.html')
    if (!fs.existsSync(indexPath)) return
    const baseHtml = fs.readFileSync(indexPath, 'utf8')
    for (const route of STATIC_ROUTES) {
      const canonical = `https://glitchsociety.dev${route.path}`
      const html = baseHtml
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${route.title}</title>`)
        .replace(/<meta\s+name="title"\s+content="[^"]*"\s*\/>/, `<meta name="title" content="${route.title}" />`)
        .replace(
          /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
          `<meta name="description" content="${route.description}" />`,
        )
        .replace(
          /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:url" content="${canonical}" />`,
        )
        .replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:title" content="${route.title}" />`,
        )
        .replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:description" content="${route.description}" />`,
        )
        .replace(
          /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/>/,
          `<meta name="twitter:url" content="${canonical}" />`,
        )
        .replace(
          /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
          `<meta name="twitter:title" content="${route.title}" />`,
        )
        .replace(
          /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
          `<meta name="twitter:description" content="${route.description}" />`,
        )
        .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/, `<link rel="canonical" href="${canonical}" />`)
      const outDir = path.join(distDir, route.dir)
      fs.mkdirSync(outDir, { recursive: true })
      fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8')
    }
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ogBase(), staticRouteEntries()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
