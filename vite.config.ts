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

// Emit static HTML entrypoints for /sarah and /sarah-live so direct visits work on static hosts
// (Cora preview) as well as Vercel, with route-specific metadata.
const staticRouteEntries = (): Plugin => ({
  name: 'static-route-entries',
  closeBundle() {
    const distDir = path.resolve(__dirname, 'dist')
    const indexPath = path.join(distDir, 'index.html')
    if (!fs.existsSync(indexPath)) return
    const baseHtml = fs.readFileSync(indexPath, 'utf8')

    const writeEntry = (route: string, { title, desc, noindex = false }: { title: string; desc: string; noindex?: boolean }) => {
      const canonical = `https://glitchsociety.dev/${route}`
      let html = baseHtml
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
        .replace(/<meta\s+name="title"\s+content="[^"]*"\s*\/>/, `<meta name="title" content="${title}" />`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${desc}" />`)
        .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/, `<meta property="og:url" content="${canonical}" />`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/, `<meta property="og:title" content="${title}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/, `<meta property="og:description" content="${desc}" />`)
        .replace(/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:url" content="${canonical}" />`)
        .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${title}" />`)
        .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${desc}" />`)
        .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/, `<link rel="canonical" href="${canonical}" />`)
      if (noindex) {
        html = html.replace('</head>', '    <meta name="robots" content="noindex, nofollow" />\n  </head>')
      }
      const dir = path.join(distDir, route)
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8')
    }

    writeEntry('eventi', {
      title: 'Eventi — Prossimi incontri e archivio | GL!TCH Society',
      desc: "Gli incontri dal vivo di GL!TCH Society a Ragusa: il prossimo pub talk «Gli Agenti del Potere» (data e sede da definire) e l&#39;archivio completo dell&#39;evento del 12 dicembre 2026.",
    })

    writeEntry('manifesti', {
      title: 'Manifesti — Articoli e documenti del collettivo | GL!TCH Society',
      desc: "I manifesti e gli articoli long-form di GL!TCH Society: analisi, fonti verificate e media self-hosted nati dai nostri incontri sull&#39;intelligenza artificiale.",
    })

    writeEntry('agenti', {
      title: 'Agenti — Sarah Connor e Gandalf | GL!TCH Society',
      desc: "Gli agenti AI di GL!TCH Society: parla in chat con Sarah Connor (Evento 12.12) e Gandalf (Gli Agenti del Potere).",
    })

    writeEntry('sarah', {
      title: 'Sarah Connor — Ospite AI del 12 dicembre | GL!TCH Society',
      desc: "Parla con Sarah Connor, ospite AI del 12 dicembre al Prima Classe di Ragusa con GL!TCH Society, pronta a mettere alla prova la nostra fiducia nell&#39;AI.",
    })

    writeEntry('gandalf', {
      title: 'Gandalf — Ospite AI · Gli Agenti del Potere | GL!TCH Society',
      desc: "Parla con Gandalf, ospite AI del secondo incontro GL!TCH Society «Gli Agenti del Potere»: un custode di sistema contro deleghe cieche e accesso root.",
    })

    writeEntry('manifesto/di-chi-e-l-intelligenza', {
      title: "Di chi è l'intelligenza che usiamo — GL!TCH Society",
      desc: "Dal talk del 12 dicembre 2026 a Ragusa: di chi è il calcolo, la fiducia, la responsabilità. Articolo con slide, video e audio self-hosted.",
    })
    writeEntry('sarah-live', {
      title: 'Sarah Connor LIVE — Proiezione 8-bit & Regia | GL!TCH Society',
      desc: 'Console live protetta da password per proiezione 8-bit, trascrizione microfono e interventi vocali di Sarah Connor — GL!TCH Society.',
      noindex: true,
    })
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
