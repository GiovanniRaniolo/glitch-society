import { sarahContent } from './sarah'
import { gandalfContent } from './gandalf'

export type AgentAccent = 'pink' | 'orange'

export type AgentCardEntry = {
  id: string
  episode: string
  status: 'online' | 'building'
  statusLabel: string
  accent: AgentAccent
  terminalTitle: string
  name: string
  role: string
  avatar: {
    src: string
    alt: string
    pixelated: boolean
  }
  description: string
  logs: string[]
  primaryAction?: {
    label: string
    url: string
  }
  disabledLabel?: string
  links: { label: string; url: string }[]
}

export const agentsPageContent = {
  path: '/agenti',
  pageTitle: 'Agenti — Sarah Connor e Gandalf',
  metaDescription:
    "Gli agenti AI di GL!TCH Society: parla in chat con Sarah Connor (Evento 12.12) e Gandalf (Gli Agenti del Potere).",
  badge: 'AGENTI',
  title: 'Agenti',
  description:
    "Per ogni incontro costruiamo un agente AI con una voce precisa, portato in sala per mettere alla prova le nostre certezze. Dichiariamo sempre quando stai parlando con una macchina.",
  agents: [
    {
      id: 'sarah',
      episode: 'EP. 01 · 12.12.2026',
      status: 'online',
      statusLabel: 'DISPONIBILE',
      accent: 'pink',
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
      status: 'online',
      statusLabel: 'DISPONIBILE',
      accent: 'orange',
      terminalTitle: gandalfContent.terminal.title,
      name: 'Gandalf',
      role: 'Ospite AI · Gli Agenti del Potere',
      avatar: {
        src: gandalfContent.avatar.src,
        alt: gandalfContent.avatar.alt,
        pixelated: false,
      },
      description:
        "L'agente AI del secondo incontro «Gli Agenti del Potere». Un custode di sistema che rifiuta l'accesso root, smonta le deleghe cieche e difende i permessi minimi. La chat è già aperta.",
      logs: [
        'STATUS: ONLINE — chat pubblica attiva',
        'EVENTO: Gli Agenti del Potere · data e sede da definire',
        'TEMA: agenti autonomi, delega e permessi minimi',
      ],
      primaryAction: {
        label: 'Parla con Gandalf',
        url: '/gandalf',
      },
      links: [
        { label: 'Prossimo evento', url: '/eventi#prossimi' },
        { label: 'Avvisami su Telegram', url: 'https://t.me/glitchsociety_dev' },
      ],
    },
  ] as AgentCardEntry[],
  ethicsNote: {
    prompt: 'gl!tch@society:~$ cat trasparenza.txt',
    text: "Nel nostro codice etico dichiariamo sempre quando un'interazione avviene con un sistema AI. Nessuna imitazione nascosta: l'ultima parola e la responsabilità restano alle persone.",
    links: [
      { label: 'Codice etico', url: '/#etica' },
      { label: 'Leggi i manifesti', url: '/manifesti' },
    ],
  },
}
