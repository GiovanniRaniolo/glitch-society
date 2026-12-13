// Testi della sezione evento in archivio (#next-event, componente: sections/FeaturedCourseSection.tsx).
// Il nome del file resta "featuredCourse" perché è citato da MAP.md e da content/hero.ts.
// Evento archiviato: pub talk del 12 dicembre 2026 al Prima Classe di Ragusa.

import { siteContent } from './site'
import { sarahContent } from './sarah'

export const featuredCourseContent = {
  // Ancora stabile nella pagina: Hero e breadcrumb articolo (/manifesto/di-chi-e-l-intelligenza) puntano qui (#next-event)
  anchor: 'next-event',
  badge: 'EVENTO · 12.12.2026',

  // Righe "di sistema" in alto nel box, decorative in stile terminale
  statusLines: ['PUB TALK ARCHIVE: 12.12.2026', 'STATUS: LOG_SAVED'],

  // Titolo su tre righe, nei tre colori della locandina: bianco, fucsia, verde
  title: {
    line1: 'Terminator',
    line2: 'è già qui.',
    line3: 'Ma è noioso.',
  },
  subtitle: "Talk sull'AI, agenti e il futuro (con birra).",
  description:
    "Una serata, una birra, zero slide noiose. Abbiamo parlato di intelligenza artificiale e agenti AI: cosa sanno fare davvero, cosa no, e perché l'ultima parola resta a un essere umano.",

  // Frasi della locandina, mostrate come avvisi del terminale
  notices: [
    { label: 'SYSTEM NOTICE', text: "L'intelligenza è potente. La noia è umana." },
    { label: 'PROTOCOL', text: 'Bring beer. Bring questions. Leave the boring AI behind.' },
  ],
  tagline: 'Meet. Drink. Debug the future.',

  details: {
    date: {
      icon: 'calendar',
      label: 'Quando',
      value: 'Sabato 12 Dicembre 2026',
      subvalue: '17:00 – 19:00',
    },
    location: {
      icon: 'mapPin',
      label: 'Dove',
      value: 'Prima Classe, Ragusa',
      subvalue: 'Via Ercolano, 7 • 97100 Ragusa (RG)',
    },
    format: {
      icon: 'beer',
      label: 'Formato',
      value: 'Talk + birra',
      subvalue: 'Una sola serata, con lo staff GL!TCH',
    },
    entry: {
      icon: 'ticket',
      label: 'Ingresso',
      value: 'Gratuito',
      subvalue: 'Senza prenotazione',
    },
  },

  // Sezione "Dettagli" in modalità archivio (#dettagli): sintesi in max 2 righe + CTA diario + Sarah Connor.
  about: {
    anchor: 'dettagli',
    prompt: 'cat dettagli.txt',
    summary:
      "Il 12 dicembre abbiamo parlato di intelligenza artificiale, etica e responsabilità. Diario completo — galleria, reel e fonti — nell'articolo.",
    guest: {
      label: 'Ospite speciale',
      text: "Sarah Connor, l'agente AI del 12 dicembre: la chat è ancora aperta.",
      avatar: sarahContent.avatar,
      cta: {
        label: 'Parla con Sarah',
        url: '/sarah',
      },
    },
  },

  // Foto reali scattate durante la serata al Prima Classe (self-hosted in public/manifesto/photos/)
  photos: [
    {
      thumb: '/manifesto/photos/prima-classe-sala-sarah-thumb.webp',
      full: '/manifesto/photos/prima-classe-sala-sarah.webp',
      width: 1600,
      height: 1200,
      alt: "La sala del Prima Classe di Ragusa il 12 dicembre 2026 con l'avatar 8-bit di Sarah Connor sullo schermo.",
      hint: 'Sala e Sarah live · ingrandisci',
      closeLabel: 'Chiudi foto della sala',
      cropClass: 'aspect-[4/3] object-cover object-center',
    },
    {
      thumb: '/manifesto/photos/prima-classe-talk-terminator-thumb.webp',
      full: '/manifesto/photos/prima-classe-talk-terminator.webp',
      width: 1200,
      height: 1600,
      alt: "Il talk del 12 dicembre 2026 al Prima Classe di Ragusa davanti alla slide Terminator è già qui. Ma è noioso.",
      hint: 'Sul palco al Prima Classe · ingrandisci',
      closeLabel: 'Chiudi foto del talk',
      cropClass: 'aspect-[4/3] object-cover object-[50%_26%]',
    },
  ],

  // Locandina: miniatura nel box, si ingrandisce al clic (file in public/)
  poster: {
    thumb: '/event-poster-2026-12-12-thumb.webp',
    full: '/event-poster-2026-12-12.webp',
    width: 960,
    height: 1280,
    alt: "Locandina dell'evento: Terminator è già qui. Ma è noioso. Talk sull'AI, agenti e il futuro (con birra). GL!TCH Society, Prima Classe, Ragusa, 12 dicembre 2026 ore 17:00.",
    hint: 'Clicca per ingrandire',
    closeLabel: 'Chiudi la locandina',
  },

  // CTA principale in modalità archivio: porta al diario long-form dell'incontro
  cta: {
    label: "Leggi il diario dell'incontro",
    url: '/manifesto/di-chi-e-l-intelligenza',
  },

  // Ponti verso i canali sotto il motto
  socials: [
    {
      label: '@glitchsociety_dev',
      url: siteContent.instagramUrl,
      icon: 'instagram',
      tone: 'green',
    },
    {
      label: 'Telegram',
      url: 'https://t.me/glitchsociety_dev',
      icon: 'telegram',
      tone: 'green',
    },
    {
      label: '@primaclasseragusa',
      url: 'https://www.instagram.com/primaclasseragusa',
      icon: 'instagram',
      tone: 'pink',
    },
  ] as const,
}
