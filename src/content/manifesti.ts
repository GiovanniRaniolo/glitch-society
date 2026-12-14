import { manifestoArticleContent } from './manifestoArticle'

export const manifestiPageContent = {
  path: '/manifesti',
  pageTitle: 'Manifesti — Articoli e documenti del collettivo',
  metaDescription:
    "I manifesti e gli articoli long-form di GL!TCH Society: analisi, fonti verificate e media self-hosted nati dai nostri incontri sull'intelligenza artificiale.",
  badge: 'MANIFESTI',
  title: 'Manifesti',
  description:
    "Testi lunghi, analisi e documenti che nascono dai nostri incontri. Niente allarmismo e niente magia: fatti verificati, fonti e la posizione del collettivo.",
  featured: {
    number: '01',
    date: '12 Dicembre 2026',
    place: 'Prima Classe, Ragusa',
    title: manifestoArticleContent.title,
    lede: manifestoArticleContent.lede,
    quote: manifestoArticleContent.quote,
    url: '/manifesto/di-chi-e-l-intelligenza',
    cover: {
      src: '/manifesto/photos/prima-classe-talk-terminator-thumb.webp',
      alt: "Il talk del 12 dicembre 2026 al Prima Classe di Ragusa davanti alla slide Terminator è già qui. Ma è noioso.",
      width: 1200,
      height: 1600,
    },
    chapters: [
      ...manifestoArticleContent.sections.map((s) => ({ n: s.n, title: s.title })),
      { n: manifestoArticleContent.association.n, title: manifestoArticleContent.association.title },
    ],
    stats: [
      `${manifestoArticleContent.media.slides.length} slide`,
      `${manifestoArticleContent.media.photos.length} foto dal vivo`,
      '1 reel verticale',
      '1 clip audio',
      `${manifestoArticleContent.sources.length} fonti`,
    ],
    ctaLabel: 'Leggi il manifesto completo',
    links: [
      { label: 'Evento 12.12', url: '/eventi#evento-12-12' },
      { label: 'Parla con Sarah', url: '/sarah' },
      { label: 'Tutti gli agenti', url: '/agenti' },
    ],
  },
  upcoming: {
    kicker: 'IN PREPARAZIONE · EP. 02',
    title: 'Gli Agenti del Potere',
    description:
      "Il prossimo manifesto uscirà dal secondo incontro su agenti AI autonomi, delega, permessi e controllo umano. Appena fissiamo data e sede le trovi nella pagina Eventi.",
    links: [
      { label: 'Vedi il prossimo evento', url: '/eventi#prossimi' },
      { label: 'Gandalf su /agenti', url: '/agenti#gandalf' },
    ],
  },
}
