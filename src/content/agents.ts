import { sarahContent } from './sarah'

export const agentsPageContent = {
  path: '/agenti',
  pageTitle: 'Agenti — Sarah Connor e Gandalf',
  metaDescription:
    "Gli agenti AI di GL!TCH Society: Sarah Connor ancora disponibile in chat dall'evento del 12 dicembre e Gandalf in costruzione per il prossimo incontro Gli Agenti del Potere.",
  badge: 'AGENTI',
  title: 'Agenti',
  description:
    "Per ogni incontro costruiamo un agente AI con una voce precisa, portato in sala per mettere alla prova le nostre certezze. Dichiariamo sempre quando stai parlando con una macchina.",
  agents: [
    {
      id: 'sarah',
      episode: 'EP. 01 · 12.12.2026',
      status: 'online' as const,
      statusLabel: 'DISPONIBILE',
      terminalTitle: 'sarah@gl!tch: ~/channel',
      name: 'Sarah Connor',
      role: 'Ospite AI · Terminator è già qui. Ma è noioso.',
      avatar: {
        src: sarahContent.avatar.src,
        alt: sarahContent.avatar.alt,
        pixelated: true,
      },
      description:
        "L'agente AI del primo incontro al Prima Classe di Ragusa. Diretta, diffidente verso ogni scorciatoia tecnologica e pronta a mettere alla prova la nostra fiducia nelle macchine. La chat è ancora aperta.",
      logs: [
        'STATUS: ONLINE — chat pubblica attiva',
        'EVENTO: 12 dicembre 2026 · Prima Classe, Ragusa',
        'TEMA: fiducia, verificabilità e controllo umano',
      ],
      primaryAction: {
        label: 'Parla con Sarah',
        url: '/sarah',
      },
      links: [
        { label: 'Evento 12.12', url: '/eventi#evento-12-12' },
        { label: 'Leggi il manifesto', url: '/manifesto/di-chi-e-l-intelligenza' },
      ],
    },
    {
      id: 'gandalf',
      episode: 'EP. 02 · DATA E SEDE DA DEFINIRE',
      status: 'building' as const,
      statusLabel: 'IN COSTRUZIONE',
      terminalTitle: 'gandalf@gl!tch: ~/forge',
      name: 'Gandalf',
      role: 'Ospite AI · Gli Agenti del Potere',
      avatar: {
        src: '/gandalf-avatar.webp',
        alt: 'Ritratto halftone di Gandalf dalla locandina Gli Agenti del Potere',
        pixelated: false,
      },
      description:
        "Il prossimo agente AI in preparazione per l'Episodio 02. Un custode di sistema che rifiuta l'accesso root, smonta le deleghe cieche e difende i permessi minimi. La chat aprirà con il prossimo incontro.",
      logs: [
        'STATUS: IN_COSTRUZIONE — addestramento e guard-rail in corso',
        'EVENTO: Gli Agenti del Potere · data e sede da definire',
        'TEMA: agenti autonomi, delega e permessi minimi',
      ],
      disabledLabel: 'Chat in costruzione',
      links: [
        { label: 'Prossimo evento', url: '/eventi#prossimi' },
        { label: 'Avvisami su Telegram', url: 'https://t.me/glitchsociety_dev' },
      ],
    },
  ],
  ethicsNote: {
    prompt: 'gl!tch@society:~$ cat trasparenza.txt',
    text: "Nel nostro codice etico dichiariamo sempre quando un'interazione avviene con un sistema AI. Nessuna imitazione nascosta: l'ultima parola e la responsabilità restano alle persone.",
    links: [
      { label: 'Codice etico', url: '/#etica' },
      { label: 'Leggi i manifesti', url: '/manifesti' },
    ],
  },
}
