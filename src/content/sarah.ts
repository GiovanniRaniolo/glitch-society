// Testi e configurazione della pagina /sarah (componente: pages/Sarah.tsx).
// Chat pubblica inline di Cora per l'agente sigillata «Sarah Connor» (evento 12 dicembre 2026).

export const sarahContent = {
  path: '/sarah',
  pageTitle: 'Sarah Connor — Ospite AI del 12 dicembre',
  metaDescription:
    "Parla con l'agente AI sigillata nei panni di Sarah Connor: memoria completa tra film e The Sarah Connor Chronicles, ospite speciale di GL!TCH Society il 12 dicembre 2026 al Prima Classe di Ragusa.",

  backLink: {
    label: "Torna all'evento",
    href: '/#dettagli',
  },

  avatar: {
    src: '/sarah-avatar.png',
    alt: 'Ritratto pixel art di Sarah Connor',
  },

  name: 'Sarah Connor',
  role: 'Ospite AI · 12 Dicembre 2026',

  intro:
    "Per l'evento del 12 dicembre abbiamo messo Sarah Connor dentro una macchina. È un'agente Cora sigillata, con la memoria della saga — dai film a The Sarah Connor Chronicles — pronta a mettere alla prova la nostra fiducia nell'AI.",

  terminal: {
    title: 'sarah@gl!tch: ~/channel',
    status: 'SEALED',
    openExternalLabel: 'Apri a schermo intero',
    iframeTitle: 'Chat pubblica con Sarah Connor (agente Cora)',
  },

  embedUrl: 'https://notseb.usecora.space/embed/e2jyuVd9GHKM4fxwi6fBXQ5F',

  eventCard: {
    title: 'Terminator è già qui. Ma è noioso.',
    when: 'Sabato 12 Dicembre 2026 · 17:00 – 19:00',
    where: 'Prima Classe · Via Ercolano 7, Ragusa',
    entry: 'Talk + birra · Ingresso gratuito senza prenotazione',
    detailsLabel: "Tutti i dettagli dell'evento",
    detailsHref: '/#dettagli',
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
  },

  sealNote:
    'Agente Cora sigillata su DeepSeek: lavora solo con la propria memoria dedicata alla saga e all’evento, senza accesso a strumenti esterni o dati privati.',
}
