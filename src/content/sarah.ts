// Copy and configuration for /sarah (component: pages/Sarah.tsx).

export const sarahContent = {
  path: '/sarah',
  pageTitle: 'Sarah Connor — Ospite AI del 12 dicembre',
  metaDescription:
    "Parla con Sarah Connor, ospite AI del 12 dicembre al Prima Classe di Ragusa con GL!TCH Society, pronta a mettere alla prova la nostra fiducia nell'AI.",

  backLink: {
    label: 'Tutti gli agenti',
    href: '/agenti',
  },

  avatar: {
    src: '/sarah-avatar.png?v=3',
    alt: 'Ritratto 8-bit di Sarah Connor',
  },

  name: 'Sarah Connor',
  role: 'Ospite AI · 12 Dicembre 2026',

  intro:
    "Per l'evento del 12 dicembre abbiamo messo Sarah Connor dentro una macchina, pronta a mettere alla prova la nostra fiducia nell'AI.",

  terminal: {
    title: 'sarah@gl!tch: ~/channel',
    liveTitle: 'sarah@gl!tch: ~/palco',
    status: 'ONLINE',
    liveStatus: 'LIVE PALCO',
    bannedStatus: 'BANNATO',
    openExternalLabel: 'Apri a schermo intero',
    iframeTitle: 'Chat pubblica con Sarah Connor',
    liveRegionLabel: 'Canale domande live per Sarah Connor sul palco',
    loadingLabel: 'Caricamento della chat…',
  },

  mobileChat: {
    openLabel: 'Parla con Sarah',
    liveOpenLabel: 'Invia una domanda al palco',
    brochureOpenLabel: 'Invia il tuo prompt brochure',
    closeLabel: 'Chiudi la chat con Sarah',
  },

  stageQueue: {
    banner:
      'Talk in corso: le domande vanno dritte in regia. Sarah risponde dal palco, non qui in chat.',
    conductBadge: '[!]',
    conductBanner:
      'Occhio al galateo: resta educato e niente spam. Chi esagera si becca il ban definitivo dalla regia — e poi guarda da fuori.',
    bannedTitle: 'Accesso bloccato dalla regia',
    bannedBody:
      'Sei stato bannato da questa sessione live e non puoi più inviare domande né rientrare nella chat dal palco.',
    bannedHint: 'Puoi comunque continuare a seguire il talk dal vivo.',
    emptyLead: 'Scrivi il tuo nome e la tua domanda per Sarah.',
    emptyHint: 'Quando compare la spunta arancione sul messaggio, la regia lo ha già ricevuto.',
    nameLabel: 'Nome',
    namePlaceholder: 'Il tuo nome',
    nameRequiredError: 'Inserisci il tuo nome prima di inviare la domanda al palco.',
    questionPlaceholder: 'Scrivi la tua domanda per il palco…',
    sendLabel: 'Invia',
    sendingLabel: 'Invio…',
    deliveredLabel: 'Consegnato in regia',
    sendingStatusLabel: 'Invio in corso',
    usePromptLabel: 'Usa',
    brochureBadge: '[ DEMO BROCHURE ]',
    brochureBanner:
      'Fase Demo Brochure attiva: scrivi il tuo prompt per trasformare il foglio di carta in una brochure navigabile. Sarah ne sceglierà 3 dal vivo!',
    brochureEmptyLead: 'Scrivi il tuo nome e il prompt per la brochure (stile, colori, sezioni, CTA).',
    brochurePlaceholder:
      'Scrivi il tuo prompt per la brochure (stile, colori, sezioni, CTA)…',
    readyBrochuresLabel: 'Brochure generate live:',
    openAllBrochuresLabel: 'Vedi tutte',
    maxChars: 800,
  },

  embedUrl: 'https://notseb.usecora.space/embed/e2jyuVd9GHKM4fxwi6fBXQ5F',
  embedIframeUrl: 'https://notseb.usecora.space/embed/e2jyuVd9GHKM4fxwi6fBXQ5F?header=0',

  eventCard: {
    title: 'Terminator è già qui. Ma è noioso.',
    when: 'Sabato 12 Dicembre 2026 · 17:00 – 19:00',
    where: 'Prima Classe · Via Ercolano 7, Ragusa',
    entry: 'Talk + birra · Ingresso gratuito senza prenotazione',
    detailsLabel: "Tutti i dettagli dell'evento",
    detailsHref: '/eventi#evento-12-12',
    manifestoLabel: 'Leggi il manifesto del 12.12',
    manifestoHref: '/manifesto/di-chi-e-l-intelligenza',
  },

  prompts: {
    heading: 'Spunti per provocarla',
    copyLabel: 'Copia',
    copiedLabel: 'Copiata',
    items: [
      "Cosa provi a essere finita proprio dentro un'AI?",
      'Di Cameron e John Henry ti sei mai fidata davvero?',
      'Perché dici che oggi Terminator è noioso?',
    ],
    brochureHeading: 'Idee di prompt per la brochure',
    brochureItems: [
      'Stile elegante editoriale mobile-first con schede cliccabili per prezzi, orari e prenotazione rapida.',
      'Look pop/fanzine ad alto contrasto con filtri veloci, badge in evidenza e pulsante condividi.',
      'Mini-sito minimal pulito per smartphone con menu navigabile, mappa testuale e riepilogo ordine live.',
    ],
  },
}
