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

// Emit a static HTML entrypoint for /sarah so direct visits work on static hosts (Cora preview)
// as well as Vercel, with route-specific title, description and canonical metadata.
const sarahHtmlEntry = (): Plugin => ({
  name: 'sarah-html-entry',
  closeBundle() {
    const distDir = path.resolve(__dirname, 'dist')
    const indexPath = path.join(distDir, 'index.html')
    if (!fs.existsSync(indexPath)) return
    const title = 'Sarah Connor — Ospite AI del 12 dicembre | GL!TCH Society'
    const desc =
      "Parla con l&#39;agente AI sigillata nei panni di Sarah Connor: memoria completa tra film e The Sarah Connor Chronicles, ospite speciale di GL!TCH Society il 12 dicembre 2026 al Prima Classe di Ragusa."
    const html = fs
      .readFileSync(indexPath, 'utf8')
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
      .replace(/<meta\s+name="title"\s+content="[^"]*"\s*\/>/, `<meta name="title" content="${title}" />`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${desc}" />`)
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/, '<meta property="og:url" content="https://glitchsociety.dev/sarah" />')
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/, `<meta property="og:title" content="${title}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/, `<meta property="og:description" content="${desc}" />`)
      .replace(/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/>/, '<meta name="twitter:url" content="https://glitchsociety.dev/sarah" />')
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${title}" />`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${desc}" />`)
      .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/, '<link rel="canonical" href="https://glitchsociety.dev/sarah" />')
    const sarahDir = path.join(distDir, 'sarah')
    fs.mkdirSync(sarahDir, { recursive: true })
    fs.writeFileSync(path.join(sarahDir, 'index.html'), html, 'utf8')
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ogBase(), sarahHtmlEntry()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
