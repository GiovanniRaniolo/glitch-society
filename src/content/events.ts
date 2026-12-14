import { siteContent } from './site'
import { sarahContent } from './sarah'

export const upcomingEvent = {
  id: 'ep-02-agenti-del-potere',
  anchor: 'next-event',
  episode: 'EP. 02',
  badge: 'PROSSIMO EVENTO · EP. 02',
  terminalCommand: './pub_talk_ep02.sh',
  statusLines: ['PUB TALK MODE: AGENTS', 'STATUS: PRIVILEGE_ESCALATED'],
  title: {
    line1: 'Gli Agenti',
    line2: 'del Potere.',
    line3: 'Un prompt per domarli.',
  },
  subtitle: 'Talk su agenti autonomi, delega e controllo (con birra).',
  description:
    "Seconda serata al pub con GL!TCH Society. Parliamo di agenti AI autonomi: cosa succede quando un modello smette di rispondere e inizia ad agire, dove passano delega e permessi e perché l'ultima parola resta a un essere umano.",
  notices: [
    {
      label: 'SYSTEM NOTICE',
      text: 'Tre al marketing. Sette ai dev. Nove alle mail. Uno li incatena tutti.',
    },
    {
      label: 'PROTOCOL',
      text: 'Bring beer. Bring questions. Leave the rogue agents behind.',
    },
  ],
  tagline: 'Meet. Drink. Debug the future.',
  details: {
    date: {
      icon: 'calendar',
      label: 'Quando',
      value: 'Data da definire',
      subvalue: 'Prossimamente · Episodio 02',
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
      subvalue: 'Una serata dal vivo con GL!TCH Society',
    },
    entry: {
      icon: 'ticket',
      label: 'Ingresso',
      value: 'Gratuito',
      subvalue: 'Annuncio data sul canale Telegram',
    },
  },
  guest: {
    label: 'Ospite AI in costruzione',
    status: 'IN COSTRUZIONE',
    name: 'Gandalf',
    text: 'Gandalf è in officina per la serata: un custode di sistema che rifiuta il potere assoluto e difende i permessi minimi.',
    avatar: {
      src: '/gandalf-avatar.webp',
      alt: 'Ritratto halftone di Gandalf dalla locandina Gli Agenti del Potere',
    },
    cta: {
      label: 'Vai agli agenti',
      url: '/agenti#gandalf',
    },
  },
  poster: {
    thumb: '/event-poster-ep02-agenti-del-potere-thumb.webp',
    full: '/event-poster-ep02-agenti-del-potere.webp',
    width: 960,
    height: 1280,
    alt: "Locandina del prossimo evento: Gli Agenti del Potere. Un prompt per domarli. Talk su agenti autonomi, delega e controllo (con birra). GL!TCH Society, Prima Classe, Ragusa, prossimamente Episodio 02.",
    hint: 'Clicca per ingrandire',
    closeLabel: 'Chiudi la locandina',
  },
  cta: {
    primary: {
      label: 'Avvisami su Telegram',
      url: 'https://t.me/glitchsociety_dev',
    },
    archive: {
      label: 'Tutti gli eventi',
      url: '/eventi',
    },
    manifesti: {
      label: 'Leggi i manifesti',
      url: '/manifesti',
    },
  },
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
      tone: 'primary',
    },
  ] as const,
}

export const pastEvent1212 = {
  id: 'evento-12-12',
  episode: 'EP. 01',
  badge: 'EVENTO · 12.12.2026',
  terminalCommand: './pub_talk.sh',
  statusLines: ['PUB TALK ARCHIVE: 12.12.2026', 'STATUS: LOG_SAVED'],
  title: {
    line1: 'Terminator',
    line2: 'è già qui.',
    line3: 'Ma è noioso.',
  },
  subtitle: "Talk sull'AI, agenti e il futuro (con birra).",
  description:
    "Una serata, una birra, zero slide noiose. Abbiamo parlato di intelligenza artificiale e agenti AI: cosa sanno fare davvero, cosa no, e perché l'ultima parola resta a un essere umano.",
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
      allAgentsLabel: 'Tutti gli agenti',
      allAgentsUrl: '/agenti',
    },
  },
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
  poster: {
    thumb: '/event-poster-2026-12-12-thumb.webp',
    full: '/event-poster-2026-12-12.webp',
    width: 960,
    height: 1280,
    alt: "Locandina dell'evento: Terminator è già qui. Ma è noioso. Talk sull'AI, agenti e il futuro (con birra). GL!TCH Society, Prima Classe, Ragusa, 12 dicembre 2026 ore 17:00.",
    hint: 'Clicca per ingrandire',
    closeLabel: 'Chiudi la locandina',
  },
  cta: {
    label: "Leggi il diario dell'incontro",
    url: '/manifesto/di-chi-e-l-intelligenza',
    manifestiLabel: 'Tutti i manifesti',
    manifestiUrl: '/manifesti',
  },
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

export const pastEvents = [pastEvent1212] as const

export const eventsPageContent = {
  path: '/eventi',
  pageTitle: 'Eventi — Prossimi incontri e archivio',
  metaDescription:
    "Gli incontri dal vivo di GL!TCH Society a Ragusa: il prossimo pub talk «Gli Agenti del Potere» (data da definire) e l'archivio completo dell'evento del 12 dicembre 2026.",
  badge: 'EVENTI',
  title: 'Eventi',
  description:
    "Incontri dal vivo, pub talk e confronti aperti sull'intelligenza artificiale a Ragusa. Qui trovi il prossimo appuntamento in preparazione e l'archivio completo delle serate passate.",
  jumps: [
    { label: 'Prossimi eventi', count: 1, href: '#prossimi' },
    { label: 'Eventi passati', count: pastEvents.length, href: '#passati' },
  ],
  upcomingHeading: {
    kicker: 'PROSSIMI EVENTI',
    title: 'In programma',
    note: 'Data ancora da definire: appena la fissiamo la pubblichiamo qui e sul canale Telegram.',
  },
  pastHeading: {
    kicker: 'EVENTI PASSATI',
    title: 'Archivio delle serate',
    note: 'Locandine, scatti dal vivo, agenti e diari degli incontri già svolti.',
  },
  bridges: {
    title: 'Continua a esplorare',
    items: [
      {
        kicker: 'MANIFESTI',
        title: 'Leggi gli articoli usciti dai talk',
        description: 'Il diario completo del 12 dicembre con slide, foto, video, clip audio e fonti.',
        label: 'Vai ai manifesti',
        url: '/manifesti',
      },
      {
        kicker: 'AGENTI',
        title: 'Incontra gli agenti delle serate',
        description: 'Sarah Connor è ancora disponibile in chat; Gandalf è in costruzione per l’Episodio 02.',
        label: 'Vai agli agenti',
        url: '/agenti',
      },
    ],
  },
}
